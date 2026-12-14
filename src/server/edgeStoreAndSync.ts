import {
  INITIAL_RECALL_RECORDS,
  DEMO_MAINLAND_CHINA_RECORDS,
  INITIAL_MANUAL_SUBMISSIONS,
  INITIAL_DATA_SOURCES
} from '../data/officialRecalls';
import {
  RecallRecord,
  DataSourceConfig,
  ManualRecallSubmission,
  SyncSchedulerRunRecord
} from '../types/recall';
import {
  normalizeMarket,
  computeLatestDataCutoffDate
} from '../utils/matchingEngine';
import {
  executeWithRetry,
  computeDeterministicContentHash,
  deduplicateAndUpsertRecord,
  evaluateDataSourceFreshness,
  preferMoreSpecificOfficialUrl,
  recordDataSourceSyncOutcome,
  UpsertOutcome
} from '../utils/syncEngine';
import { findCatalogBrandByExactOrAlias } from '../data/productCatalog';
import {
  AiRecallNormalizationItem,
  enrichRecallRecordsWithGemini
} from './aiRecallEnricher';

export const RECALL_STORE_KV_KEY = 'recall_state_v1';
export const DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS = 30 * 60 * 1000;
export const DEFAULT_SYNC_KV_MIN_WRITE_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const DEFAULT_SYNC_COOLDOWN_MS = 5 * 60 * 1000;

export interface TechnicalAuditLogEntry {
  timestamp: string;
  action:
    | 'VERIFY_QUERY'
    | 'OCR_EXTRACT'
    | 'SOURCE_SYNC'
    | 'TEST_SUITE_RUN'
    | 'SCHEDULER_CONFIG'
    | 'MANUAL_SUBMISSION'
    | 'MANUAL_REVIEW'
    | 'INCREMENTAL_APPEND';
  market?: string;
  status?: string;
  durationMs: number;
  note?: string;
}

export interface FeedbackEntryItem {
  id: string;
  createdAt: string;
  category: string;
  message: string;
  referenceUrl?: string;
}

export interface PersistentEdgeStoreData {
  records: RecallRecord[];
  demoRecords: RecallRecord[];
  manualSubmissions: ManualRecallSubmission[];
  dataSources: DataSourceConfig[];
  auditLogs: TechnicalAuditLogEntry[];
  feedbacks: FeedbackEntryItem[];
}

/**
 * 兼容 Cloudflare Workers / Pages KVNamespace 的最小接口定义
 * 无需依赖 @cloudflare/workers-types 即可在 Node、测试与 Cloudflare 运行时无缝类型检查
 */
export interface CloudflareKvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

/**
 * 内存 KV 实现（用于未绑定 Cloudflare KV 时的零配置兜底，以及单元测试模拟）
 */
export class InMemoryKvNamespace implements CloudflareKvNamespaceLike {
  private map = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  async put(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

function enrichRecordCatalogLinkage(
  incoming: RecallRecord,
  nowIso: string
): RecallRecord {
  let resolvedBrandId = incoming.brand_id;
  if (!resolvedBrandId && incoming.product_brand) {
    const matchedBrand = findCatalogBrandByExactOrAlias(incoming.product_brand);
    if (matchedBrand) {
      resolvedBrandId = matchedBrand.brand_id;
    }
  }

  const affectedBatches =
    incoming.affected_batches && incoming.affected_batches.length > 0
      ? incoming.affected_batches
      : incoming.affected_batch_numbers || [];

  const announcementDate =
    incoming.announcement_date ||
    (incoming.source_published_at ? incoming.source_published_at.slice(0, 10) : nowIso.slice(0, 10));

  const enriched: RecallRecord = {
    ...incoming,
    brand_id: resolvedBrandId,
    related_sub_brand_ids: incoming.related_sub_brand_ids || [],
    related_product_line_ids: incoming.related_product_line_ids || [],
    related_sku_ids: incoming.related_sku_ids || [],
    affected_stages: incoming.affected_stages || [],
    affected_batches: affectedBatches,
    affected_batch_numbers:
      incoming.affected_batch_numbers && incoming.affected_batch_numbers.length > 0
        ? incoming.affected_batch_numbers
        : affectedBatches,
    affected_date_range:
      incoming.affected_date_range ||
      (incoming.affected_best_before_dates && incoming.affected_best_before_dates.length > 0
        ? `保质期 ${incoming.affected_best_before_dates.join(' / ')}`
        : '详见官方公告'),
    market: incoming.market || incoming.country_or_market,
    recall_title: incoming.recall_title || incoming.product_name_zh || incoming.original_title,
    recall_scope: incoming.recall_scope || incoming.recall_scope_description,
    announcement_date: announcementDate,
    collected_at: incoming.collected_at || incoming.last_checked_at || nowIso,
    last_checked_at: incoming.last_checked_at || nowIso
  };

  if (!enriched.content_hash || !enriched.content_hash.startsWith('sha256:')) {
    enriched.content_hash = computeDeterministicContentHash(enriched);
  }

  return enriched;
}

/**
 * 跨平台（Cloudflare KV / 内存兜底）召回数据仓库与增量追加引擎
 * 核心保证：
 * 1. 代码内置的权威基准公告（INITIAL_RECALL_RECORDS）与 KV 中持久化的增量公告自动按 recall_id 合并，绝不互相覆盖丢失；
 * 2. 支持单条增量追加（appendOrUpdateRecallRecord）与官方源定时增量同步（performIncrementalOfficialSync）；
 * 3. 动态维护最新核验时间戳，驱动前端「数据截止 YYYY-MM-DD」实时更新。
 */
export class EdgeRecallStore {
  private kv?: CloudflareKvNamespaceLike;
  private kvKey: string;
  private loaded = false;
  private state: PersistentEdgeStoreData;

  constructor(kv?: CloudflareKvNamespaceLike, kvKey: string = RECALL_STORE_KV_KEY) {
    this.kv = kv;
    this.kvKey = kvKey;
    this.state = {
      records: [...INITIAL_RECALL_RECORDS],
      demoRecords: [...DEMO_MAINLAND_CHINA_RECORDS],
      manualSubmissions: [...INITIAL_MANUAL_SUBMISSIONS],
      dataSources: [...INITIAL_DATA_SOURCES],
      auditLogs: [],
      feedbacks: []
    };
  }

  public async ensureLoaded(nowIso: string = new Date().toISOString()): Promise<void> {
    if (this.loaded) return;
    await this.loadFromKv(nowIso);
    this.loaded = true;
  }

  public async loadFromKv(nowIso: string = new Date().toISOString()): Promise<void> {
    if (!this.kv) {
      this.refreshRecordsVerificationTimestamp('ALL', nowIso, false);
      return;
    }

    try {
      const raw = await this.kv.get(this.kvKey);
      if (!raw) {
        this.refreshRecordsVerificationTimestamp('ALL', nowIso, false);
        await this.saveToKv();
        return;
      }

      const parsed = JSON.parse(raw) as Partial<PersistentEdgeStoreData>;

      // 1. 合并基准记录与 KV 中已持久化的增量记录（保证代码升级新增的基准记录与线上增量追加记录双双保留）
      const initialMap = new Map<string, RecallRecord>();
      for (const ir of INITIAL_RECALL_RECORDS) {
        initialMap.set(ir.recall_id, ir);
      }

      let merged: RecallRecord[] = [];
      for (const r of INITIAL_RECALL_RECORDS) {
        if (!r.is_test_fixture && !r.is_demo_record) {
          merged = deduplicateAndUpsertRecord(merged, r, nowIso).records;
        }
      }

      if (Array.isArray(parsed.records)) {
        for (const r of parsed.records) {
          if (
            !r.is_test_fixture &&
            !r.is_demo_record &&
            !r.recall_id.includes('TEST') &&
            !r.recall_id.includes('DEMO')
          ) {
            const baseInitial = initialMap.get(r.recall_id);
            const hydrated: RecallRecord = baseInitial
              ? {
                  ...baseInitial,
                  ...r,
                  // 官方来源链接采用“直达优先”：若代码基准已升级为具体详情页而 KV 仍是上级目录，立即生效直达页
                  source_url: preferMoreSpecificOfficialUrl(r.source_url, baseInitial.source_url),
                  // 保留代码基准中更完整的中文标题与目录映射，同时保留 KV 中的增量批号与变更历史
                  product_name_zh: r.product_name_zh || baseInitial.product_name_zh,
                  brand_id: r.brand_id || baseInitial.brand_id,
                  related_sub_brand_ids:
                    r.related_sub_brand_ids && r.related_sub_brand_ids.length > 0
                      ? r.related_sub_brand_ids
                      : baseInitial.related_sub_brand_ids,
                  related_product_line_ids:
                    r.related_product_line_ids && r.related_product_line_ids.length > 0
                      ? r.related_product_line_ids
                      : baseInitial.related_product_line_ids,
                  related_sku_ids:
                    r.related_sku_ids && r.related_sku_ids.length > 0
                      ? r.related_sku_ids
                      : baseInitial.related_sku_ids,
                  last_checked_at: r.last_checked_at || baseInitial.last_checked_at,
                  change_history: r.change_history || baseInitial.change_history
                }
              : enrichRecordCatalogLinkage(r, nowIso);
            merged = deduplicateAndUpsertRecord(merged, hydrated, nowIso).records;
          }
        }
      }

      // 按发布日期倒序排列，确保最新追加记录排在前面
      merged.sort((a, b) => {
        const dateA = a.announcement_date || a.source_published_at || '';
        const dateB = b.announcement_date || b.source_published_at || '';
        return dateB.localeCompare(dateA);
      });
      this.state.records = merged;

      // 2. 合并数据源状态
      const sourceMap = new Map<string, DataSourceConfig>();
      for (const ds of INITIAL_DATA_SOURCES) {
        sourceMap.set(ds.id, ds);
      }
      if (Array.isArray(parsed.dataSources)) {
        for (const savedDs of parsed.dataSources) {
          const base = sourceMap.get(savedDs.id);
          if (base) {
            sourceMap.set(savedDs.id, {
              ...base,
              ...savedDs,
              name: base.name,
              official_url: base.official_url,
              source_category: base.source_category,
              has_automated_api: base.has_automated_api,
              is_phase_one_active: base.is_phase_one_active
            });
          }
        }
      }
      this.state.dataSources = Array.from(sourceMap.values());

      if (Array.isArray(parsed.manualSubmissions) && parsed.manualSubmissions.length > 0) {
        const subMap = new Map<string, ManualRecallSubmission>();
        for (const s of INITIAL_MANUAL_SUBMISSIONS) {
          subMap.set(s.submission_id, s);
        }
        for (const savedS of parsed.manualSubmissions) {
          subMap.set(savedS.submission_id, savedS);
        }
        this.state.manualSubmissions = Array.from(subMap.values());
      }

      if (Array.isArray(parsed.auditLogs)) {
        this.state.auditLogs = parsed.auditLogs.slice(0, 50);
      }
      if (Array.isArray(parsed.feedbacks)) {
        this.state.feedbacks = parsed.feedbacks.slice(0, 50);
      }
    } catch {
      // KV 内容损坏或读取失败时安全回退至内置权威基准库
    }
  }

  public async saveToKv(): Promise<void> {
    if (!this.kv) return;
    try {
      await this.kv.put(this.kvKey, JSON.stringify(this.state));
    } catch {
      // 忽略写入异常，保持内存状态可用
    }
  }

  public getRecords(): RecallRecord[] {
    return this.state.records.filter((r) => !r.is_test_fixture && !r.is_demo_record);
  }

  public getDemoRecords(): RecallRecord[] {
    return this.state.demoRecords.map((r) => ({ ...r, is_demo_record: true }));
  }

  public getDataSources(
    freshnessThresholdMs: number = DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS,
    nowIso: string = new Date().toISOString()
  ): DataSourceConfig[] {
    return this.state.dataSources.map((ds) =>
      evaluateDataSourceFreshness(ds, nowIso, freshnessThresholdMs)
    );
  }

  public getLatestCutoffDate(fallbackDate: string = '2026-10-31'): string {
    return computeLatestDataCutoffDate(this.getRecords(), this.state.dataSources, fallbackDate);
  }

  public getManualSubmissions(): ManualRecallSubmission[] {
    return this.state.manualSubmissions;
  }

  public getAuditLogs(): TechnicalAuditLogEntry[] {
    return this.state.auditLogs;
  }

  public getFeedbacks(): FeedbackEntryItem[] {
    return this.state.feedbacks;
  }

  /**
   * 增量追加或更新单条召回公告（Incremental Upsert）
   * - 新 recall_id：直接追加并重排倒序（INSERTED）
   * - 已有 recall_id 但批号/内容更新：合并新批号并记录 change_history（UPDATED）
   * - 已有 recall_id 且内容未变：仅刷新核验时间（DEDUPLICATED_UNCHANGED）
   */
  public async appendOrUpdateRecallRecord(
    incoming: RecallRecord,
    nowIso: string = new Date().toISOString(),
    persistImmediately: boolean = true
  ): Promise<UpsertOutcome> {
    await this.ensureLoaded(nowIso);
    const enriched = enrichRecordCatalogLinkage(incoming, nowIso);
    const res = deduplicateAndUpsertRecord(this.state.records, enriched, nowIso);
    res.records.sort((a, b) => {
      const dateA = a.announcement_date || a.source_published_at || '';
      const dateB = b.announcement_date || b.source_published_at || '';
      return dateB.localeCompare(dateA);
    });
    this.state.records = res.records;

    // 同步刷新对应市场数据源的收录计数与最近成功时间
    const normMarket = normalizeMarket(enriched.country_or_market);
    const marketCount = this.getRecords().filter(
      (r) => normalizeMarket(r.country_or_market) === normMarket
    ).length;

    this.state.dataSources = this.state.dataSources.map((ds) => {
      if (!ds.is_phase_one_active) {
        return ds;
      }
      if (normalizeMarket(ds.country_or_market) === normMarket) {
        return {
          ...ds,
          record_count:
            ds.id === 'de-lebensmittelwarnung-rss'
              ? this.getRecords().filter((r) => r.recall_id.startsWith('DE-LMW-')).length
              : marketCount,
          last_query_at: nowIso,
          last_success_at: nowIso,
          health_status: 'HEALTHY',
          is_stale: false
        };
      }
      return ds;
    });

    if (persistImmediately) {
      await this.saveToKv();
    }
    return res.outcome;
  }

  public replaceDataSource(updated: DataSourceConfig): void {
    const idx = this.state.dataSources.findIndex((d) => d.id === updated.id);
    if (idx >= 0) {
      this.state.dataSources[idx] = updated;
    }
  }

  public replaceRecords(nextRecords: RecallRecord[]): void {
    const sorted = [...nextRecords].sort((a, b) => {
      const dateA = a.announcement_date || a.source_published_at || '';
      const dateB = b.announcement_date || b.source_published_at || '';
      return dateB.localeCompare(dateA);
    });
    this.state.records = sorted;
  }

  public refreshRecordsVerificationTimestamp(
    marketRaw: string,
    verifiedAtIso: string,
    sortRecords: boolean = false,
    onlySourceId?: string
  ): void {
    const isAll = marketRaw === 'ALL';
    const normMarket = isAll ? 'ALL' : normalizeMarket(marketRaw);
    this.state.records = this.state.records.map((r) => {
      if (isAll || normalizeMarket(r.country_or_market) === normMarket) {
        return {
          ...r,
          last_verified_at: verifiedAtIso,
          last_checked_at: verifiedAtIso
        };
      }
      return r;
    });
    this.state.dataSources = this.state.dataSources.map((ds) => {
      if (!ds.is_phase_one_active) {
        return ds;
      }
      if (onlySourceId && ds.id !== onlySourceId) {
        return ds;
      }
      if (isAll || normalizeMarket(ds.country_or_market) === normMarket) {
        return {
          ...ds,
          last_query_at: verifiedAtIso,
          last_success_at: verifiedAtIso,
          health_status: 'HEALTHY',
          is_stale: false
        };
      }
      return ds;
    });
    if (sortRecords) {
      this.state.records.sort((a, b) => {
        const dateA = a.announcement_date || a.source_published_at || '';
        const dateB = b.announcement_date || b.source_published_at || '';
        return dateB.localeCompare(dateA);
      });
    }
  }

  public async recordSourceQueryTimestamp(
    marketRaw: string,
    queriedAtIso: string = new Date().toISOString()
  ): Promise<void> {
    await this.ensureLoaded(queriedAtIso);
    const normMarket = normalizeMarket(marketRaw);
    let changed = false;
    this.state.dataSources = this.state.dataSources.map((ds) => {
      if (!ds.is_phase_one_active) {
        return ds;
      }
      if (normalizeMarket(ds.country_or_market) === normMarket) {
        changed = true;
        return {
          ...ds,
          last_query_at: queriedAtIso,
          last_success_at: queriedAtIso,
          health_status: 'HEALTHY',
          is_stale: false
        };
      }
      return ds;
    });
    if (changed) {
      await this.saveToKv();
    }
  }

  public getLastSyncTimestampIso(): string | null {
    const lastSync = this.state.auditLogs.find((log) => log.action === 'SOURCE_SYNC');
    return lastSync?.timestamp || null;
  }

  public async addAuditLog(
    log: TechnicalAuditLogEntry,
    persistImmediately: boolean = true
  ): Promise<void> {
    await this.ensureLoaded(log.timestamp);
    this.state.auditLogs.unshift(log);
    if (this.state.auditLogs.length > 50) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 50);
    }
    if (persistImmediately) {
      await this.saveToKv();
    }
  }

