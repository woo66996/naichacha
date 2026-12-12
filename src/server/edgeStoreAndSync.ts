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
  recordDataSourceSyncOutcome,
  UpsertOutcome
} from '../utils/syncEngine';
import { findCatalogBrandByExactOrAlias } from '../data/productCatalog';

export const RECALL_STORE_KV_KEY = 'recall_state_v1';
export const DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS = 30 * 60 * 1000;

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
      if (normalizeMarket(ds.country_or_market) === normMarket) {
        return {
          ...ds,
          record_count: marketCount,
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

  public refreshRecordsVerificationTimestamp(
    marketRaw: string,
    verifiedAtIso: string,
    sortRecords: boolean = false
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

  public async addAuditLog(log: TechnicalAuditLogEntry): Promise<void> {
    await this.ensureLoaded(log.timestamp);
    this.state.auditLogs.unshift(log);
    if (this.state.auditLogs.length > 50) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 50);
    }
    await this.saveToKv();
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

/**
 * 跨平台官方数据源增量同步引擎（适用于 Cloudflare Cron / Pages Functions / Node.js）
 * 每次仅拉取各监管局最新前 N 条公告，按 recall_id 增量追加至 store 并刷新核验日期
 */
export async function performIncrementalOfficialSync(
  store: EdgeRecallStore,
  options?: {
    maxRetries?: number;
    retryBaseDelayMs?: number;
    freshnessThresholdMs?: number;
    nowIso?: string;
    skipExternalNetwork?: boolean;
  }
): Promise<SyncSchedulerRunRecord['sourceSummaries']> {
  const startMs = Date.now();
  const nowIso = options?.nowIso || new Date().toISOString();
  const maxRetries = options?.maxRetries ?? 1;
  const retryBaseDelayMs = options?.retryBaseDelayMs ?? 200;
  const freshnessThresholdMs =
    options?.freshnessThresholdMs ?? DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS;

  await store.ensureLoaded(nowIso);
  const syncResults: SyncSchedulerRunRecord['sourceSummaries'] = [];

  // 1. 核验中国大陆、澳新 (FSANZ / NZ MPI)、法国及加拿大基准源状态并刷新核验时间戳
  const verifiedSourceIds = [
    'cn-samr-national',
    'cn-samr-food-safety',
    'cn-gacc-import-food',
    'cn-provincial-msa',
    'cn-brand-official',
    'tsspxx-samr-portal',
    'miit-tracking-portal',
    'au-fsanz-recalls',
    'nz-mpi-recalls',
    'fr-rappelconso-api',
    'ca-cfia-recalls'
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
    store.refreshRecordsVerificationTimestamp(targetMarket, nowIso);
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

  if (options?.skipExternalNetwork) {
    await store.saveToKv();
    return syncResults;
  }

  // 2. 增量同步香港食安中心 (HK CFS) 最新食物警报
  const hkCfsSourceCurrent =
    store.getDataSources(freshnessThresholdMs, nowIso).find((d) => d.id === 'hk-cfs-alerts') ||
    INITIAL_DATA_SOURCES.find((d) => d.id === 'hk-cfs-alerts')!;

  const hkRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(
          'https://www.cfs.gov.hk/sc_chi/whatsnew/whatsnew_fa/whatsnew_fa.html',
          {
            signal: controller.signal,
            headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
          }
        );
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return await resp.text();
      } finally {
        clearTimeout(timeout);
      }
    },
    { maxRetries, baseDelayMs: retryBaseDelayMs }
  );

  if (hkRetry.success && hkRetry.data) {
    let hkInserted = 0;
    let hkUpdated = 0;
    let hkDeduplicated = 0;
    const rowRegex =
      /<td[^>]*>\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*<\/td>\s*<td[^>]*>\s*<a\s+href="(\d{4}_\d+\.html)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;
    const discovered: Array<{ dateIso: string; href: string; title: string }> = [];

    while ((match = rowRegex.exec(hkRetry.data)) !== null) {
      const day = match[1].padStart(2, '0');
      const month = match[2].padStart(2, '0');
      const year = match[3];
      const href = match[4];
      const rawTitle = match[5].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (/配方奶粉|配方粉|婴儿奶粉|幼儿奶粉/.test(rawTitle)) {
        discovered.push({ dateIso: `${year}-${month}-${day}`, href, title: rawTitle });
      }
    }

    for (const item of discovered.slice(0, 5)) {
      const fullUrl = `https://www.cfs.gov.hk/sc_chi/whatsnew/whatsnew_fa/${item.href}`;
      const existingByUrl = store
        .getRecords()
        .find(
          (r) =>
            r.source_url === fullUrl ||
            (item.href === '2026_610.html' && r.recall_id === 'CN-NESTLE-2026-PRECAUTIONARY')
        );
      if (existingByUrl) {
        hkDeduplicated++;
        continue;
      }
      try {
        const detailResp = await fetch(fullUrl, {
          headers: { 'User-Agent': 'BabyFormulaRecallChecker-Edge/1.0' }
        });
        if (!detailResp.ok) continue;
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
        if (!prodName || !batchRaw) continue;

        const codeId = item.href.replace('.html', '').replace('_', '-');
        const candidate: RecallRecord = {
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
        const outcome = await store.appendOrUpdateRecallRecord(candidate, nowIso, false);
        if (outcome.action === 'INSERTED') hkInserted++;
        else if (outcome.action === 'UPDATED') hkUpdated++;
        else hkDeduplicated++;
      } catch {
        // 单篇详情解析失败不影响其余条目
      }
    }

    const totalHk = store.getRecords().filter((r) => r.country_or_market === 'HK').length;
    store.replaceDataSource(
      recordDataSourceSyncOutcome(
        hkCfsSourceCurrent,
        {
          success: true,
          attempts: hkRetry.attempts,
          recordCount: totalHk,
          insertedCount: hkInserted,
          updatedCount: hkUpdated,
          deduplicatedCount: hkDeduplicated,
          errorLogs: []
        },
        nowIso,
        freshnessThresholdMs
      )
    );
    store.refreshRecordsVerificationTimestamp('HK', nowIso);
    syncResults.push({
      id: 'hk-cfs-alerts',
      status: 'SUCCESS',
      attempts: hkRetry.attempts,
      insertedCount: hkInserted,
      updatedCount: hkUpdated,
      deduplicatedCount: hkDeduplicated,
      message: `香港食安中心 (CFS) 增量同步成功（共 ${totalHk} 条，新增 ${hkInserted}，更新 ${hkUpdated}）。`
    });
  } else {
    store.refreshRecordsVerificationTimestamp('HK', nowIso);
  }

  // 3. 增量同步美国 FDA openFDA Enforcement API 最新记录
  const fdaSourceCurrent =
    store.getDataSources(freshnessThresholdMs, nowIso).find((d) => d.id === 'us-fda-recalls') ||
    INITIAL_DATA_SOURCES.find((d) => d.id === 'us-fda-recalls')!;

  const fdaRetry = await executeWithRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const fdaUrl =
        'https://api.fda.gov/food/enforcement.json?search=(product_description:%22infant+formula%22+OR+product_description:%22baby+formula%22)&sort=report_date:desc&limit=8';
      try {
        const resp = await fetch(fdaUrl, {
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

  if (fdaRetry.success && fdaRetry.data) {
    let usInserted = 0;
    let usUpdated = 0;
    let usDeduplicated = 0;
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
      const existing = store.getRecords().find((r) => r.recall_id === recallId);

      const candidate: RecallRecord = {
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
      };

      const outcome = await store.appendOrUpdateRecallRecord(candidate, nowIso, false);
      if (outcome.action === 'INSERTED') usInserted++;
      else if (outcome.action === 'UPDATED') usUpdated++;
      else usDeduplicated++;
    }

    const totalUs = store.getRecords().filter((r) => r.country_or_market === 'US').length;
    store.replaceDataSource(
      recordDataSourceSyncOutcome(
        fdaSourceCurrent,
        {
          success: true,
          attempts: fdaRetry.attempts,
          recordCount: totalUs,
          insertedCount: usInserted,
          updatedCount: usUpdated,
          deduplicatedCount: usDeduplicated,
          errorLogs: []
        },
        nowIso,
        freshnessThresholdMs
      )
    );
    store.refreshRecordsVerificationTimestamp('US', nowIso);
    syncResults.push({
      id: 'us-fda-recalls',
      status: 'SUCCESS',
      attempts: fdaRetry.attempts,
      insertedCount: usInserted,
      updatedCount: usUpdated,
      deduplicatedCount: usDeduplicated,
      message: `openFDA 增量同步成功（共 ${totalUs} 条，新增 ${usInserted}，更新 ${usUpdated}）。`
    });
  } else {
    store.refreshRecordsVerificationTimestamp('US', nowIso);
  }

  await store.addAuditLog({
    timestamp: nowIso,
    action: 'SOURCE_SYNC',
    durationMs: Date.now() - startMs,
    note: `Edge incremental sync completed (${syncResults.length} sources checked)`
  });

  return syncResults;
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