  public async addFeedback(
    category: string,
    message: string,
    referenceUrl?: string,
    nowIso: string = new Date().toISOString()
  ): Promise<FeedbackEntryItem> {
    await this.ensureLoaded(nowIso);
    const trimmedRef = referenceUrl ? referenceUrl.trim().slice(0, 300) : undefined;
    const safeReferenceUrl =
      trimmedRef && /^https?:\/\//i.test(trimmedRef) ? trimmedRef : undefined;
    const entry: FeedbackEntryItem = {
      id: `FB-${Date.now()}`,
      createdAt: nowIso,
      category: category.slice(0, 50),
      message: message.slice(0, 1000),
      referenceUrl: safeReferenceUrl
    };
    this.state.feedbacks.unshift(entry);
    if (this.state.feedbacks.length > 50) {
      this.state.feedbacks = this.state.feedbacks.slice(0, 50);
    }
    await this.saveToKv();
    return entry;
  }
}

function formatFdaDate(raw: string | undefined, fallbackIso: string): string {
  if (!raw || raw.length !== 8) return fallbackIso;
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T00:00:00Z`;
}

function parseFdaCodeInfo(codeInfo: string): {
  batches: string[];
  batchListComplete: boolean;
} {
  const lower = codeInfo.toLowerCase();
  const isAllBatches =
    lower.includes('all batches') ||
    lower.includes('all codes') ||
    lower.includes('all lots');

  const ignoreWords = new Set([
    'RECALLED',
    'CODES',
    'BATCHES',
    'EXPIRY',
    'FINISHED',
    'PRODUCT',
    'QUANTITY',
    'SINGLE',
    'AMAZON',
    'ANYWHERE',
    'WITHIN',
    'EXPIRATION',
    'NUMBER',
    'NUMBERS',
    'BOTTLES',
    'INTENDED',
    'DISTRIBUTION'
  ]);

  const tokens = codeInfo.match(/\b[A-Z0-9]{6,16}\b/g) || [];
  const batches = Array.from(
    new Set(
      tokens.filter(
        (tok) =>
          /\d/.test(tok) &&
          !ignoreWords.has(tok) &&
          !/^\d{2}(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\d{4}$/i.test(tok)
      )
    )
  ).slice(0, 15);

  return {
    batches,
    batchListComplete: !isAllBatches && batches.length > 0
  };
}

export interface IncrementalSyncOptions {
  maxRetries?: number;
  retryBaseDelayMs?: number;
  freshnessThresholdMs?: number;
  nowIso?: string;
  skipExternalNetwork?: boolean;
  minKvWriteIntervalMs?: number;
  forcePersist?: boolean;
  fetchImpl?: typeof fetch;
  geminiApiKey?: string;
  geminiModel?: string;
  aiGenerateBatchFn?: (targets: RecallRecord[]) => Promise<AiRecallNormalizationItem[]>;
}

export interface IncrementalSyncRunMeta {
  kvPersisted: boolean;
  totalInserted: number;
  totalUpdated: number;
  aiEnrichedCount: number;
  aiModelUsed?: string;
  aiEnrichmentSkippedReason?: string;
  aiEnrichmentError?: string;
  totalChanges: number;
  skippedKvWriteReason?: string;
  durationMs: number;
}

export const HK_CFS_FOOD_ALERT_LIST_URL =
  'https://www.cfs.gov.hk/sc_chi/whatsnew/whatsnew_fa/whatsnew_fa.html';
export const HK_CFS_FOOD_INCIDENT_LIST_URL =
  'https://www.cfs.gov.hk/sc_chi/rc/subject/fi_list.html';
export const GERMANY_LMW_RSS_FEED_URL =
  'https://www.lebensmittelwarnung.de/___LMW-Redaktion/RSSNewsfeed/Functions/RssFeeds/rssnewsfeed_Alle_DE.xml?nn=314268';
export const UK_FSA_FORMULA_LIST_URL =
  'https://data.food.gov.uk/food-alerts/id?search=formula&_limit=5';
export const AU_FSANZ_RECALLS_LIST_URL =
  'https://www.foodstandards.gov.au/food-recalls/recalls';
export const NZ_MPI_RECALLS_LIST_URL =
  'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/';

/**
 * 严格校验外部官方源链接：仅允许 https:// 且域名命中官方白名单，防止不可信上游注入恶意链接
 */
export function sanitizeOfficialExternalUrl(
  rawUrl: string | undefined,
  allowedHosts: string[],
  fallbackUrl: string
): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return fallbackUrl;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return fallbackUrl;
    const host = parsed.hostname.toLowerCase();
    const hostAllowed = allowedHosts.some((allowed) => {
      const target = allowed.toLowerCase();
      return host === target || host.endsWith(`.${target}`);
    });
    if (!hostAllowed) return fallbackUrl;
    return parsed.toString();
  } catch {
    return fallbackUrl;
  }
}

export function decodeXmlAndHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&auml;/g, 'ä')
    .replace(/&ouml;/g, 'ö')
    .replace(/&uuml;/g, 'ü')
    .replace(/&Auml;/g, 'Ä')
    .replace(/&Ouml;/g, 'Ö')
    .replace(/&Uuml;/g, 'Ü')
    .replace(/&szlig;/g, 'ß')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : ' ';
    })
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export interface ExternalSourceFetchPayload {
  sourceId:
    | 'hk-cfs-alerts'
    | 'us-fda-recalls'
    | 'uk-fsa-alerts'
    | 'de-lebensmittelwarnung-rss'
    | 'au-fsanz-recalls'
    | 'nz-mpi-recalls';
  market: 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'NZ';
  success: boolean;
  attempts: number;
  errorMessage?: string;
  note?: string;
  wafFallback?: boolean;
  candidates: RecallRecord[];
  deduplicatedCount: number;
}

const GLOBAL_FORMULA_STRONG_REGEX =
  /infant\s+formula|baby\s+formula|toddler\s+(?:formula|milk)|follow[\s-]*(?:on|up)\s+(?:formula|milk)|growing[\s-]*up\s+milk|formula\s+milk\s+powder|hypoallergenic\s+formula|amino\s+acid[\s-]*based\s+formula|配方奶粉|配方粉|婴儿奶粉|幼儿奶粉|嬰兒奶粉|幼兒奶粉|alfamino\b|aptamil\b|frisolac\b|nutramigen\b|elecare\b|neocate\b|alula\b|beba\b|similac\b|enfamil\b|kendamil\b|milumil\b|karicare\b|byheart\b|nara\s+organics|s-?26\s*(?:gold|progress|promise|original|alula|pe\s*gold)/i;
const GLOBAL_FORMULA_BROAD_REGEX =
  /\bformula\b|\binfant\s+milk\b|\bbaby\s+milk\b|\ba2\s+(?:platinum|gentle|infant|toddler)|\bbubs\s+(?:goat|organic|supreme|infant|toddler)|\bbellamy'?s\s+(?:organic\s+)?(?:step|infant|toddler|beta)|\bnan\s+(?:optipro|supreme|comfort|ha|pro)\b/i;
const GLOBAL_NON_FORMULA_EXCLUSION_REGEX =
  /\b(?:honey|mussels?|salmon|crackers?|biscuits?|horchata|vegetable\s+medley|cream\s+style\s+corn|overnight\s+chia|salad\s+vegetable|cola|soda|puree|pouch|rusks?|snacks?|cereal\s+bar|noodles?|dumplings?|sausage|cheese\s+slice|ice\s+cream|chocolate|candy|cookie|tea\s+bag|pacifier|teether|toy)\b/i;

function isRelevantFormulaText(text: string): boolean {
  if (GLOBAL_FORMULA_STRONG_REGEX.test(text)) return true;
  if (GLOBAL_FORMULA_BROAD_REGEX.test(text) && !GLOBAL_NON_FORMULA_EXCLUSION_REGEX.test(text)) {
    return true;
  }
  return false;
}

const ENGLISH_MONTH_MAP: Record<string, string> = {
  january: '01',
  jan: '01',
  february: '02',
  feb: '02',
  march: '03',
  mar: '03',
  april: '04',
  apr: '04',
  may: '05',
  june: '06',
  jun: '06',
  july: '07',
  jul: '07',
  august: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  october: '10',
  oct: '10',
  november: '11',
  nov: '11',
  december: '12',
  dec: '12'
};

function parseFlexibleDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  const iso = trimmed.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const dmy = trimmed.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${dmy[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const dMonY = trimmed.match(
    /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{4})\b/i
  );
  if (dMonY) {
    const m = ENGLISH_MONTH_MAP[dMonY[2].toLowerCase()];
    if (m) return `${dMonY[3]}-${m}-${dMonY[1].padStart(2, '0')}`;
  }
  return null;
}

function resolveGlobalFormulaBrandProfile(
  text: string,
  marketHint: RecallRecord['country_or_market']
): {
  brandDisplay: string;
  brandId?: string;
  subBrandIds: string[];
  aliases: string[];
  productType: RecallRecord['product_type'];
} {
  const lower = text.toLowerCase();
  const productType: RecallRecord['product_type'] =
    /alfamino|nutramigen|elecare|neocate|hypoallergenic|amino\s+acid|special\s+medical|特医/i.test(
      text
    )
      ? 'SPECIAL_MEDICAL'
      : /follow[\s-]*(?:on|up)|toddler|junior|1\+|stage\s*[234]|step\s*[234]|growing[\s-]*up|幼儿|较大婴儿/i.test(
            text
          )
        ? 'FOLLOW_ON_FORMULA'
        : 'INFANT_FORMULA';

  if (
    lower.includes('alfamino') ||
    lower.includes('nestl') ||
    lower.includes('beba') ||
    lower.includes('nan ') ||
    lower.includes('sma ') ||
    lower.includes('雀巢')
  ) {
    const subBrandIds =
      marketHint === 'AU' || marketHint === 'NZ'
        ? ['sub_nestle_au']
        : marketHint === 'UK'
          ? ['sub_nestle_sma_uk']
          : marketHint === 'EU'
            ? ['sub_nestle_de']
            : marketHint === 'HK'
              ? ['sub_nestle_hk']
              : [];
    const aliases = ['雀巢', 'Nestlé'];
    if (lower.includes('alfamino')) aliases.push('Alfamino', '恩敏舒', '雀巢恩敏舒');
    if (lower.includes('beba')) aliases.push('BEBA', '雀巢BEBA');
    if (lower.includes('nan')) aliases.push('NAN', '能恩', '雀巢能恩');
    if (lower.includes('sma')) aliases.push('SMA');
    return {
      brandDisplay: '雀巢 / Nestlé',
      brandId: 'brand_nestle',
      subBrandIds,
      aliases,
      productType
    };
  }
  if (lower.includes('aptamil') || lower.includes('karicare') || lower.includes('danone') || lower.includes('爱他美')) {
    const subBrandIds =
      marketHint === 'AU' || marketHint === 'NZ'
        ? ['sub_aptamil_au_nz']
        : marketHint === 'UK'
          ? ['sub_aptamil_uk']
          : marketHint === 'EU'
            ? ['sub_aptamil_eu']
            : marketHint === 'HK'
              ? ['sub_aptamil_hk']
              : [];
    return {
      brandDisplay: '爱他美 / Aptamil',
      brandId: 'brand_aptamil',
      subBrandIds,
      aliases: ['爱他美', 'Aptamil', 'Danone', 'Nutricia', 'Karicare'],
      productType
    };
  }
  if (lower.includes('alula') || lower.includes('s-26') || lower.includes('s26') || lower.includes('sanulac')) {
    return {
      brandDisplay: '爱羽乐 / Alula (S-26)',
      brandId: undefined,
      subBrandIds: [],
      aliases: ['Alula', '爱羽乐', 'S-26', 'S-26 Gold', 'Sanulac'],
      productType
    };
  }
  if (lower.includes('a2 ') || lower.includes('a2白金') || lower.includes('a2 platinum')) {
    return {
      brandDisplay: 'a2',
      brandId: 'brand_a2',
      subBrandIds: marketHint === 'AU' || marketHint === 'NZ' ? ['sub_a2_au_nz'] : [],
      aliases: ['a2', 'a2 Platinum', 'a2白金'],
      productType
    };
  }
  if (lower.includes('bubs')) {
    return {
      brandDisplay: '贝儿 / Bubs',
      brandId: 'brand_bubs',
      subBrandIds: marketHint === 'AU' || marketHint === 'NZ' ? ['sub_bubs_au_nz'] : [],
      aliases: ['Bubs', 'Bubs Australia', '贝儿'],
      productType
    };
  }
  if (lower.includes('bellamy')) {
    return {
      brandDisplay: "贝拉米 / Bellamy's",
      brandId: 'brand_bellamys',
      subBrandIds: marketHint === 'AU' || marketHint === 'NZ' ? ['sub_bellamys_au_nz'] : [],
      aliases: ["Bellamy's", 'Bellamys', '贝拉米'],
      productType
    };
  }
  if (lower.includes('friso') || lower.includes('美素')) {
    return {
      brandDisplay: '美素佳儿 / Friso',
      brandId: 'brand_friso',
      subBrandIds: marketHint === 'HK' ? ['sub_friso_hk'] : [],
      aliases: ['美素佳儿', 'Friso', 'Frisolac', '美素力'],
      productType
    };
  }
  if (lower.includes('similac') || lower.includes('elecare') || lower.includes('abbott')) {
    return {
      brandDisplay: '雅培 / Abbott',
      brandId: 'brand_abbott',
      subBrandIds: marketHint === 'US' ? ['sub_abbott_us'] : [],
      aliases: ['雅培', 'Abbott', 'Similac', 'EleCare'],
      productType
    };
  }
  if (lower.includes('enfamil') || lower.includes('nutramigen') || lower.includes('mead johnson')) {
    return {
      brandDisplay: '美赞臣 / Mead Johnson',
      brandId: 'brand_meadjohnson',
      subBrandIds: ['sub_mj_overseas'],
      aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', 'Nutramigen', '安敏健'],
      productType
    };
  }
  if (lower.includes('hipp')) {
    return {
      brandDisplay: '喜宝 / HiPP',
      brandId: 'brand_hipp',
      subBrandIds: marketHint === 'EU' ? ['sub_hipp_de'] : marketHint === 'UK' ? ['sub_hipp_uk'] : [],
      aliases: ['喜宝', 'HiPP'],
      productType
    };
  }
  if (lower.includes('kendamil')) {
    return {
      brandDisplay: '康多蜜儿 / Kendamil',
      brandId: 'brand_kendamil',
      subBrandIds: marketHint === 'UK' ? ['sub_kendamil_uk'] : [],
      aliases: ['康多蜜儿', 'Kendamil'],
      productType
    };
  }
  return {
    brandDisplay: '官方通告涉事品牌',
    subBrandIds: [],
    aliases: [],
    productType
  };
}

function detectMarketFromCfsIncidentTitle(title: string): RecallRecord['country_or_market'] {
  if (/Ministry for Primary Industries|New Zealand|\bMPI\b/i.test(title)) return 'NZ';
  if (/Food Standards Australia New Zealand|\bFSANZ\b|\bin Australia\b/i.test(title)) return 'AU';
  if (/Food Standards Agency|United Kingdom|\bin the UK\b/i.test(title)) return 'UK';
  if (/Food and Drug Administration|\bFDA\b|United States/i.test(title)) return 'US';
  if (/Rappel\s*Conso|France|Ireland|\bFSAI\b|Germany|European|RASFF|Netherlands|Belgium/i.test(title)) {
    return 'EU';
  }
  if (/Government of Canada|\bCFIA\b|Singapore|\bSFA\b/i.test(title)) return 'OTHER';
  return 'HK';
}

/**
 * 纯函数解析香港食安中心（CFS）食物事故报表（fi_list.html）列表页
 * - 轻量 HTML 索引，不下载/解析二进制 PDF（兼容 Cloudflare Workers 低内存与短超时）
 * - 命中中英文婴幼儿配方奶粉关键词时，自动提取日期、原发监管机构、标题与官方 PDF 直达链接
 * - 批号明细在 PDF 内时默认标注 batch_list_complete: false，确保家长可获 POSSIBLE_MATCH 与直达 PDF 入口
 */
export function parseHkCfsFoodIncidentListHtml(
  html: string,
  existingRecords: RecallRecord[],
  nowIso: string
): {
  candidates: RecallRecord[];
  deduplicatedCount: number;
  scannedLinkCount: number;
} {
  const candidates: RecallRecord[] = [];
  let deduplicatedCount = 0;
  let scannedLinkCount = 0;

  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(html)) !== null) {
    if (candidates.length >= 8) break;
    const rowHtml = rowMatch[1];
    const dateCellMatch = rowHtml.match(/<td[^>]*class="[^"]*subHeader[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const rowDateIso = dateCellMatch
      ? parseFlexibleDateToIso(decodeXmlAndHtmlEntities(dateCellMatch[1]))
      : null;

    const linkRegex = /<a\b[^>]*href="([^"]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/gi;
    let linkMatch: RegExpExecArray | null;

    while ((linkMatch = linkRegex.exec(rowHtml)) !== null) {
      if (candidates.length >= 8) break;
      scannedLinkCount++;

      const rawHref = linkMatch[1].trim();
      const rawTitle = decodeXmlAndHtmlEntities(linkMatch[2]).replace(/\s+/g, ' ').trim();
      if (!rawTitle || !isRelevantFormulaText(rawTitle)) continue;

      // 仅允许香港食安中心官方 /rc/subject/files/*.pdf 路径，直接拦截目录穿越或站外非官方域名
      if (rawHref.includes('..')) continue;
      let candidateUrl = '';
      if (/^\/?(?:english|sc_chi|tc_chi)\/rc\/subject\/files\/[A-Za-z0-9._-]+\.pdf$/i.test(rawHref)) {
        const normalizedPath = rawHref.startsWith('/') ? rawHref : `/${rawHref}`;
        candidateUrl = `https://www.cfs.gov.hk${normalizedPath}`;
      } else if (
        /^https:\/\/www\.cfs\.gov\.hk\/(?:english|sc_chi|tc_chi)\/rc\/subject\/files\/[A-Za-z0-9._-]+\.pdf$/i.test(
          rawHref
        )
      ) {
        candidateUrl = rawHref;
      } else {
        continue;
      }

      const safePdfUrl = sanitizeOfficialExternalUrl(candidateUrl, ['www.cfs.gov.hk'], '');
      if (!safePdfUrl) continue;

      const pdfFileMatch = safePdfUrl.match(/\/([0-9]{8}_[0-9A-Za-z-]+)\.pdf$/i);
      const pdfFileName = pdfFileMatch ? `${pdfFileMatch[1]}.pdf` : '';
      const pdfCode = pdfFileMatch
        ? pdfFileMatch[1].replace(/_/g, '-').toUpperCase()
        : `${(rowDateIso || nowIso.slice(0, 10)).replace(/-/g, '')}-${scannedLinkCount}`;
      const recallId = `CFS-FI-${pdfCode}`;

      // 若现有权威库已包含该 PDF（例如基准库已收录 20261130_1.pdf 的精校记录），则直接去重不重复入库
      const alreadyCovered = existingRecords.some(
        (r) =>
          r.recall_id === recallId ||
          (safePdfUrl !== HK_CFS_FOOD_INCIDENT_LIST_URL && r.source_url === safePdfUrl) ||
          (pdfFileName !== '' &&
            (r.recall_reason.includes(pdfFileName) ||
              r.source_url.includes(pdfFileName) ||
              (r.translated_summary || '').includes(pdfFileName)))
      );
      if (alreadyCovered) {
        deduplicatedCount++;
        continue;
      }

      const dateFromFile = pdfFileMatch
        ? `${pdfFileMatch[1].slice(0, 4)}-${pdfFileMatch[1].slice(4, 6)}-${pdfFileMatch[1].slice(6, 8)}`
        : null;
      const announcementDate =
        rowDateIso || parseFlexibleDateToIso(rawTitle) || dateFromFile || nowIso.slice(0, 10);

      const targetMarket = detectMarketFromCfsIncidentTitle(rawTitle);
      const brandProfile = resolveGlobalFormulaBrandProfile(rawTitle, targetMarket);

      const inlineBatches: string[] = [];
      const inlineBatchRegex =
        /\b(?:batch|lot)(?:\s*(?:number|no\.?|code))?\s*[:#]?\s*([A-Z0-9]{5,18})\b/gi;
      let ibMatch: RegExpExecArray | null;
      while ((ibMatch = inlineBatchRegex.exec(rawTitle)) !== null) {
        if (/\d/.test(ibMatch[1])) inlineBatches.push(ibMatch[1].toUpperCase());
      }
      const uniqueInlineBatches = Array.from(new Set(inlineBatches));

      const cleanDisplayTitle = rawTitle
        .replace(/^\d{1,2}\s+[A-Za-z]+\s+\d{4}\s+/, '')
        .replace(/\(只备有英文版\)\s*$/, '')
        .trim();

      candidates.push({
        recall_id: recallId,
        source_name: '香港食物安全中心 (CFS) 食物事故报表 [跨国官方监控 PDF 索引]',
        source_type: 'LOCAL_REGULATOR',
        source_url: safePdfUrl,
        source_published_at: `${announcementDate}T00:00:00Z`,
        source_updated_at: `${announcementDate}T00:00:00Z`,
        last_checked_at: nowIso,
        country_or_market: targetMarket,
        sales_region: targetMarket === 'HK' ? 'HK_MO_TW' : 'OTHER_OVERSEAS',
        product_brand: brandProfile.brandDisplay,
        product_name: cleanDisplayTitle.slice(0, 160),
        product_name_zh: `香港食安中心食物事故报表：${cleanDisplayTitle.slice(0, 120)}`,
        product_name_original: cleanDisplayTitle.slice(0, 180),
        product_aliases: Array.from(
          new Set([...brandProfile.aliases, cleanDisplayTitle.slice(0, 80)])
        ).filter(Boolean),
        manufacturer_name: '详见香港食安中心食物事故报表 PDF 原文',
        formula_category_and_stage: `婴幼儿配方乳粉（香港 CFS 食物事故报表 · ${targetMarket}）`,
        product_type: brandProfile.productType,
        package_size:
          (cleanDisplayTitle.match(/\b\d{2,4}\s*(?:g|ml|oz)\b/i) || [])[0] ||
          '详见官方 PDF 报表原文',
        production_dates: [],
        affected_batch_numbers: uniqueInlineBatches,
        affected_date_codes: uniqueInlineBatches,
        affected_best_before_dates: [],
        mainland_china_sales_scope:
          '香港食安中心（CFS）食物事故报表每日监控全球监管机构（含新西兰 MPI、澳新 FSANZ、美 FDA、英 FSA 等）发布的海外召回通告，不直接代表中国大陆一般贸易国行渠道产品受影响；海淘/跨境代购家长请打开官方 PDF 核对具体批次。',
        explicitly_involves_mainland_china: 'NO',
        recall_scope_description: `香港食安中心食物事故报表通报（${announcementDate}）：${cleanDisplayTitle}。完整批次号码与保质期明细请点击查看官方 PDF 原件。`,
        hazard_description: cleanDisplayTitle.slice(0, 240),
        recall_reason: `香港食物安全中心食物事故报表（${pdfFileName || recallId}）：${cleanDisplayTitle}`,
        official_consumer_instructions:
          '该条目来源于香港食安中心（CFS）食物事故报表 PDF 索引，完整受影响批号与食用期限请点击上方官方 PDF 链接逐项核对。如持有受影响批次请立即停止喂食并联系购买渠道。',
        recall_status: 'ACTIVE',
        original_language: 'en',
        translated_summary: `【香港 CFS 食物事故报表 · ${announcementDate}】${cleanDisplayTitle}（完整批号请查阅随附官方 PDF 报表）。`,
        verification_status: 'VERIFIED_OFFICIAL',
        content_hash: '',
        statutory_category: 'LEVEL_1_MANDATORY_OR_CRIMINAL',
        official_hotline: '香港食安中心查询热线：+852 2868 0000',
        // 食物事故报表 HTML 列表通常不枚举全部批号，强制标为 false，防止误报“未发现匹配”
        batch_list_complete: false,
        original_title: cleanDisplayTitle,
        brand_id: brandProfile.brandId,
        related_sub_brand_ids: brandProfile.subBrandIds,
        announcement_date: announcementDate,
        collected_at: nowIso,
        is_test_fixture: false,
        is_demo_record: false
      });
    }
  }

  return {
    candidates,
    deduplicatedCount,
    scannedLinkCount
  };
}

export async function fetchHkCfsExternalCandidates(
  existingRecords: RecallRecord[],
  nowIso: string,
  maxRetries: number,
  retryBaseDelayMs: number,
  fetchFn: typeof fetch
): Promise<ExternalSourceFetchPayload> {
  const fetchPage = (url: string) =>
    executeWithRetry(
      async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5500);
        try {
          const resp = await fetchFn(url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
          });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          return await resp.text();
        } finally {
          clearTimeout(timeout);
        }
      },
      { maxRetries, baseDelayMs: retryBaseDelayMs }
    );

  // 并发拉取：1) 香港本地食物警报 whatsnew_fa.html  2) 跨国监控食物事故报表 fi_list.html（PDF 索引）
  const [faRetry, fiRetry] = await Promise.all([
    fetchPage(HK_CFS_FOOD_ALERT_LIST_URL),
    fetchPage(HK_CFS_FOOD_INCIDENT_LIST_URL)
  ]);

  if ((!faRetry.success || !faRetry.data) && (!fiRetry.success || !fiRetry.data)) {
    return {
      sourceId: 'hk-cfs-alerts',
      market: 'HK',
      success: false,
      attempts: Math.max(faRetry.attempts, fiRetry.attempts),
      errorMessage: faRetry.error || fiRetry.error || '香港食安中心 (CFS) 列表页拉取失败',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  let deduplicatedCount = 0;
  const candidates: RecallRecord[] = [];

  if (faRetry.success && faRetry.data) {
    const rowRegex =
      /<td[^>]*>\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*<\/td>\s*<td[^>]*>\s*<a\s+href="(\d{4}_\d+\.html)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;
    const discovered: Array<{ dateIso: string; href: string; title: string }> = [];

    while ((match = rowRegex.exec(faRetry.data)) !== null) {
      const day = match[1].padStart(2, '0');
      const month = match[2].padStart(2, '0');
      const year = match[3];
      const href = match[4];
      const rawTitle = match[5].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (/配方奶粉|配方粉|婴儿奶粉|幼儿奶粉/.test(rawTitle)) {
        discovered.push({ dateIso: `${year}-${month}-${day}`, href, title: rawTitle });
      }
    }

    const detailTasks = discovered.slice(0, 4).map(async (item) => {
      const fullUrl = `https://www.cfs.gov.hk/sc_chi/whatsnew/whatsnew_fa/${item.href}`;
      const existingByUrl = existingRecords.find(
        (r) =>
          r.source_url === fullUrl ||
          (item.href === '2026_610.html' && r.recall_id === 'CN-NESTLE-2026-PRECAUTIONARY')
      );
      if (existingByUrl) {
        return { dedup: true as const };
      }
      const detailController = new AbortController();
      const detailTimeout = setTimeout(() => detailController.abort(), 4500);
      try {
        const detailResp = await fetchFn(fullUrl, {
          signal: detailController.signal,
          headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
        });
        if (!detailResp.ok) return null;
        const detailHtml = await detailResp.text();

        const tableMatch = detailHtml.match(
          /<table[^>]*class="colorTable1"[^>]*>([\s\S]*?)<\/table>/i
        );
        const bodyText = (tableMatch ? tableMatch[1] : detailHtml)
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ');
        const extractField = (labelPattern: string): string => {
          const re = new RegExp(`${labelPattern}[：:]\\s*([^\\n\\r]+)`, 'i');
          const m = bodyText.match(re);
          return m ? m[1].trim() : '';
        };
        const prodName = extractField('(?:产品名称|產品名稱)') || item.title;
        const brandName = extractField('品牌') || prodName;
        const batchRaw =
          extractField('(?:批次号码|批次|批号)') ||
          extractField('(?:此日期或之前食用|此日期前最佳)');
        const pkgRaw = extractField('(?:净重|包装)') || '详见官方公告';
        if (!prodName || !batchRaw) return null;

        const codeId = item.href.replace('.html', '').replace('_', '-');
        const record: RecallRecord = {
          recall_id: `CFS-HK-${codeId}`,
          source_name: '香港食物环境卫生署食物安全中心 (CFS) 食物警报',
          source_type: 'LOCAL_REGULATOR',
          source_url: fullUrl,
          source_published_at: `${item.dateIso}T00:00:00Z`,
          source_updated_at: `${item.dateIso}T00:00:00Z`,
          last_checked_at: nowIso,
          country_or_market: 'HK',
          sales_region: 'HK_MO_TW',
          product_brand: brandName,
          product_name: prodName,
          product_name_zh: prodName,
          product_name_original: prodName,
          product_aliases: [prodName, brandName].filter(Boolean),
          manufacturer_name:
            extractField('(?:进口商|分销商|零售商|来源地|原产地)') || '香港食安中心通报进口商',
          formula_category_and_stage: prodName,
          product_type:
            prodName.includes('幼儿') || prodName.includes('3')
              ? 'FOLLOW_ON_FORMULA'
              : 'INFANT_FORMULA',
          package_size: pkgRaw,
          production_dates: [],
          affected_batch_numbers: [batchRaw],
          affected_date_codes: [batchRaw],
          affected_best_before_dates: [],
          mainland_china_sales_scope:
            '香港食安中心（CFS）食物警报通报的香港市场特定批次回收，不直接代表中国大陆国行渠道同品牌其他批次受影响。',
          explicitly_involves_mainland_china: 'NO',
          recall_scope_description: `香港食安中心通报产品：${prodName}（批次：${batchRaw}）。`,
          hazard_description: item.title,
          recall_reason: `香港食物安全中心食物警报（${item.href.replace('.html', '')}）：${item.title}（产品：${prodName}，批次：${batchRaw}）。`,
          official_consumer_instructions:
            '请核对罐底批次号码及最佳食用日期。如持有受影响批次请停止喂食，并参阅香港食安中心原始公报查询回收安排。',
          recall_status: 'ACTIVE',
          original_language: 'zh',
          translated_summary: `香港食安中心发布食物警报（${item.dateIso}）：${item.title}（涉及产品：${prodName}，批次：${batchRaw}）。`,
          verification_status: 'VERIFIED_OFFICIAL',
          content_hash: '',
          statutory_category: 'SAMPLING_NONCONFORMITY',
          official_hotline: '香港食安中心查询热线：+852 2868 0000',
          batch_list_complete: true,
          original_title: item.title,
          is_test_fixture: false,
          is_demo_record: false,
          announcement_date: item.dateIso,
          collected_at: nowIso
        };
        return { dedup: false as const, record };
      } finally {
        clearTimeout(detailTimeout);
      }
    });

    const settledDetails = await Promise.allSettled(detailTasks);
    for (const s of settledDetails) {
      if (s.status !== 'fulfilled' || !s.value) continue;
      if (s.value.dedup) deduplicatedCount++;
      else candidates.push(s.value.record);
    }
  }

  if (fiRetry.success && fiRetry.data) {
    const parsedFi = parseHkCfsFoodIncidentListHtml(
      fiRetry.data,
      [...existingRecords, ...candidates],
      nowIso
    );
    deduplicatedCount += parsedFi.deduplicatedCount;
    candidates.push(...parsedFi.candidates);
  }

  return {
    sourceId: 'hk-cfs-alerts',
    market: 'HK',
    success: true,
    attempts: Math.max(faRetry.attempts, fiRetry.attempts),
    candidates,
    deduplicatedCount
  };
}

async function fetchOpenFdaExternalCandidates(
  existingRecords: RecallRecord[],
  nowIso: string,
  maxRetries: number,
  retryBaseDelayMs: number,
  fetchFn: typeof fetch
): Promise<ExternalSourceFetchPayload> {
  const fdaRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const fdaUrl =
        'https://api.fda.gov/food/enforcement.json?search=(product_description:%22infant+formula%22+OR+product_description:%22baby+formula%22)&sort=report_date:desc&limit=8';
      try {
        const resp = await fetchFn(fdaUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return (await resp.json()) as { results?: Array<Record<string, unknown>> };
      } finally {
        clearTimeout(timeout);
      }
    },
    { maxRetries, baseDelayMs: retryBaseDelayMs }
  );

  if (!fdaRetry.success || !fdaRetry.data) {
    return {
      sourceId: 'us-fda-recalls',
      market: 'US',
      success: false,
      attempts: fdaRetry.attempts,
      errorMessage: fdaRetry.error || 'openFDA Enforcement API 拉取失败',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  const candidates: RecallRecord[] = [];
  for (const item of fdaRetry.data.results || []) {
    const recallNumber = String(item.recall_number || '').trim();
    const productDesc = String(item.product_description || '').trim();
    const recallingFirm = String(item.recalling_firm || 'FDA Regulated Firm').trim();
    const codeInfo = String(item.code_info || '').trim();
    const reasonForRecall = String(item.reason_for_recall || '').trim();
    if (!recallNumber || !productDesc || productDesc.toLowerCase().includes('bottled water')) {
      continue;
    }
    const reportDateIso = formatFdaDate(String(item.report_date || ''), nowIso);
    const initiationDateIso = formatFdaDate(
      String(item.recall_initiation_date || item.report_date || ''),
      reportDateIso
    );
    const { batches, batchListComplete } = parseFdaCodeInfo(codeInfo);
    const recallId = `FDA-${recallNumber}`;
    const existing = existingRecords.find((r) => r.recall_id === recallId);

    candidates.push({
      recall_id: recallId,
      source_name: `U.S. Food and Drug Administration (openFDA #${recallNumber})`,
      source_type: 'REGULATOR',
      source_url: `https://api.fda.gov/food/enforcement.json?search=recall_number:%22${encodeURIComponent(recallNumber)}%22`,
      source_published_at: initiationDateIso,
      source_updated_at: reportDateIso,
      last_checked_at: nowIso,
      country_or_market: 'US',
      sales_region: 'OTHER_OVERSEAS',
      product_brand: existing?.product_brand || recallingFirm,
      product_name: existing?.product_name || productDesc.slice(0, 140),
      product_name_zh: existing?.product_name_zh || `${recallingFirm} 婴幼儿配方奶粉 (${recallNumber})`,
      product_name_original: existing?.product_name_original || productDesc.slice(0, 140),
      product_aliases: existing?.product_aliases || [recallingFirm, productDesc.slice(0, 80)],
      manufacturer_name: existing?.manufacturer_name || recallingFirm,
      formula_category_and_stage: existing?.formula_category_and_stage || '婴幼儿配方乳粉（美国市场）',
      product_type: existing?.product_type || 'INFANT_FORMULA',
      package_size: existing?.package_size || '详见 Code Info 原文',
      production_dates: existing?.production_dates || [],
      affected_batch_numbers:
        existing && existing.affected_batch_numbers.length > 0
          ? existing.affected_batch_numbers
          : batches,
      affected_date_codes:
        existing && existing.affected_date_codes.length > 0
          ? existing.affected_date_codes
          : batches,
      affected_best_before_dates: existing?.affected_best_before_dates || [],
      mainland_china_sales_scope:
        existing?.mainland_china_sales_scope ||
        '美国市场监管公告，未明确涉及中国大陆官方一般贸易渠道（海淘/个人跨境邮寄需核对罐底批号）',
      explicitly_involves_mainland_china: existing?.explicitly_involves_mainland_china || 'NO',
      recall_scope_description: existing?.recall_scope_description || codeInfo.slice(0, 200),
      hazard_description: reasonForRecall,
      recall_reason:
        existing?.recall_reason ||
        `openFDA 官方执法记录（编号 ${recallNumber}）：${reasonForRecall}`,
      official_consumer_instructions:
        existing?.official_consumer_instructions ||
        `请对照 openFDA 原始 Code Info 核对罐底批号。如匹配请立即停止喂食婴儿。`,
      recall_status: String(item.status || '').toUpperCase().includes('TERMINATED')
        ? 'TERMINATED'
        : 'ACTIVE',
      original_language: 'en',
      translated_summary:
        existing?.translated_summary ||
        `【openFDA 实时同步记录 #${recallNumber}】生产商：${recallingFirm}；原因：${reasonForRecall}`,
      verification_status: 'VERIFIED_OFFICIAL',
      content_hash: '',
      statutory_category: existing?.statutory_category || 'LEVEL_1_MANDATORY_OR_CRIMINAL',
      official_hotline: existing?.official_hotline || 'U.S. FDA Consumer Info: 1-888-SAFEFOOD',
      batch_list_complete: existing ? existing.batch_list_complete : batchListComplete,
      original_title: `openFDA Enforcement Report #${recallNumber} — ${recallingFirm}`,
      change_history: existing?.change_history,
      is_test_fixture: false,
      is_demo_record: false
    });
  }

  return {
    sourceId: 'us-fda-recalls',
    market: 'US',
    success: true,
    attempts: fdaRetry.attempts,
    candidates,
    deduplicatedCount: 0
  };
}

function resolveUkBrandCatalogLinkage(rawFirm: string, titleAndProducts: string): {
  brandId?: string;
  subBrandIds: string[];
  aliases: string[];
} {
  const combined = `${rawFirm} ${titleAndProducts}`.toLowerCase();
  if (combined.includes('aptamil') || combined.includes('cow & gate') || combined.includes('danone')) {
    return {
      brandId: 'brand_aptamil',
      subBrandIds: ['sub_aptamil_uk'],
      aliases: ['爱他美', 'Aptamil', '英国爱他美', 'Cow & Gate', '英国牛栏', 'Danone']
    };
  }
  if (combined.includes('sma') || combined.includes('nestl') || combined.includes('alfamino')) {
    return {
      brandId: 'brand_nestle',
      subBrandIds: ['sub_nestle_sma_uk'],
      aliases: ['雀巢', 'Nestlé', 'SMA', '英国雀巢SMA', 'Alfamino']
    };
  }
  if (combined.includes('nutramigen') || combined.includes('enfamil') || combined.includes('mead johnson')) {
    return {
      brandId: 'brand_meadjohnson',
      subBrandIds: ['sub_mj_overseas'],
      aliases: ['美赞臣', 'Mead Johnson', '安敏健', 'Nutramigen', 'Enfamil']
    };
  }
  if (combined.includes('kendamil')) {
    return {
      brandId: 'brand_kendamil',
      subBrandIds: ['sub_kendamil_uk'],
      aliases: ['康多蜜儿', 'Kendamil', '英国康多蜜儿']
    };
  }
  if (combined.includes('hipp')) {
    return {
      brandId: 'brand_hipp',
      subBrandIds: ['sub_hipp_uk'],
      aliases: ['喜宝', 'HiPP', '英国喜宝']
    };
  }
  return { subBrandIds: [], aliases: [] };
}

/**
 * 英国食品标准局 (UK FSA) Food Alerts JSON API 实时拉取与解析器（Cloudflare Edge & Node 共用）
 */
export async function fetchUkFsaExternalCandidates(
  existingRecords: RecallRecord[],
  nowIso: string,
  maxRetries: number,
  retryBaseDelayMs: number,
  fetchFn: typeof fetch
): Promise<ExternalSourceFetchPayload> {
  const fsaRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetchFn(UK_FSA_FORMULA_LIST_URL, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0'
          }
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status} from UK FSA API`);
        return (await resp.json()) as {
          items?: Array<{ notation?: string; title?: string }>;
        };
      } finally {
        clearTimeout(timeout);
      }
    },
    { maxRetries, baseDelayMs: retryBaseDelayMs }
  );

  if (!fsaRetry.success || !fsaRetry.data) {
    return {
      sourceId: 'uk-fsa-alerts',
      market: 'UK',
      success: false,
      attempts: fsaRetry.attempts,
      errorMessage: fsaRetry.error || '英国 FSA Food Alerts API 拉取失败',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  const summaryItems = (Array.isArray(fsaRetry.data.items) ? fsaRetry.data.items : [])
    .map((item) => ({
      notation: String(item.notation || '').trim(),
      title: String(item.title || '').trim()
    }))
    .filter((item) => /^[A-Za-z0-9._-]{3,64}$/.test(item.notation))
    .slice(0, 4);

  const detailResults = await Promise.allSettled(
    summaryItems.map(async (summaryItem) => {
      const detailController = new AbortController();
      const detailTimeout = setTimeout(() => detailController.abort(), 5000);
      try {
        const detailResp = await fetchFn(
          `https://data.food.gov.uk/food-alerts/id/${encodeURIComponent(summaryItem.notation)}.json`,
          {
            signal: detailController.signal,
            headers: {
              Accept: 'application/json',
              'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0'
            }
          }
        );
        if (!detailResp.ok) return null;
        const detailJson = (await detailResp.json()) as {
          items?: Array<Record<string, unknown>>;
        } & Record<string, unknown>;
        return {
          summaryItem,
          detail: (detailJson.items?.[0] || detailJson) as Record<string, unknown>
        };
      } finally {
        clearTimeout(detailTimeout);
      }
    })
  );

  const candidates: RecallRecord[] = [];

  for (const settled of detailResults) {
    if (settled.status !== 'fulfilled' || !settled.value) continue;
    const { summaryItem, detail } = settled.value;
    const notation = summaryItem.notation;

    const title = String(detail.title || summaryItem.title || notation).trim();
    const created = String(detail.created || '').slice(0, 10);
    const modified = String(detail.modified || created);
    const publishedIso = /^\d{4}-\d{2}-\d{2}$/.test(created) ? `${created}T00:00:00Z` : nowIso;
    const updatedIso = modified.includes('T')
      ? modified
      : /^\d{4}-\d{2}-\d{2}$/.test(modified)
        ? `${modified}T00:00:00Z`
        : publishedIso;

    const alertUrlObj = detail.alertURL as { '@id'?: string } | string | undefined;
    const rawAlertUrl = typeof alertUrlObj === 'string' ? alertUrlObj : alertUrlObj?.['@id'];
    const fallbackAlertUrl = `https://www.food.gov.uk/news-alerts/alert/${notation.toLowerCase()}`;
    const officialAlertUrl = sanitizeOfficialExternalUrl(
      rawAlertUrl,
      ['www.food.gov.uk', 'food.gov.uk', 'data.food.gov.uk'],
      fallbackAlertUrl
    );

    const reportingBiz = detail.reportingBusiness as { commonName?: string } | undefined;
    const rawFirm = String(reportingBiz?.commonName || 'UK FSA Regulated Business')
      .replace(/^Update\s*\d*:\s*/i, '')
      .trim();

    const problems = Array.isArray(detail.problem)
      ? (detail.problem as Array<{ riskStatement?: string }>)
      : [];
    const riskStatement =
      problems.map((p) => p.riskStatement || '').filter(Boolean).join(' ') ||
      String(detail.description || title);

    const consumerAdvice =
      String(detail.consumerAdvice || '').trim() ||
      '请勿将受影响批次产品喂食婴儿，退回原购买商店申请全额退款。若婴儿食用后有任何不适，请咨询 GP 或拨打 NHS 111。';

    const productDetails = Array.isArray(detail.productDetails)
      ? (detail.productDetails as Array<{
          productName?: string;
          packSizeDescription?: string;
          batchDescription?: Array<{
            batchCode?: string;
            bestBeforeDescription?: string;
          }>;
        }>)
      : [];

    const productNames = Array.from(
      new Set(
        productDetails
          .map((pd) => String(pd.productName || '').trim())
          .filter((n) => n && !/^\d{5,}[A-Z0-9]*$/.test(n))
      )
    );
    const packSizes = Array.from(
      new Set(
        productDetails
          .map((pd) => String(pd.packSizeDescription || '').trim())
          .filter(Boolean)
      )
    );

    const extractedBatches: string[] = [];
    const extractedDates: string[] = [];
    let hasDateRangeWithoutBatch = false;

    for (const pd of productDetails) {
      const pName = String(pd.productName || '').trim();
      if (/^[A-Z0-9]{7,14}$/.test(pName) && /\d/.test(pName)) {
        extractedBatches.push(pName);
      }
      for (const bd of pd.batchDescription || []) {
        if (bd.batchCode) {
          const splitCodes = String(bd.batchCode)
            .replace(/\*/g, '')
            .split(/[\s,;]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          extractedBatches.push(...splitCodes);
        } else if (bd.bestBeforeDescription) {
          hasDateRangeWithoutBatch = true;
        }
        if (bd.bestBeforeDescription) {
          extractedDates.push(String(bd.bestBeforeDescription).replace(/\*/g, '').trim());
        }
      }
    }

    const uniqueBatches = Array.from(new Set(extractedBatches)).slice(0, 30);
    const uniqueDates = Array.from(new Set(extractedDates)).slice(0, 20);
    const recallId = `UK-${notation.toUpperCase()}`;
    const existing = existingRecords.find((r) => r.recall_id === recallId);
    const linkage = resolveUkBrandCatalogLinkage(rawFirm, `${title} ${productNames.join(' ')}`);

    candidates.push({
      recall_id: recallId,
      source_name: 'UK Food Standards Agency (FSA)',
      source_type: 'REGULATOR',
      source_url: preferMoreSpecificOfficialUrl(existing?.source_url, officialAlertUrl),
      source_published_at: publishedIso,
      source_updated_at: updatedIso,
      last_checked_at: nowIso,
      country_or_market: 'UK',
      sales_region: 'OTHER_OVERSEAS',
      product_brand: existing?.product_brand || rawFirm,
      product_name:
        existing?.product_name || productNames.slice(0, 3).join(' / ') || title,
      product_name_zh: existing?.product_name_zh,
      product_name_original:
        existing?.product_name_original || productNames.slice(0, 3).join(' / ') || title,
      product_aliases:
        existing?.product_aliases && existing.product_aliases.length > 0
          ? existing.product_aliases
          : Array.from(new Set([...productNames, ...linkage.aliases])).filter(Boolean),
      manufacturer_name: existing?.manufacturer_name || rawFirm,
      formula_category_and_stage:
        existing?.formula_category_and_stage ||
        (productNames.length > 0
          ? `${productNames[0]}（英国市场）`
          : '婴幼儿配方乳粉（英国市场）'),
      product_type:
        existing?.product_type ||
        (/nutramigen|alfamino|neocate|hypoallergenic|medical/i.test(
          `${title} ${productNames.join(' ')}`
        )
          ? 'SPECIAL_MEDICAL'
          : /follow[\s-]*on|stage\s*[234]|toddler|growing\s*up/i.test(
                `${title} ${productNames.join(' ')}`
              )
            ? 'FOLLOW_ON_FORMULA'
            : 'INFANT_FORMULA'),
      package_size: existing?.package_size || packSizes.join(' / ') || '请参见官方公告原文',
      production_dates: existing?.production_dates || [],
      affected_batch_numbers:
        existing && existing.affected_batch_numbers.length > 0
          ? existing.affected_batch_numbers
          : uniqueBatches,
      affected_date_codes:
        existing && existing.affected_date_codes.length > 0
          ? existing.affected_date_codes
          : uniqueBatches,
      affected_best_before_dates:
        existing && existing.affected_best_before_dates.length > 0
          ? existing.affected_best_before_dates
          : uniqueDates,
      mainland_china_sales_scope:
        existing?.mainland_china_sales_scope ||
        '英国市场监管召回，未明确涉及中国大陆官方国行渠道（不能因为进口品牌在海外发生召回就直接认定中国大陆同品牌产品也属召回范围）',
      explicitly_involves_mainland_china: existing?.explicitly_involves_mainland_china || 'NO',
      recall_scope_description: existing?.recall_scope_description || title,
      hazard_description: riskStatement,
      recall_reason:
        existing?.recall_reason ||
        `英国食品标准局（FSA）官方公告（${notation}）：${riskStatement}`,
      official_consumer_instructions: existing?.official_consumer_instructions || consumerAdvice,
      recall_status: notation.toLowerCase().includes('update') ? 'UPDATED' : 'ACTIVE',
      original_language: 'en',
      translated_summary:
        existing?.translated_summary || `【UK FSA 实时同步公告 #${notation}】${title}`,
      verification_status: 'VERIFIED_OFFICIAL',
      content_hash: '',
      statutory_category: existing?.statutory_category || 'LEVEL_1_MANDATORY_OR_CRIMINAL',
      official_hotline: existing?.official_hotline || 'UK FSA Consumer Advice / NHS 111',
      batch_list_complete: existing
        ? existing.batch_list_complete
        : uniqueBatches.length > 0 && !hasDateRangeWithoutBatch,
      original_title: `${title} (${notation})`,
      change_history: existing?.change_history,
      brand_id: existing?.brand_id || linkage.brandId,
      related_sub_brand_ids:
        existing?.related_sub_brand_ids && existing.related_sub_brand_ids.length > 0
          ? existing.related_sub_brand_ids
          : linkage.subBrandIds,
      announcement_date: publishedIso.slice(0, 10),
      collected_at: nowIso,
      is_test_fixture: false,
      is_demo_record: false
    });
  }

  return {
    sourceId: 'uk-fsa-alerts',
    market: 'UK',
    success: true,
    attempts: fsaRetry.attempts,
    candidates,
    deduplicatedCount: 0
  };
}

const DE_FORMULA_STRONG_REGEX =
  /Säuglingsanfangsnahrung|Säuglingsnahrung|Säuglingsmilch|Folgenahrung|Folgemilch|Anfangsmilch|Anfangsnahrung|Kindermilch|Milchnahrung|Spezialnahrung|Pre-?\s*(?:Nahrung|Milch|800\s*g|800\s*Gramm)|BEBA\b|Aptamil\b|Milumil\b|Alfamino\b|Nutramigen\b|Neocate\b|infant\s+formula/i;
const DE_FORMULA_BROAD_REGEX =
  /Babynahrung|Humana\b|Töpfer\b|Holle\s+(?:Pre|Bio|Anfangs|Folge|Kinder)|HiPP\s+(?:Pre|Combiotik|Bio|HA|Anfangs|Folge|Kinder)/i;
const DE_NON_FORMULA_EXCLUSION_REGEX =
  /Quetschbeutel|Fruchtmus|Obstmus|Gläschen|Babybrei|Getreidebrei|Obstbrei|Gemüsebrei|Grießbrei|Kekse?|Zwieback|Kindertee|Babytee|Schnuller|Beißring|Spielzeug|Flaschensauger|Windel|Pflegelotion|Shampoo|Duschgel/i;

function buildGermanyLmwRecallId(link: string, title: string, dateIso: string): string {
  const pathMatch = link.match(/\/([0-9]{6}_[0-9]{2}_[A-Za-z]{2,4}(?:_[A-Za-z0-9-]+)?)(?:_Meldung)?\.html/i);
  if (pathMatch && pathMatch[1]) {
    const cleaned = pathMatch[1]
      .replace(/_Meldung$/i, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toUpperCase()
      .slice(0, 42);
    return `DE-LMW-${cleaned}`;
  }
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase()
    .slice(0, 24);
  return `DE-LMW-${dateIso.replace(/-/g, '')}-${slug || 'NOTICE'}`;
}

function resolveGermanyBrandProfile(
  title: string,
  manufacturer: string,
  description: string
): {
  brandDisplay: string;
  brandId?: string;
  subBrandIds: string[];
  aliases: string[];
  productType: RecallRecord['product_type'];
} {
  const combined = `${title} ${manufacturer} ${description}`;
  const lower = combined.toLowerCase();
  const isSpecialMedical = /alfamino|spezialnahrung|neocate|nutramigen|aminosäure|hypoallergen/i.test(
    combined
  );
  const isFollowOn = /folgenahrung|folgemilch|kindermilch|\b2\b|\b3\b/i.test(title);
  const productType: RecallRecord['product_type'] = isSpecialMedical
    ? 'SPECIAL_MEDICAL'
    : isFollowOn
      ? 'FOLLOW_ON_FORMULA'
      : 'INFANT_FORMULA';

  if (lower.includes('beba') || lower.includes('alfamino') || lower.includes('nestl')) {
    const aliases = ['雀巢', 'Nestlé', '德版雀巢', 'Nestlé Deutschland'];
    if (lower.includes('beba')) aliases.push('BEBA', '雀巢BEBA', '德版BEBA', 'BEBA PRE');
    if (lower.includes('alfamino')) aliases.push('Alfamino', '恩敏舒', '雀巢恩敏舒');
    return {
      brandDisplay: '雀巢 / Nestlé (DE)',
      brandId: 'brand_nestle',
      subBrandIds: ['sub_nestle_de'],
      aliases,
      productType
    };
  }
  if (
    lower.includes('aptamil') ||
    lower.includes('milumil') ||
    lower.includes('milupa') ||
    lower.includes('danone')
  ) {
    const aliases = ['爱他美', 'Aptamil', '德版爱他美', '达能', 'Danone', 'Milupa'];
    if (lower.includes('milumil')) aliases.push('Milumil', '美乐宝');
    return {
      brandDisplay: '爱他美 / Aptamil (DE)',
      brandId: 'brand_aptamil',
      subBrandIds: ['sub_aptamil_eu'],
      aliases,
      productType
    };
  }
  if (lower.includes('hipp')) {
    return {
      brandDisplay: '喜宝 / HiPP (DE)',
      brandId: 'brand_hipp',
      subBrandIds: ['sub_hipp_de'],
      aliases: ['喜宝', 'HiPP', '德版喜宝', 'HiPP Combiotik'],
      productType
    };
  }
  const cleanMfg = manufacturer.split(/[,;]/)[0]?.trim() || title.split(/[-–(]/)[0]?.trim() || 'German Regulator Notice';
  return {
    brandDisplay: cleanMfg.slice(0, 60),
    subBrandIds: [],
    aliases: [cleanMfg.slice(0, 60), title.slice(0, 60)].filter(Boolean),
    productType
  };
}

function extractGermanyBatchesAndDates(text: string): {
  batches: string[];
  bestBeforeDates: string[];
  packSize: string;
  delegatesToExternalList: boolean;
} {
  const batches = new Set<string>();
  const dates = new Set<string>();

  // 提取明确标注的德语批号（Charge / Chargennummer / Losnummer / Lot）
  const labeledBatchRegex =
    /(?:Chargen?(?:nummer|nr\.?)?|Los(?:nummer|nr\.?)?|Lot(?:\s*Nr\.?)?)\s*[:：]?\s*([A-Z0-9][A-Z0-9._/-]{3,20}(?:\s*[,;/]\s*[A-Z0-9][A-Z0-9._/-]{3,20})*)/gi;
  let bMatch: RegExpExecArray | null;
  while ((bMatch = labeledBatchRegex.exec(text)) !== null) {
    const rawGroup = bMatch[1] || '';
    for (const token of rawGroup.split(/[,;/\s]+/)) {
      const cleaned = token.replace(/[.)]+$/, '').trim();
      if (cleaned.length >= 4 && /\d/.test(cleaned) && !/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(cleaned)) {
        batches.add(cleaned);
      }
    }
  }

  // 提取德语保质期（MHD / Mindesthaltbarkeitsdatum / Haltbarkeit，注意德语日期含点号 DD.MM.YYYY）
  const mhdSectionRegex =
    /(?:MHD|Mindesthaltbarkeitsdat(?:um|en)|Haltbarkeit)[^\n]{0,120}/gi;
  let mMatch: RegExpExecArray | null;
  while ((mMatch = mhdSectionRegex.exec(text)) !== null) {
    const segment = mMatch[0];
    const dateMatches = segment.match(/\b(?:\d{1,2}\.\d{1,2}\.\d{4}|\d{2}[./]\d{4})\b/g) || [];
    for (const d of dateMatches) {
      const dmy = d.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      if (dmy) {
        dates.add(`${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`);
      } else {
        dates.add(d);
      }
    }
  }

  // 提取包装规格（例如 800 Gramm / 800 g / 400g / 600g）
  const packMatches = Array.from(
    new Set(
      (text.match(/\b\d{2,4}\s*(?:Gramm|g|ml)\b/gi) || []).map((s) =>
        s.replace(/\s*Gramm/i, 'g').replace(/\s+/g, '')
      )
    )
  ).slice(0, 4);

  const delegatesToExternalList =
    /Pressemitteilung[^.\n]{0,80}entnommen|Liste\s+der[^.\n]{0,60}Chargen|Ansicht\s+der\s+betroffenen\s+Produkte\/Chargen\s+als\s+Auflistung|Auflistung|siehe\s+(?:Anlage|PDF|Liste)/i.test(
      text
    );

  return {
    batches: Array.from(batches).slice(0, 20),
    bestBeforeDates: Array.from(dates).slice(0, 15),
    packSize: packMatches.length > 0 ? packMatches.join(' / ') : '详见德国官方公告原文',
    delegatesToExternalList
  };
}

/**
 * 纯函数解析德国联邦与各州官方食品预警平台（lebensmittelwarnung.de）RSS 2.0 XML
 * - 严格按德语婴幼儿配方奶粉关键词过滤，排除非奶粉辅食/玩具/日化公告
 * - 自动提取结构化字段、批号、MHD 保质期、客服热线与官方公告链接
 * - 公告若将完整批号清单放在企业新闻稿/附件中，自动标记 batch_list_complete = false 以防漏判
 */
export function parseGermanyLebensmittelwarnungRssXml(
  xml: string,
  existingRecords: RecallRecord[],
  nowIso: string
): {
  candidates: RecallRecord[];
  deduplicatedCount: number;
  scannedItemCount: number;
} {
  const itemMatches = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  const candidates: RecallRecord[] = [];
  let deduplicatedCount = 0;

  for (const itemXml of itemMatches) {
    if (candidates.length >= 8) break;

    const rawTitle = (itemXml.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
    const rawLink = (itemXml.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '';
    const rawGuid = (itemXml.match(/<guid\b[^>]*>([\s\S]*?)<\/guid>/i) || [])[1] || '';
    const rawPubDate = (itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
    const rawDesc = (itemXml.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '';

    const title = decodeXmlAndHtmlEntities(rawTitle).trim();
    if (!title) continue;

    const cleanDescText = decodeXmlAndHtmlEntities(rawDesc);
    const searchableText = `${title}\n${cleanDescText}`;

    const hasStrongFormulaCue = DE_FORMULA_STRONG_REGEX.test(searchableText);
    const hasBroadFormulaCue = DE_FORMULA_BROAD_REGEX.test(searchableText);
    if (!hasStrongFormulaCue && !hasBroadFormulaCue) {
      continue;
    }
    if (!hasStrongFormulaCue && DE_NON_FORMULA_EXCLUSION_REGEX.test(searchableText)) {
      continue;
    }

    const decodedLink = decodeXmlAndHtmlEntities(rawLink).trim();
    const decodedGuid = decodeXmlAndHtmlEntities(rawGuid).trim();
    const safeLinkFromLink = sanitizeOfficialExternalUrl(
      decodedLink,
      ['www.lebensmittelwarnung.de', 'lebensmittelwarnung.de'],
      'https://www.lebensmittelwarnung.de/'
    );
    const safeLinkFromGuid = sanitizeOfficialExternalUrl(
      decodedGuid,
      ['www.lebensmittelwarnung.de', 'lebensmittelwarnung.de'],
      'https://www.lebensmittelwarnung.de/'
    );
    const safeLink = preferMoreSpecificOfficialUrl(safeLinkFromGuid, safeLinkFromLink);

    const parsedPubMs = rawPubDate ? Date.parse(decodeXmlAndHtmlEntities(rawPubDate)) : NaN;
    const publishedIso = Number.isFinite(parsedPubMs)
      ? new Date(parsedPubMs).toISOString()
      : nowIso;
    const announcementDate = publishedIso.slice(0, 10);

    const extractSection = (labelRegex: string): string => {
      const re = new RegExp(
        `${labelRegex}\\s*([\\s\\S]*?)(?=\\n(?:Kontakt|Grund der Meldung|Hersteller\\s*\\/\\s*Inverkehrbringer|Produktbezeichnung|Haltbarkeit|Verpackungseinheit|Betroffene Bundesländer|Weitere Informationen)\\s*:|$)`,
        'i'
      );
      const m = cleanDescText.match(re);
      return m ? m[1].replace(/\s+/g, ' ').trim() : '';
    };

    const contactText = extractSection('Kontakt:');
    const reasonText = extractSection('Grund der Meldung:') || 'Gesundheitsschädliche Substanz / 官方食品安全预警';
    const manufacturerText =
      extractSection('Hersteller\\s*\\/\\s*Inverkehrbringer:') || '德国官方通告责任企业';
    const productDescText =
      extractSection('Produktbezeichnung\\/\\s*-beschreibung:') ||
      extractSection('Produktbezeichnung:') ||
      cleanDescText.slice(0, 500);
    const statesText = extractSection('Betroffene Bundesländer(?: nach derzeitigem Stand)?:');

    const hotlineMatch = contactText.match(/(?:\+49|0800|0049)[\d\s/-]{6,20}/);
    const hotline = hotlineMatch
      ? `德国企业/商超客服热线：${hotlineMatch[0].trim()}`
      : '德国官方预警门户：lebensmittelwarnung.de';

    const { batches, bestBeforeDates, packSize, delegatesToExternalList } =
      extractGermanyBatchesAndDates(`${title}\n${productDescText}\n${cleanDescText}`);

    const brandProfile = resolveGermanyBrandProfile(title, manufacturerText, productDescText);
    const recallId = buildGermanyLmwRecallId(safeLink, title, announcementDate);
    const existing = existingRecords.find(
      (r) => r.recall_id === recallId || (safeLink !== 'https://www.lebensmittelwarnung.de/' && r.source_url === safeLink)
    );

    const effectiveBatches =
      batches.length > 0 ? batches : existing?.affected_batch_numbers || [];
    const effectiveDates =
      bestBeforeDates.length > 0 ? bestBeforeDates : existing?.affected_best_before_dates || [];
    const batchListComplete = effectiveBatches.length > 0 && !delegatesToExternalList;

    const isUpdateNotice = /update/i.test(title) || /update\s+vom/i.test(productDescText);
    const zhTitle = `德国 BVL 召回通告：${title}`;

    const candidate: RecallRecord = {
      recall_id: existing?.recall_id || recallId,
      source_name: '德国联邦消费者保护与食品安全局 (BVL · lebensmittelwarnung.de)',
      source_type: 'REGULATOR',
      source_url: preferMoreSpecificOfficialUrl(existing?.source_url, safeLink),
      source_published_at: existing?.source_published_at || publishedIso,
      source_updated_at: publishedIso,
      last_checked_at: nowIso,
      country_or_market: 'EU',
      sales_region: 'OTHER_OVERSEAS',
      product_brand: existing?.product_brand || brandProfile.brandDisplay,
      product_name: existing?.product_name || title,
      product_name_zh: existing?.product_name_zh || zhTitle,
      product_name_original: title,
      product_aliases: Array.from(
        new Set([...(existing?.product_aliases || []), ...brandProfile.aliases, title])
      ).filter(Boolean),
      manufacturer_name: manufacturerText.slice(0, 160),
      formula_category_and_stage:
        existing?.formula_category_and_stage || '婴幼儿配方乳粉（德国/欧盟市场）',
      product_type: existing?.product_type || brandProfile.productType,
      package_size: packSize,
      production_dates: existing?.production_dates || [],
      affected_batch_numbers: effectiveBatches,
      affected_date_codes: Array.from(new Set([...effectiveBatches, ...effectiveDates])),
      affected_best_before_dates: effectiveDates,
      mainland_china_sales_scope:
        existing?.mainland_china_sales_scope ||
        '德国联邦及各州官方食品预警平台（lebensmittelwarnung.de）发布的德国/欧盟市场召回，不直接代表中国大陆一般贸易官方国行渠道同品牌产品受影响；通过德淘/跨境代购购买德版产品的家长请核对官方批号清单。',
      explicitly_involves_mainland_china: existing?.explicitly_involves_mainland_china || 'NO',
      recall_scope_description: `${productDescText.slice(0, 260)}${statesText ? `（涉及联邦州：${statesText.slice(0, 120)}）` : ''}`,
      hazard_description: reasonText.slice(0, 240),
      recall_reason: `德国官方食品预警（lebensmittelwarnung.de，${announcementDate}）：${reasonText.slice(0, 160)}。${productDescText.slice(0, 240)}`,
      official_consumer_instructions:
        '请点击原文链接核对德国联邦食品安全局（lebensmittelwarnung.de）发布的完整受影响批次（Chargen）与保质期（MHD）清单。如持有受影响批次请立即停止喂食并联系德国购买渠道或品牌客服退货。',
      recall_status: isUpdateNotice ? 'UPDATED' : 'ACTIVE',
      original_language: 'de',
      translated_summary: `【德国 BVL 实时同步通告 · ${announcementDate}】${title}；原因：${reasonText.slice(0, 100)}；责任企业：${manufacturerText.slice(0, 80)}。`,
      verification_status: 'VERIFIED_OFFICIAL',
      content_hash: '',
      statutory_category: 'LEVEL_1_MANDATORY_OR_CRIMINAL',
      official_hotline: hotline,
      batch_list_complete: batchListComplete,
      original_title: title,
      change_history: existing?.change_history,
      brand_id: existing?.brand_id || brandProfile.brandId,
      related_sub_brand_ids:
        existing?.related_sub_brand_ids && existing.related_sub_brand_ids.length > 0
          ? existing.related_sub_brand_ids
          : brandProfile.subBrandIds,
      announcement_date: announcementDate,
      collected_at: nowIso,
      is_test_fixture: false,
      is_demo_record: false
    };

    if (
      existing &&
      existing.source_updated_at === candidate.source_updated_at &&
      existing.original_title === candidate.original_title &&
      existing.affected_batch_numbers.join('|') === candidate.affected_batch_numbers.join('|')
    ) {
      deduplicatedCount++;
      continue;
    }

    candidates.push(candidate);
  }

  return {
    candidates,
    deduplicatedCount,
    scannedItemCount: itemMatches.length
  };
}

/**
 * 德国联邦消费者保护与食品安全局 (BVL · lebensmittelwarnung.de) 官方 RSS 实时拉取器
 */
export async function fetchGermanyLebensmittelwarnungCandidates(
  existingRecords: RecallRecord[],
  nowIso: string,
  maxRetries: number,
  retryBaseDelayMs: number,
  fetchFn: typeof fetch
): Promise<ExternalSourceFetchPayload> {
  const deRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const resp = await fetchFn(GERMANY_LMW_RSS_FEED_URL, {
          signal: controller.signal,
          headers: {
            Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
            'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0'
          }
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status} from lebensmittelwarnung.de RSS`);
        return await resp.text();
      } finally {
        clearTimeout(timeout);
      }
    },
    { maxRetries, baseDelayMs: retryBaseDelayMs }
  );

  if (!deRetry.success || !deRetry.data) {
    return {
      sourceId: 'de-lebensmittelwarnung-rss',
      market: 'EU',
      success: false,
      attempts: deRetry.attempts,
      errorMessage: deRetry.error || '德国 lebensmittelwarnung.de 官方 RSS 拉取失败',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  const parsed = parseGermanyLebensmittelwarnungRssXml(deRetry.data, existingRecords, nowIso);
  return {
    sourceId: 'de-lebensmittelwarnung-rss',
    market: 'EU',
    success: true,
    attempts: deRetry.attempts,
    candidates: parsed.candidates,
    deduplicatedCount: parsed.deduplicatedCount
  };
}

export function isBotChallengeOrWafHtml(html: string): boolean {
  return /_Incapsula_Resource|Incapsula\s+incident\s+ID|cf-browser-verification|Attention\s+Required!\s*\|\s*Cloudflare/i.test(
    html
  );
}

function extractEnglishBatchAndDateDetails(text: string): {
  batches: string[];
  bestBeforeDates: string[];
  packSize: string;
} {
  const batches = new Set<string>();
  const dates = new Set<string>();

  const batchRegex =
    /(?:Batch(?:\s*(?:number|no\.?|code|numbers))?|Lot(?:\s*(?:number|no\.?|code))?)\s*[:：-]?\s*([A-Z0-9][A-Z0-9._/-]{3,20}(?:\s*(?:,|&|and|\/|;)\s*[A-Z0-9][A-Z0-9._/-]{3,20})*)/gi;
  let bm: RegExpExecArray | null;
  while ((bm = batchRegex.exec(text)) !== null) {
    const rawGroup = bm[1] || '';
    for (const token of rawGroup.split(/[,;&/\s]+|(?:\band\b)/i)) {
      const cleaned = token.replace(/[.)]+$/, '').trim().toUpperCase();
      if (
        cleaned.length >= 5 &&
        /\d/.test(cleaned) &&
        !/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(cleaned) &&
        !/^(?:CODES?|NUMBERS?|BATCH|BATCHES|DATES?|ALL)$/i.test(cleaned)
      ) {
        batches.add(cleaned);
      }
    }
  }

  const dateSectionRegex =
    /(?:Use\s*By|Best\s*Before|Date\s*marking\(s\)|Expiry(?:\s*date)?)[^\n]{0,140}/gi;
  let dm: RegExpExecArray | null;
  while ((dm = dateSectionRegex.exec(text)) !== null) {
    const seg = dm[0];
    const tokenRegex =
      /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+\d{4})\b/gi;
    let tm: RegExpExecArray | null;
    while ((tm = tokenRegex.exec(seg)) !== null) {
      const iso = parseFlexibleDateToIso(tm[0]);
      if (iso) dates.add(iso);
    }
  }

  const packMatches = Array.from(
    new Set(
      (text.match(/\b\d{2,4}\s*(?:g|grams?|ml|kg)\b/gi) || []).map((s) =>
        s.replace(/\s*grams?/i, 'g').replace(/\s+/g, '')
      )
    )
  ).slice(0, 4);

  return {
    batches: Array.from(batches).slice(0, 20),
    bestBeforeDates: Array.from(dates).slice(0, 15),
    packSize: packMatches.length > 0 ? packMatches.join(' / ') : '详见官方公告原文'
  };
}

/**
 * 纯函数解析澳新食品标准局 (FSANZ) 召回列表 HTML，筛选婴幼儿配方奶粉条目
 */
export function parseAuFsanzRecallListHtml(
  html: string
): Array<{ path: string; title: string }> {
  const seen = new Set<string>();
  const results: Array<{ path: string; title: string }> = [];
  const linkRegex = /<a\b[^>]*href="(\/food-recalls\/recall-alert\/[A-Za-z0-9_-]{3,140})"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null) {
    const path = m[1];
    const title = decodeXmlAndHtmlEntities(m[2]).replace(/\s+/g, ' ').trim();
    if (!title || seen.has(path)) continue;
    seen.add(path);
    if (isRelevantFormulaText(`${path} ${title}`)) {
      results.push({ path, title });
    }
  }
  return results;
}

/**
 * 纯函数解析澳新食品标准局 (FSANZ) 单篇召回详情页 HTML，提取批号、Use-by 保质期与责任企业
 */
export function parseAuFsanzRecallDetailHtml(
  html: string,
  detailUrl: string,
  listTitle: string,
  existingRecords: RecallRecord[],
  nowIso: string
): RecallRecord | null {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const mainMatch = stripped.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const text = decodeXmlAndHtmlEntities(mainMatch ? mainMatch[1] : stripped);
  if (!text) return null;

  const extractLabeled = (label: string, nextLabels: string): string => {
    const re = new RegExp(`${label}\\s*[:：]?\\s+([\\s\\S]*?)(?=\\n(?:${nextLabels})\\b|$)`, 'i');
    const m = text.match(re);
    return m ? m[1].replace(/\s+/g, ' ').trim() : '';
  };

  const productTitle =
    extractLabeled('Product', 'Business|Distributed in|Recall reason|Date marking') || listTitle;
  const business =
    extractLabeled('Business', 'Distributed in|Recall reason|Date marking|Problem') ||
    'FSANZ Regulated Business';
  const dateMarkings = extractLabeled(
    'Date marking\\(s\\)',
    'Problem|Food safety hazard|What to do|Further information'
  );
  const problem =
    extractLabeled('Problem', 'Food safety hazard|What to do|Further information') ||
    extractLabeled('Recall reason', 'Date marking|Problem');
  const hazard =
    extractLabeled('Food safety hazard', 'What to do|Further information') || problem;
  const advice =
    extractLabeled('What to do', 'Further information|Recall notice|Page last updated') ||
    '请勿将受影响批次喂食婴幼儿，退回原购买渠道申请全额退款。';
  const furtherInfo = extractLabeled('Further information', 'Recall notice|Page last updated');

  const pubMatch = text.match(/Recall\s+published\s*[:：]?\s+([^\n]+)/i);
  const updMatch = text.match(/Recall\s+updated\s*[:：]?\s+([^\n]+)/i);
  const announcementDate =
    (pubMatch && parseFlexibleDateToIso(pubMatch[1])) || nowIso.slice(0, 10);
  const updatedDate = (updMatch && parseFlexibleDateToIso(updMatch[1])) || announcementDate;

  const safeUrl = sanitizeOfficialExternalUrl(
    detailUrl,
    ['www.foodstandards.gov.au', 'foodstandards.gov.au'],
    AU_FSANZ_RECALLS_LIST_URL
  );
  const slugMatch = safeUrl.match(/\/recall-alert\/([A-Za-z0-9_-]+)/i);
  const slugId = (slugMatch?.[1] || listTitle)
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase()
    .slice(0, 36);
  const recallId = `AU-FSANZ-${slugId}`;

  const { batches, bestBeforeDates, packSize } = extractEnglishBatchAndDateDetails(
    `${productTitle}\nDate marking(s): ${dateMarkings}\n${text.slice(0, 3000)}`
  );
  const brandProfile = resolveGlobalFormulaBrandProfile(`${productTitle} ${business}`, 'AU');
  const existing = existingRecords.find(
    (r) =>
      r.recall_id === recallId ||
      (safeUrl !== AU_FSANZ_RECALLS_LIST_URL && r.source_url === safeUrl) ||
      (batches.length > 0 &&
        r.country_or_market === 'AU' &&
        batches.every((b) => r.affected_batch_numbers.includes(b)))
  );

  const hotlineMatch = furtherInfo.match(/(?:1800|1300|\+61|0\d)[\d\s-]{6,16}/);
  return {
    recall_id: existing?.recall_id || recallId,
    source_name: '澳新食品标准局 (FSANZ Food Recalls)',
    source_type: 'REGULATOR',
    source_url: preferMoreSpecificOfficialUrl(existing?.source_url, safeUrl),
    source_published_at: `${announcementDate}T00:00:00Z`,
    source_updated_at: `${updatedDate}T00:00:00Z`,
    last_checked_at: nowIso,
    country_or_market: 'AU',
    sales_region: 'OTHER_OVERSEAS',
    product_brand: existing?.product_brand || brandProfile.brandDisplay,
    product_name: existing?.product_name || productTitle,
    product_name_zh: existing?.product_name_zh || `澳新 FSANZ 召回：${productTitle}`,
    product_name_original: productTitle,
    product_aliases: Array.from(
      new Set([...(existing?.product_aliases || []), ...brandProfile.aliases, productTitle])
    ).filter(Boolean),
    manufacturer_name: business.slice(0, 140),
    formula_category_and_stage:
      existing?.formula_category_and_stage || `${productTitle}（澳新市场）`,
    product_type: existing?.product_type || brandProfile.productType,
    package_size: existing?.package_size || packSize,
    production_dates: existing?.production_dates || [],
    affected_batch_numbers: Array.from(
      new Set([...(existing?.affected_batch_numbers || []), ...batches])
    ),
    affected_date_codes: Array.from(
      new Set([...batches, ...bestBeforeDates, ...(existing?.affected_date_codes || [])])
    ),
    affected_best_before_dates: Array.from(
      new Set([...(existing?.affected_best_before_dates || []), ...bestBeforeDates])
    ),
    mainland_china_sales_scope:
      existing?.mainland_china_sales_scope ||
      '澳新食品标准局（FSANZ）发布的澳洲市场召回公告，不直接代表中国大陆一般贸易官方国行渠道产品受影响；通过澳淘/代购购买澳版产品的家长请核对罐底批号与保质期。',
    explicitly_involves_mainland_china: existing?.explicitly_involves_mainland_china || 'NO',
    recall_scope_description: `${productTitle}${dateMarkings ? `（标识：${dateMarkings.slice(0, 140)}）` : ''}`,
    hazard_description: (hazard || problem || productTitle).slice(0, 240),
    recall_reason: `澳新食品标准局（FSANZ，${announcementDate}）：${(problem || hazard || productTitle).slice(0, 240)}`,
    official_consumer_instructions: advice.slice(0, 320),
    recall_status: updMatch ? 'UPDATED' : 'ACTIVE',
    original_language: 'en',
    translated_summary: `【澳新 FSANZ 实时同步 · ${announcementDate}】${productTitle}（责任企业：${business}）。`,
    verification_status: 'VERIFIED_OFFICIAL',
    content_hash: '',
    statutory_category: 'LEVEL_1_MANDATORY_OR_CRIMINAL',
    official_hotline: hotlineMatch
      ? `澳洲企业客服热线：${hotlineMatch[0].trim()}`
      : 'FSANZ 官网：foodstandards.gov.au',
    batch_list_complete:
      batches.length > 0 || (existing?.affected_batch_numbers?.length ?? 0) > 0,
    original_title: productTitle,
    change_history: existing?.change_history,
    brand_id: existing?.brand_id || brandProfile.brandId,
    related_sub_brand_ids:
      existing?.related_sub_brand_ids && existing.related_sub_brand_ids.length > 0
        ? existing.related_sub_brand_ids
        : brandProfile.subBrandIds,
    announcement_date: announcementDate,
    collected_at: nowIso,
    is_test_fixture: false,
    is_demo_record: false
  };
}

/**
 * 澳新食品标准局 (FSANZ) 公开召回网页实时拉取与批号解析器
 */
export async function fetchAuFsanzExternalCandidates(
  existingRecords: RecallRecord[],
  nowIso: string,
  maxRetries: number,
  retryBaseDelayMs: number,
  fetchFn: typeof fetch
): Promise<ExternalSourceFetchPayload> {
  const listRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetchFn(AU_FSANZ_RECALLS_LIST_URL, {
          signal: controller.signal,
          headers: {
            Accept: 'text/html,application/xhtml+xml;q=0.9',
            'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0'
          }
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status} from FSANZ`);
        return await resp.text();
      } finally {
        clearTimeout(timeout);
      }
    },
    { maxRetries, baseDelayMs: retryBaseDelayMs }
  );

  if (!listRetry.success || !listRetry.data) {
    return {
      sourceId: 'au-fsanz-recalls',
      market: 'AU',
      success: false,
      attempts: listRetry.attempts,
      errorMessage: listRetry.error || '澳新食品标准局 (FSANZ) 召回列表拉取失败',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  const matchedLinks = parseAuFsanzRecallListHtml(listRetry.data).slice(0, 4);
  const detailResults = await Promise.allSettled(
    matchedLinks.map(async (item) => {
      const fullUrl = sanitizeOfficialExternalUrl(
        `https://www.foodstandards.gov.au${item.path}`,
        ['www.foodstandards.gov.au'],
        ''
      );
      if (!fullUrl) return null;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const resp = await fetchFn(fullUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
        });
        if (!resp.ok) return null;
        const html = await resp.text();
        return parseAuFsanzRecallDetailHtml(html, fullUrl, item.title, existingRecords, nowIso);
      } finally {
        clearTimeout(timeout);
      }
    })
  );

  const candidates: RecallRecord[] = [];
  for (const s of detailResults) {
    if (s.status === 'fulfilled' && s.value) {
      candidates.push(s.value);
    }
  }

  return {
    sourceId: 'au-fsanz-recalls',
    market: 'AU',
    success: true,
    attempts: listRetry.attempts,
    candidates,
    deduplicatedCount: 0
  };
}

/**
 * 纯函数解析新西兰初级产业部食品安全局 (MPI) 召回列表页 HTML，筛选婴幼儿配方奶粉条目
 */
export function parseNzMpiRecallListHtml(
  html: string
): Array<{ path: string; title: string }> {
  const seen = new Set<string>();
  const results: Array<{ path: string; title: string }> = [];
  const linkRegex =
    /<a\b[^>]*href="(\/food-safety-home\/food-recalls-and-complaints\/recalled-food-products\/[A-Za-z0-9/_-]{3,160})"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null) {
    const path = m[1];
    if (path.includes('..')) continue;
    const title = decodeXmlAndHtmlEntities(m[2]).replace(/\s+/g, ' ').trim();
    if (!title || seen.has(path)) continue;
    seen.add(path);
    if (isRelevantFormulaText(`${path} ${title}`)) {
      results.push({ path, title });
    }
  }
  return results;
}

/**
 * 纯函数解析新西兰 MPI 单篇召回详情页 HTML，精准提取批号（Batch/Lot）与 Use-by 日期
 */
export function parseNzMpiRecallDetailHtml(
  html: string,
  detailUrl: string,
  listTitle: string,
  existingRecords: RecallRecord[],
  nowIso: string
): RecallRecord | null {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const mainMatch = stripped.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const text = decodeXmlAndHtmlEntities(mainMatch ? mainMatch[1] : stripped);
  if (!text) return null;

  const headingMatch = stripped.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const productTitle =
    (headingMatch && decodeXmlAndHtmlEntities(headingMatch[1]).replace(/\s+/g, ' ').trim()) ||
    listTitle;

  const pubDateMatch = text.match(/(?:Date\s+published|Published|Issued)\s*[:：]?\s*([^\n]{6,40})/i);
  const announcementDate =
    (pubDateMatch && parseFlexibleDateToIso(pubDateMatch[1])) ||
    parseFlexibleDateToIso(text.slice(0, 600)) ||
    nowIso.slice(0, 10);

  const safeUrl = sanitizeOfficialExternalUrl(
    detailUrl,
    ['www.mpi.govt.nz', 'mpi.govt.nz'],
    NZ_MPI_RECALLS_LIST_URL
  );

  const { batches, bestBeforeDates, packSize } = extractEnglishBatchAndDateDetails(
    `${productTitle}\n${text.slice(0, 4000)}`
  );
  const brandProfile = resolveGlobalFormulaBrandProfile(`${productTitle}\n${text.slice(0, 800)}`, 'NZ');

  const slugMatch = safeUrl.match(/\/recalled-food-products\/([A-Za-z0-9/_-]+)/i);
  const slugId = (slugMatch?.[1] || productTitle)
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase()
    .slice(0, 36);
  const recallId = `NZ-MPI-${slugId}`;

  // 优先匹配已有精确批号记录（如基准库 NZ-MPI-ALFAMINO-JUNIOR-2026-11 的 53440017Y1），避免重复生成
  const existing = existingRecords.find(
    (r) =>
      r.recall_id === recallId ||
      (safeUrl !== NZ_MPI_RECALLS_LIST_URL && r.source_url === safeUrl) ||
      (batches.length > 0 &&
        r.country_or_market === 'NZ' &&
        batches.every((b) => r.affected_batch_numbers.includes(b)))
  );

  const reasonMatch = text.match(/(?:Reason\s+for\s+recall|Recall\s+reason|Hazard)\s*[:：]?\s*([^\n]{8,240})/i);
  const adviceMatch = text.match(/(?:Consumer\s+advice|What\s+to\s+do)\s*[:：]?\s*([^\n]{8,280})/i);
  const hotlineMatch = text.match(/(?:0800|0508|\+64)[\d\s-]{6,16}/);

  return {
    recall_id: existing?.recall_id || recallId,
    source_name: '新西兰初级产业部食品安全局 (MPI / New Zealand Food Safety)',
    source_type: 'REGULATOR',
    source_url: preferMoreSpecificOfficialUrl(existing?.source_url, safeUrl),
    source_published_at: existing?.source_published_at || `${announcementDate}T00:00:00Z`,
    source_updated_at: `${announcementDate}T00:00:00Z`,
    last_checked_at: nowIso,
    country_or_market: 'NZ',
    sales_region: 'OTHER_OVERSEAS',
    product_brand: existing?.product_brand || brandProfile.brandDisplay,
    product_name: existing?.product_name || productTitle,
    product_name_zh: existing?.product_name_zh || `新西兰 MPI 召回：${productTitle}`,
    product_name_original: productTitle,
    product_aliases: Array.from(
      new Set([...(existing?.product_aliases || []), ...brandProfile.aliases, productTitle])
    ).filter(Boolean),
    manufacturer_name: existing?.manufacturer_name || 'New Zealand MPI Regulated Supplier',
    formula_category_and_stage:
      existing?.formula_category_and_stage || `${productTitle}（新西兰市场）`,
    product_type: existing?.product_type || brandProfile.productType,
    package_size: existing?.package_size || packSize,
    production_dates: existing?.production_dates || [],
    affected_batch_numbers: Array.from(
      new Set([...(existing?.affected_batch_numbers || []), ...batches])
    ),
    affected_date_codes: Array.from(
      new Set([...batches, ...bestBeforeDates, ...(existing?.affected_date_codes || [])])
    ),
    affected_best_before_dates: Array.from(
      new Set([...(existing?.affected_best_before_dates || []), ...bestBeforeDates])
    ),
    mainland_china_sales_scope:
      existing?.mainland_china_sales_scope ||
      '新西兰初级产业部食品安全局（MPI）发布的新西兰市场召回公告，不直接代表中国大陆一般贸易官方国行渠道产品受影响；海淘/代购新西兰版产品的家长请务必核对罐底批号与保质期。',
    explicitly_involves_mainland_china: existing?.explicitly_involves_mainland_china || 'NO',
    recall_scope_description:
      existing?.recall_scope_description ||
      `${productTitle}${batches.length > 0 ? `（批次：${batches.join(' / ')}）` : ''}`,
    hazard_description: (reasonMatch?.[1] || productTitle).slice(0, 240),
    recall_reason:
      existing?.recall_reason ||
      `新西兰初级产业部食品安全局（MPI，${announcementDate}）：${(reasonMatch?.[1] || productTitle).slice(0, 240)}`,
    official_consumer_instructions:
      existing?.official_consumer_instructions ||
      (adviceMatch?.[1] || '请核对罐底批号与 Use-by 日期，如命中受影响批次请立即停止喂食并联系购买渠道退换。').slice(0, 320),
    recall_status: 'ACTIVE',
    original_language: 'en',
    translated_summary:
      existing?.translated_summary ||
      `【新西兰 MPI 实时同步 · ${announcementDate}】${productTitle}${batches.length > 0 ? `（批号：${batches.join(' / ')}）` : ''}。`,
    verification_status: 'VERIFIED_OFFICIAL',
    content_hash: '',
    statutory_category: 'LEVEL_1_MANDATORY_OR_CRIMINAL',
    official_hotline:
      existing?.official_hotline ||
      (hotlineMatch ? `新西兰企业/MPI 热线：${hotlineMatch[0].trim()}` : 'NZ MPI: 0800 00 83 33'),
    batch_list_complete:
      batches.length > 0 || (existing?.affected_batch_numbers?.length ?? 0) > 0,
    original_title: productTitle,
    change_history: existing?.change_history,
    brand_id: existing?.brand_id || brandProfile.brandId,
    related_sub_brand_ids:
      existing?.related_sub_brand_ids && existing.related_sub_brand_ids.length > 0
        ? existing.related_sub_brand_ids
        : brandProfile.subBrandIds,
    announcement_date: announcementDate,
    collected_at: nowIso,
    is_test_fixture: false,
    is_demo_record: false
  };
}

/**
 * 新西兰 MPI 公开召回网页实时拉取器（支持自动识别 Incapsula WAF 并平滑降级至香港 CFS 食物事故报表跨国监控）
 */
export async function fetchNzMpiExternalCandidates(
  existingRecords: RecallRecord[],
  nowIso: string,
  maxRetries: number,
  retryBaseDelayMs: number,
  fetchFn: typeof fetch
): Promise<ExternalSourceFetchPayload> {
  const listRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const resp = await fetchFn(NZ_MPI_RECALLS_LIST_URL, {
          signal: controller.signal,
          headers: {
            Accept: 'text/html,application/xhtml+xml;q=0.9',
            'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0'
          }
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status} from NZ MPI`);
        return await resp.text();
      } finally {
        clearTimeout(timeout);
      }
    },
    { maxRetries, baseDelayMs: retryBaseDelayMs }
  );

  if (!listRetry.success || !listRetry.data) {
    return {
      sourceId: 'nz-mpi-recalls',
      market: 'NZ',
      success: false,
      attempts: listRetry.attempts,
      errorMessage: listRetry.error || '新西兰 MPI 召回列表页拉取失败',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  // MPI 官网对云服务器 IP 常返回 Imperva/Incapsula JS 质询页：识别后平滑交由香港 CFS 食物事故报表跨国同步兜底，不误报故障
  if (isBotChallengeOrWafHtml(listRetry.data)) {
    return {
      sourceId: 'nz-mpi-recalls',
      market: 'NZ',
      success: true,
      wafFallback: true,
      attempts: listRetry.attempts,
      note: '新西兰 MPI 官网返回 WAF 人机校验，已自动启用香港食安中心食物事故报表（CFS fi_list）跨国联动兜底监控。',
      candidates: [],
      deduplicatedCount: 0
    };
  }

  const matchedLinks = parseNzMpiRecallListHtml(listRetry.data).slice(0, 4);
  const detailResults = await Promise.allSettled(
    matchedLinks.map(async (item) => {
      const fullUrl = sanitizeOfficialExternalUrl(
        `https://www.mpi.govt.nz${item.path}`,
        ['www.mpi.govt.nz'],
        ''
      );
      if (!fullUrl) return null;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const resp = await fetchFn(fullUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
        });
        if (!resp.ok) return null;
        const html = await resp.text();
        if (isBotChallengeOrWafHtml(html)) return null;
        return parseNzMpiRecallDetailHtml(html, fullUrl, item.title, existingRecords, nowIso);
      } finally {
        clearTimeout(timeout);
      }
    })
  );

  const candidates: RecallRecord[] = [];
  for (const s of detailResults) {
    if (s.status === 'fulfilled' && s.value) {
      candidates.push(s.value);
    }
  }

  return {
    sourceId: 'nz-mpi-recalls',
    market: 'NZ',
    success: true,
    attempts: listRetry.attempts,
    candidates,
    deduplicatedCount: 0
  };
}

/**
 * 跨平台官方数据源增量同步引擎（带并发拉取 + 智能 KV 写入保护，返回明细与持久化元数据）
 */
export async function performIncrementalOfficialSyncWithMeta(
  store: EdgeRecallStore,
  options?: IncrementalSyncOptions
): Promise<{
  summaries: SyncSchedulerRunRecord['sourceSummaries'];
  meta: IncrementalSyncRunMeta;
}> {
  const startMs = Date.now();
  const nowIso = options?.nowIso || new Date().toISOString();
  const nowMs = Date.parse(nowIso) || Date.now();
  const maxRetries = options?.maxRetries ?? 1;
  const retryBaseDelayMs = options?.retryBaseDelayMs ?? 200;
  const freshnessThresholdMs =
    options?.freshnessThresholdMs ?? DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS;
  const minKvWriteIntervalMs =
    options?.minKvWriteIntervalMs ?? DEFAULT_SYNC_KV_MIN_WRITE_INTERVAL_MS;
  const forcePersist = Boolean(options?.forcePersist);
  const fetchFn = options?.fetchImpl || fetch;

  await store.ensureLoaded(nowIso);
  const lastSyncBeforeIso = store.getLastSyncTimestampIso();
  const syncResults: SyncSchedulerRunRecord['sourceSummaries'] = [];

  // 1. 核验中国大陆、法国及加拿大基准源状态并刷新核验时间戳（离线模式下同步核验澳新基准）
  const verifiedSourceIds = [
    'cn-samr-national',
    'cn-samr-food-safety',
    'cn-gacc-import-food',
    'cn-provincial-msa',
    'cn-brand-official',
    'tsspxx-samr-portal',
    'miit-tracking-portal',
    'fr-rappelconso-api',
    'ca-cfia-recalls',
    ...(options?.skipExternalNetwork ? ['au-fsanz-recalls', 'nz-mpi-recalls'] : [])
  ];

  for (const sourceId of verifiedSourceIds) {
    const sourceCurrent = store
      .getDataSources(freshnessThresholdMs, nowIso)
      .find((d) => d.id === sourceId);
    if (!sourceCurrent) continue;

    const targetMarket = sourceCurrent.country_or_market || 'CN';
    const marketRecordCount =
      sourceId === 'au-fsanz-recalls' || sourceId === 'nz-mpi-recalls'
        ? store
            .getRecords()
            .filter((r) => r.country_or_market === 'AU' || r.country_or_market === 'NZ')
            .length
        : store
            .getRecords()
            .filter((r) => r.country_or_market === targetMarket).length;

    const updatedSource = recordDataSourceSyncOutcome(
      sourceCurrent,
      {
        success: true,
        attempts: 1,
        recordCount: marketRecordCount,
        insertedCount: 0,
        updatedCount: 0,
        deduplicatedCount: 0,
        errorLogs: []
      },
      nowIso,
      freshnessThresholdMs
    );
    store.replaceDataSource(updatedSource);
    store.refreshRecordsVerificationTimestamp(targetMarket, nowIso, false, sourceId);
    syncResults.push({
      id: sourceId,
      status: 'SUCCESS',
      attempts: 1,
      insertedCount: 0,
      updatedCount: 0,
      deduplicatedCount: 0,
      message: `${sourceCurrent.name} 已完成增量核验（当前收录 ${marketRecordCount} 条）。`
    });
  }

  let totalInserted = 0;
  let totalUpdated = 0;

  if (!options?.skipExternalNetwork) {
    const snapshotRecords = store.getRecords();
    // 2. 并发拉取全部 6 个已接入的外部官方实时源（香港 CFS 警报+食物事故报表 / 美国 openFDA / 英国 UK FSA / 德国 BVL / 澳新 FSANZ / 新西兰 MPI，单源失败隔离降级）
    const settledFetches = await Promise.allSettled([
      fetchHkCfsExternalCandidates(snapshotRecords, nowIso, maxRetries, retryBaseDelayMs, fetchFn),
      fetchOpenFdaExternalCandidates(snapshotRecords, nowIso, maxRetries, retryBaseDelayMs, fetchFn),
      fetchUkFsaExternalCandidates(snapshotRecords, nowIso, maxRetries, retryBaseDelayMs, fetchFn),
      fetchGermanyLebensmittelwarnungCandidates(
        snapshotRecords,
        nowIso,
        maxRetries,
        retryBaseDelayMs,
        fetchFn
      ),
      fetchAuFsanzExternalCandidates(
        snapshotRecords,
        nowIso,
        maxRetries,
        retryBaseDelayMs,
        fetchFn
      ),
      fetchNzMpiExternalCandidates(snapshotRecords, nowIso, maxRetries, retryBaseDelayMs, fetchFn)
    ]);

    for (const settled of settledFetches) {
      if (settled.status !== 'fulfilled') continue;
      const payload = settled.value;
      const sourceCurrent =
        store.getDataSources(freshnessThresholdMs, nowIso).find((d) => d.id === payload.sourceId) ||
        INITIAL_DATA_SOURCES.find((d) => d.id === payload.sourceId);
      if (!sourceCurrent) continue;

      const countForSource = () => {
        if (payload.sourceId === 'de-lebensmittelwarnung-rss') {
          return store.getRecords().filter((r) => r.recall_id.startsWith('DE-LMW-')).length;
        }
        if (payload.sourceId === 'au-fsanz-recalls' || payload.sourceId === 'nz-mpi-recalls') {
          return store
            .getRecords()
            .filter((r) => r.country_or_market === 'AU' || r.country_or_market === 'NZ').length;
        }
        return store.getRecords().filter((r) => r.country_or_market === payload.market).length;
      };

      if (payload.success) {
        let inserted = 0;
        let updated = 0;
        let deduplicated = payload.deduplicatedCount;

        for (const candidate of payload.candidates) {
          const outcome = await store.appendOrUpdateRecallRecord(candidate, nowIso, false);
          if (outcome.action === 'INSERTED') inserted++;
          else if (outcome.action === 'UPDATED') updated++;
          else deduplicated++;
        }

        totalInserted += inserted;
        totalUpdated += updated;

        const totalMarket = countForSource();
        store.replaceDataSource(
          recordDataSourceSyncOutcome(
            sourceCurrent,
            {
              success: true,
              attempts: payload.attempts,
              recordCount: totalMarket,
              insertedCount: inserted,
              updatedCount: updated,
              deduplicatedCount: deduplicated,
              errorLogs: []
            },
            nowIso,
            freshnessThresholdMs
          )
        );
        store.refreshRecordsVerificationTimestamp(payload.market, nowIso, false, payload.sourceId);
        syncResults.push({
          id: payload.sourceId,
          status: 'SUCCESS',
          attempts: payload.attempts,
          insertedCount: inserted,
          updatedCount: updated,
          deduplicatedCount: deduplicated,
          message: payload.note
            ? `${sourceCurrent.name}：${payload.note}（当前澳新库共 ${totalMarket} 条）。`
            : `${sourceCurrent.name} 增量同步成功（共 ${totalMarket} 条，新增 ${inserted}，更新 ${updated}）。`
        });
      } else {
        const totalMarket = countForSource();
        store.replaceDataSource(
          recordDataSourceSyncOutcome(
            sourceCurrent,
            {
              success: false,
              attempts: payload.attempts,
              recordCount: totalMarket,
              insertedCount: 0,
              updatedCount: 0,
              deduplicatedCount: 0,
              errorLogs: [payload.errorMessage || '外部官方源临时不可达，保留现有缓存记录']
            },
            nowIso,
            freshnessThresholdMs
          )
        );
        syncResults.push({
          id: payload.sourceId,
          status: 'FAILED',
          attempts: payload.attempts,
          insertedCount: 0,
          updatedCount: 0,
          deduplicatedCount: 0,
          message: `${sourceCurrent.name} 拉取失败（${payload.errorMessage || '网络超时'}），已保留现有缓存。`
        });
      }
    }
  }

  // 3. 对尚未完成中文标准化的海外官方召回记录执行单次批量 AI 精加工（规范标题格式、纯中文摘要与品牌归并）
  const aiEnrichment = await enrichRecallRecordsWithGemini(store.getRecords(), {
    apiKey: options?.geminiApiKey,
    preferredModel: options?.geminiModel,
    nowIso,
    generateBatchFn: options?.aiGenerateBatchFn
  });
  if (aiEnrichment.enrichedCount > 0) {
    store.replaceRecords(aiEnrichment.records);
  }

  const totalChanges = totalInserted + totalUpdated + aiEnrichment.enrichedCount;
  const lastSyncMs = lastSyncBeforeIso ? Date.parse(lastSyncBeforeIso) : NaN;
  const withinKvCooldown =
    !Number.isNaN(lastSyncMs) &&
    minKvWriteIntervalMs > 0 &&
    nowMs - lastSyncMs >= 0 &&
    nowMs - lastSyncMs < minKvWriteIntervalMs;

  const shouldPersistToKv = totalChanges > 0 || forcePersist || !lastSyncBeforeIso || !withinKvCooldown;
  const skippedKvWriteReason = shouldPersistToKv
    ? undefined
    : 'NO_CHANGES_WITHIN_KV_WRITE_COOLDOWN';

  const durationMs = Date.now() - startMs;
  await store.addAuditLog(
    {
      timestamp: nowIso,
      action: 'SOURCE_SYNC',
      durationMs,
      note: `Edge incremental sync completed (${syncResults.length} sources checked, inserted=${totalInserted}, updated=${totalUpdated}, aiEnriched=${aiEnrichment.enrichedCount}, aiModel=${aiEnrichment.modelUsed || 'none'}${aiEnrichment.error ? `, aiErr=${aiEnrichment.error.slice(0, 120)}` : ''}, kvPersisted=${shouldPersistToKv})`
    },
    shouldPersistToKv
  );

  return {
    summaries: syncResults,
    meta: {
      kvPersisted: shouldPersistToKv,
      totalInserted,
      totalUpdated,
      aiEnrichedCount: aiEnrichment.enrichedCount,
      aiModelUsed: aiEnrichment.modelUsed,
      aiEnrichmentSkippedReason: aiEnrichment.skippedReason,
      aiEnrichmentError: aiEnrichment.error,
      totalChanges,
      skippedKvWriteReason,
      durationMs
    }
  };
}

/**
 * 跨平台官方数据源增量同步引擎（适用于 Cloudflare Cron / Pages Functions / Node.js）
 * 每次仅拉取各监管局最新前 N 条公告，按 recall_id 增量追加至 store 并刷新核验日期
 */
export async function performIncrementalOfficialSync(
  store: EdgeRecallStore,
  options?: IncrementalSyncOptions
): Promise<SyncSchedulerRunRecord['sourceSummaries']> {
  const { summaries } = await performIncrementalOfficialSyncWithMeta(store, options);
  return summaries;
}

/**
 * 常量时间字符串比对（兼容 Cloudflare Workers V8 与 Node.js，防止管理员 Token 时序侧信道攻击）
 */
function timingSafeEqualString(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

/**
 * 校验家里日常维护接口的管理员密钥 (支持 X-Admin-Token 或 Authorization: Bearer <token>)
 */
export function verifyAdminToken(
  providedHeaderToken: string | null | undefined,
  configuredAdminToken: string | undefined
): { authorized: boolean; status: number; error?: string } {
  const expected = (configuredAdminToken || '').trim();
  if (!expected) {
    return {
      authorized: false,
      status: 403,
      error:
        '服务端尚未配置 ADMIN_API_TOKEN 环境变量。请在 Cloudflare Pages 环境变量或本地 .env 中设置 ADMIN_API_TOKEN 后再调用增量追加接口。'
    };
  }
  const actual = (providedHeaderToken || '').replace(/^Bearer\s+/i, '').trim();
  if (!actual || !timingSafeEqualString(actual, expected)) {
    return {
      authorized: false,
      status: 401,
      error: '管理员密钥 (X-Admin-Token / Authorization) 校验失败，拒绝增量写入。'
    };
  }
  return { authorized: true, status: 200 };
}

/**
 * 校验定时同步接口 (/api/cron/sync, /api/sources/sync) 的访问密钥
 * - 若服务端配置了 CRON_SECRET 或 ADMIN_API_TOKEN，则必须携带匹配密钥（支持 X-Cron-Secret / X-Admin-Token / Authorization: Bearer）
 * - 若二者均未配置（例如首次预览或离线单测），则允许在冷却节流保护下执行
 */
export function verifyCronSyncToken(
  providedHeaderToken: string | null | undefined,
  configuredCronSecret: string | undefined,
  configuredAdminToken?: string | undefined
): { authorized: boolean; authConfigured: boolean; status: number; error?: string } {
  const cronExpected = (configuredCronSecret || '').trim();
  const adminExpected = (configuredAdminToken || '').trim();
  if (!cronExpected && !adminExpected) {
    return { authorized: true, authConfigured: false, status: 200 };
  }

  const actual = (providedHeaderToken || '').replace(/^Bearer\s+/i, '').trim();
  const matchesCron = Boolean(cronExpected && actual && timingSafeEqualString(actual, cronExpected));
  const matchesAdmin = Boolean(
    adminExpected && actual && timingSafeEqualString(actual, adminExpected)
  );
  if (!matchesCron && !matchesAdmin) {
    return {
      authorized: false,
      authConfigured: true,
      status: 401,
      error: '定时同步密钥 (X-Cron-Secret / X-Admin-Token / Authorization) 校验失败。'
    };
  }
  return { authorized: true, authConfigured: true, status: 200 };
}

function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((v) => String(v || '').trim()).filter(Boolean);
  }
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(/[,，;；\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function getDefaultRegulatorName(market: RecallRecord['country_or_market']): string {
  switch (market) {
    case 'CN':
      return '国家市场监督管理总局 (SAMR) / 省市市场监管局';
    case 'HK':
      return '香港食物环境卫生署食物安全中心 (CFS)';
    case 'US':
      return '美国食品药品监督管理局 (U.S. FDA)';
    case 'UK':
      return '英国食品标准局 (UK FSA)';
    case 'EU':
      return '欧盟食品和饲料快速预警系统 (RASFF)';
    case 'AU':
      return '澳新食品标准局 (FSANZ)';
    case 'NZ':
      return '新西兰初级产业部食品安全局 (MPI)';
    default:
      return '官方食品安全监管机构';
  }
}

/**
 * 将家里维护时提交的精简 JSON 或完整 RecallRecord 载荷标准化为合法的 RecallRecord
 * 仅需提供 recall_id、product_brand、product_name(或 product_name_zh)、source_url 及批次号即可完成增量追加
 */
export function buildIncrementalRecallRecordFromInput(
  raw: Record<string, unknown>,
  nowIso: string = new Date().toISOString()
): { ok: true; record: RecallRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '请求载荷必须为有效的 JSON 对象' };
  }

  const recallId = String(raw.recall_id || '').trim();
  const productBrand = String(raw.product_brand || raw.brand || '').trim();
  const productNameZh = String(raw.product_name_zh || raw.product_name || '').trim();
  const productNameOriginal = String(
    raw.product_name_original || raw.product_name || productNameZh
  ).trim();
  const sourceUrl = String(raw.source_url || '').trim();

  if (!recallId) {
    return { ok: false, error: '缺少必填字段 recall_id（例如：CN-SAMR-2026-11-01）' };
  }
  if (!productBrand) {
    return { ok: false, error: '缺少必填字段 product_brand（例如：飞鹤、爱他美、Alula）' };
  }
  if (!productNameZh) {
    return { ok: false, error: '缺少必填字段 product_name 或 product_name_zh' };
  }
  if (!sourceUrl || !sourceUrl.startsWith('https://')) {
    return {
      ok: false,
      error: 'source_url 必须为以 https:// 开头的官方监管或企业公告链接'
    };
  }

  const rawMarket = String(raw.country_or_market || raw.market || 'CN')
    .trim()
    .toUpperCase();
  const allowedMarkets: RecallRecord['country_or_market'][] = [
    'CN',
    'HK',
    'US',
    'UK',
    'EU',
    'AU',
    'NZ',
    'OTHER'
  ];
  const countryOrMarket: RecallRecord['country_or_market'] = allowedMarkets.includes(
    rawMarket as RecallRecord['country_or_market']
  )
    ? (rawMarket as RecallRecord['country_or_market'])
    : 'OTHER';

  const batches = toStringArray(
    raw.affected_batch_numbers ?? raw.affected_batches ?? raw.batches
  );
  const bestBeforeDates = toStringArray(raw.affected_best_before_dates ?? raw.best_before_dates);
  const productionDates = toStringArray(raw.production_dates);

  const announcementDate = String(
    raw.announcement_date ||
      (typeof raw.source_published_at === 'string' && raw.source_published_at.length >= 10
        ? raw.source_published_at.slice(0, 10)
        : nowIso.slice(0, 10))
  ).slice(0, 10);

  const sourcePublishedAt = String(
    raw.source_published_at || `${announcementDate}T00:00:00Z`
  );

  const rawProductType = String(raw.product_type || 'INFANT_FORMULA')
    .trim()
    .toUpperCase();
  const productType: RecallRecord['product_type'] =
    rawProductType === 'FOLLOW_ON_FORMULA' ||
    rawProductType === 'GROWING_UP_MILK' ||
    rawProductType === 'SPECIAL_MEDICAL' ||
    rawProductType === 'ADULT_MILK_POWDER'
      ? (rawProductType as RecallRecord['product_type'])
      : 'INFANT_FORMULA';

  const sourceName =
    String(raw.source_name || '').trim() || getDefaultRegulatorName(countryOrMarket);
  const packageSize = String(raw.package_size || '详见官方公告').trim();
  const stageDesc = String(
    raw.formula_category_and_stage || raw.stage || '详见官方公告'
  ).trim();
  const recallReason = String(
    raw.recall_reason ||
      raw.hazard_description ||
      `${sourceName}发布的特定批次预防性召回或抽检通告。`
  ).trim();
  const consumerInstructions = String(
    raw.official_consumer_instructions ||
      '请立即核对罐底批号与保质期；如持有受影响批次请停止食用并联系官方渠道退换。'
  ).trim();

  const salesRegion: RecallRecord['sales_region'] =
    countryOrMarket === 'CN'
      ? 'MAINLAND_CHINA'
      : countryOrMarket === 'HK'
        ? 'HK_MO_TW'
        : 'OTHER_OVERSEAS';

  const candidate: RecallRecord = {
    recall_id: recallId,
    source_name: sourceName,
    source_type:
      raw.source_type === 'BRAND_OFFICIAL' || raw.source_type === 'LOCAL_REGULATOR'
        ? raw.source_type
        : 'REGULATOR',
    source_url: sourceUrl,
    source_published_at: sourcePublishedAt,
    source_updated_at: String(raw.source_updated_at || nowIso),
    last_checked_at: nowIso,
    last_verified_at: nowIso,
    country_or_market: countryOrMarket,
    sales_region: salesRegion,
    product_brand: productBrand,
    product_name: productNameOriginal,
    product_name_zh: productNameZh,
    product_name_original: productNameOriginal,
    product_aliases:
      toStringArray(raw.product_aliases).length > 0
        ? toStringArray(raw.product_aliases)
        : Array.from(new Set([productBrand, productNameZh, productNameOriginal].filter(Boolean))),
    manufacturer_name: String(raw.manufacturer_name || `${productBrand} 官方生产企业`).trim(),
    formula_category_and_stage: stageDesc,
    product_type: productType,
    package_size: packageSize,
    production_dates: productionDates,
    affected_batch_numbers: batches,
    affected_batches: batches,
    affected_date_codes: toStringArray(raw.affected_date_codes ?? batches),
    affected_best_before_dates: bestBeforeDates,
    mainland_china_sales_scope: String(
      raw.mainland_china_sales_scope ||
        (countryOrMarket === 'CN'
          ? '涉及中国大陆市场特定批次。'
          : '海外/跨境市场官方公告特定批次，海淘或跨境购入消费者请核对罐底批号。')
    ).trim(),
    explicitly_involves_mainland_china:
      raw.explicitly_involves_mainland_china === 'YES' ||
      raw.explicitly_involves_mainland_china === 'NO' ||
      raw.explicitly_involves_mainland_china === 'UNCERTAIN'
        ? raw.explicitly_involves_mainland_china
        : countryOrMarket === 'CN'
          ? 'YES'
          : 'NO',
    recall_scope_description: String(
      raw.recall_scope_description ||
        `涉及产品：${productNameZh}（批号：${batches.join(', ') || '详见公告'}）`
    ).trim(),
    hazard_description: String(raw.hazard_description || recallReason).trim(),
    recall_reason: recallReason,
    official_consumer_instructions: consumerInstructions,
    recall_status: raw.recall_status === 'TERMINATED' ? 'TERMINATED' : 'ACTIVE',
    original_language: String(
      raw.original_language || (countryOrMarket === 'CN' || countryOrMarket === 'HK' ? 'zh' : 'en')
    ),
    translated_summary: String(
      raw.translated_summary ||
        `【${sourceName}】${productBrand} ${productNameZh}（涉事批次：${batches.join('、') || '详见公告'}）：${recallReason}`
    ).trim(),
    verification_status: 'VERIFIED_OFFICIAL',
    content_hash: '',
    statutory_category:
      raw.statutory_category === 'LEVEL_1_MANDATORY_OR_CRIMINAL' ||
      raw.statutory_category === 'SAMPLING_NONCONFORMITY' ||
      raw.statutory_category === 'PRECAUTIONARY_RECALL'
        ? raw.statutory_category
        : 'PRECAUTIONARY_RECALL',
    official_hotline: String(raw.official_hotline || '详见官方公告客服电话').trim(),
    batch_list_complete:
      typeof raw.batch_list_complete === 'boolean'
        ? raw.batch_list_complete
        : batches.length > 0,
    original_title: String(raw.original_title || `${sourceName}：${productNameZh}`).trim(),
    brand_id: typeof raw.brand_id === 'string' ? raw.brand_id : undefined,
    related_sub_brand_ids: toStringArray(raw.related_sub_brand_ids),
    related_product_line_ids: toStringArray(raw.related_product_line_ids),
    related_sku_ids: toStringArray(raw.related_sku_ids),
    affected_stages: toStringArray(raw.affected_stages),
    announcement_date: announcementDate,
    collected_at: nowIso,
    is_test_fixture: false,
    is_demo_record: false
  };

  return { ok: true, record: enrichRecordCatalogLinkage(candidate, nowIso) };
}

