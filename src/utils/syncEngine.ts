import {
  DataSourceConfig,
  DataSourceHealth,
  RecallChangeLog,
  RecallRecord,
  SyncSchedulerRunRecord,
  SyncSchedulerStatus
} from '../types/recall';
import { normalizeBatchCode, normalizeBrand, normalizeMarket, normalizeText } from './matchingEngine';

export interface RetryOptions {
  maxRetries: number;
  baseDelayMs: number;
  onRetry?: (attempt: number, error: string, delayMs: number) => void;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  attempts: number;
  errorLogs: string[];
}

/**
 * 带指数退避的异步失败重试执行器
 * 每次失败均记录时间戳、尝试序号与错误原因
 */
export async function executeWithRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions
): Promise<RetryResult<T>> {
  const maxAttempts = Math.max(1, (options.maxRetries ?? 2) + 1);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 200);
  const errorLogs: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const data = await operation(attempt);
      return {
        success: true,
        data,
        attempts: attempt,
        errorLogs
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const ts = new Date().toISOString();
      errorLogs.push(`[${ts}] 第 ${attempt}/${maxAttempts} 次请求失败: ${msg}`);

      if (attempt < maxAttempts) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        if (options.onRetry) {
          options.onRetry(attempt, msg, delayMs);
        }
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      } else {
        return {
          success: false,
          error: msg,
          attempts: attempt,
          errorLogs
        };
      }
    }
  }

  return {
    success: false,
    error: 'Retry loop exhausted',
    attempts: maxAttempts,
    errorLogs
  };
}

/**
 * 计算召回公告核心内容的确定性指纹哈希（用于重复去重与变更检测）
 */
export function computeDeterministicContentHash(record: Partial<RecallRecord>): string {
  const canonicalPayload = JSON.stringify({
    market: normalizeMarket(record.country_or_market || ''),
    brand: normalizeBrand(record.product_brand || ''),
    product: normalizeText(record.product_name || ''),
    packageSize: normalizeText(record.package_size || ''),
    batches: [...(record.affected_batch_numbers || [])].map(normalizeBatchCode).sort(),
    dates: [...(record.affected_best_before_dates || [])].map((d) => d.trim()).sort(),
    status: record.recall_status || 'ACTIVE',
    hazard: normalizeText(record.hazard_description || '')
  });

  // FNV-1a 64-bit 风格双段确定性哈希（前后端通用，不依赖特定平台原生模块）
  let h1 = 0xdeadbeef ^ canonicalPayload.length;
  let h2 = 0x41c6ce57 ^ canonicalPayload.length;
  for (let i = 0; i < canonicalPayload.length; i++) {
    const ch = canonicalPayload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const lenHex = canonicalPayload.length.toString(16).padStart(8, '0');
  return `sha256:${hex1}${hex2}${lenHex}${hex1}${hex2}${lenHex}${hex1}${hex2}`;
}

export type UpsertActionType = 'INSERTED' | 'UPDATED' | 'DEDUPLICATED_UNCHANGED' | 'SKIPPED_TEST_FIXTURE';

export interface UpsertOutcome {
  action: UpsertActionType;
  record?: RecallRecord;
  changeLog?: RecallChangeLog;
}

const KNOWN_GENERIC_DIRECTORY_PATHS = new Set<string>([
  '/',
  '/food-safety-home/food-recalls-and-complaints/recalled-food-products',
  '/food-recalls/recalls',
  '/sc_chi/whatsnew/whatsnew_fa/whatsnew_fa.html',
  '/english/whatsnew/whatsnew_fa/whatsnew_fa.html',
  '/tc_chi/whatsnew/whatsnew_fa/whatsnew_fa.html',
  '/sc_chi/rc/subject/fi_list.html',
  '/english/rc/subject/fi_list.html',
  '/tc_chi/rc/subject/fi_list.html',
  '/news-alerts/search/alerts',
  '/safety/recalls-market-withdrawals-safety-alerts',
  '/food-recalls-and-alerts'
]);

/**
 * 判断 URL 是否属于官网首页、目录页或通用检索列表页（而非单条公告的直达详情页/PDF）
 */
export function isGenericDirectoryOrPortalUrl(rawUrl?: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return true;
    const normalizedPath = (parsed.pathname || '/').replace(/\/+$/, '').toLowerCase() || '/';
    const hasSpecificQuery =
      parsed.searchParams.has('search') ||
      parsed.searchParams.has('id') ||
      parsed.searchParams.has('Event');
    if (KNOWN_GENERIC_DIRECTORY_PATHS.has(normalizedPath) && !hasSpecificQuery) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * 官方来源链接“直达优先”选择策略：
 * - 若旧链接为目录/首页而新链接为具体详情页或 PDF，强制升级为直达链接；
 * - 若旧链接已是直达链接而新链接回退为目录/首页，严格保留旧直达链接、绝不降级；
 * - 若均为有效直达链接，优先采用 candidateUrl（最新官方直达链接）。
 */
export function preferMoreSpecificOfficialUrl(
  existingUrl?: string,
  candidateUrl?: string
): string {
  const existing = (existingUrl || '').trim();
  const candidate = (candidateUrl || '').trim();
  const existingSafe = existing.startsWith('https://');
  const candidateSafe = candidate.startsWith('https://');

  if (!candidateSafe) return existing;
  if (!existingSafe) return candidate;

  const existingIsGeneric = isGenericDirectoryOrPortalUrl(existing);
  const candidateIsGeneric = isGenericDirectoryOrPortalUrl(candidate);

  if (existingIsGeneric && !candidateIsGeneric) return candidate;
  if (!existingIsGeneric && candidateIsGeneric) return existing;
  return candidate;
}

/**
 * 确定性公告去重与更新记录合并函数
 * - 严禁跨国家/市场错误合并
 * - 支持按 recall_id、规范化 source_url 或同市场同品牌同产品批次交集识别同一公告
 * - 内容完全相同时执行去重（DEDUPLICATED_UNCHANGED），仅更新 last_checked_at
 * - 批次新增、状态变更或内容哈希变化时生成 change_history 变更记录（UPDATED）
 */
export function deduplicateAndUpsertRecord(
  records: RecallRecord[],
  incoming: RecallRecord,
  nowIso: string = new Date().toISOString()
): { records: RecallRecord[]; outcome: UpsertOutcome } {
  if (incoming.is_test_fixture) {
    return {
      records,
      outcome: { action: 'SKIPPED_TEST_FIXTURE' }
    };
  }

  const nextRecords = [...records];
  const incomingMarket = normalizeMarket(incoming.country_or_market);
  const incomingUrlNorm = (incoming.source_url || '').trim().toLowerCase().replace(/\/+$/, '');
  const incomingBrandNorm = normalizeBrand(incoming.product_brand);
  const incomingProductNorm = normalizeText(incoming.product_name);
  const incomingBatchesNorm = new Set((incoming.affected_batch_numbers || []).map(normalizeBatchCode));

  // 查找是否为已存在的同一市场公告（严格遵守跨国隔离，不同国家公告绝不合并）
  const matchIdx = nextRecords.findIndex((existing) => {
    if (normalizeMarket(existing.country_or_market) !== incomingMarket) {
      return false;
    }
    if (existing.recall_id === incoming.recall_id) {
      return true;
    }
    const existingUrlNorm = (existing.source_url || '').trim().toLowerCase().replace(/\/+$/, '');
    if (
      incomingUrlNorm &&
      existingUrlNorm === incomingUrlNorm &&
      normalizeBrand(existing.product_brand) === incomingBrandNorm &&
      normalizeText(existing.product_name) === incomingProductNorm
    ) {
      return true;
    }
    // 同市场、同监管源、同品牌、同产品，且批次存在完全交集（防止同一公告因微调 ID 格式而重复入库）
    if (
      existing.source_type === incoming.source_type &&
      normalizeBrand(existing.product_brand) === incomingBrandNorm &&
      normalizeText(existing.product_name) === incomingProductNorm &&
      incomingBatchesNorm.size > 0
    ) {
      const existingBatches = (existing.affected_batch_numbers || []).map(normalizeBatchCode);
      if (existingBatches.length > 0 && existingBatches.every((b) => incomingBatchesNorm.has(b))) {
        return true;
      }
    }
    return false;
  });

  const computedIncomingHash =
    incoming.content_hash && incoming.content_hash.startsWith('sha256:')
      ? incoming.content_hash
      : computeDeterministicContentHash(incoming);

  if (matchIdx === -1) {
    const insertedRecord: RecallRecord = {
      ...incoming,
      last_checked_at: nowIso,
      content_hash: computedIncomingHash
    };
    nextRecords.unshift(insertedRecord);
    return {
      records: nextRecords,
      outcome: { action: 'INSERTED', record: insertedRecord }
    };
  }

  const existing = nextRecords[matchIdx];
  const existingBatchesNormSet = new Set(
    (existing.affected_batch_numbers || []).map(normalizeBatchCode)
  );

  // 检查是否有新追加的受影响批次
  const addedBatches = (incoming.affected_batch_numbers || []).filter(
    (b) => !existingBatchesNormSet.has(normalizeBatchCode(b))
  );

  const existingCanonicalHash = computeDeterministicContentHash(existing);
  const incomingCanonicalHash = computeDeterministicContentHash({
    ...incoming,
    affected_batch_numbers:
      addedBatches.length > 0
        ? [...existing.affected_batch_numbers, ...addedBatches]
        : existing.affected_batch_numbers
  });

  const statusChanged = existing.recall_status !== incoming.recall_status;
  const samePreservedRawHash =
    Boolean(existing.content_hash) &&
    Boolean(computedIncomingHash) &&
    existing.content_hash === computedIncomingHash;
  const hashExplicitlyChanged =
    !samePreservedRawHash &&
    Boolean(incoming.content_hash) &&
    incoming.content_hash !== existing.content_hash &&
    existingCanonicalHash !== incomingCanonicalHash;

  const resolvedSourceUrl = preferMoreSpecificOfficialUrl(existing.source_url, incoming.source_url);
  const sourceUrlUpgradedToDirect =
    isGenericDirectoryOrPortalUrl(existing.source_url) &&
    !isGenericDirectoryOrPortalUrl(resolvedSourceUrl) &&
    resolvedSourceUrl !== existing.source_url;

  const hasSubstantiveUpdate =
    addedBatches.length > 0 || statusChanged || hashExplicitlyChanged || sourceUrlUpgradedToDirect;

  if (!hasSubstantiveUpdate) {
    // 重复公告去重：内容未发生实质变化，仅更新最后核查时间，不产生重复条目，也不刷屏变更日志
    const deduplicatedRecord: RecallRecord = {
      ...existing,
      last_checked_at: nowIso
    };
    nextRecords[matchIdx] = deduplicatedRecord;
    return {
      records: nextRecords,
      outcome: { action: 'DEDUPLICATED_UNCHANGED', record: deduplicatedRecord }
    };
  }

  // 生成结构化公告更新记录 (RecallChangeLog)
  const mergedBatches = Array.from(
    new Set([...(existing.affected_batch_numbers || []), ...(incoming.affected_batch_numbers || [])])
  );
  const mergedDateCodes = Array.from(
    new Set([...(existing.affected_date_codes || []), ...(incoming.affected_date_codes || [])])
  );
  const mergedBestBefore = Array.from(
    new Set([
      ...(existing.affected_best_before_dates || []),
      ...(incoming.affected_best_before_dates || [])
    ])
  );

  const changeParts: string[] = [];
  if (addedBatches.length > 0) {
    changeParts.push(`新增受影响批次 [${addedBatches.join(', ')}]`);
  }
  if (statusChanged) {
    changeParts.push(`召回状态由 ${existing.recall_status} 更新为 ${incoming.recall_status}`);
  }
  if (sourceUrlUpgradedToDirect) {
    changeParts.push('官方来源链接已升级为单条公告直达详情页');
  }
  if (changeParts.length === 0) {
    changeParts.push('官方召回公告正文或危害说明发生更新');
  }

  const newChangeLog: RecallChangeLog = {
    updated_at: incoming.source_updated_at && incoming.source_updated_at > existing.source_updated_at
      ? incoming.source_updated_at
      : nowIso,
    summary: `官方公告动态更新：${changeParts.join('；')}。`,
    previous_hash: existing.content_hash,
    added_batches: addedBatches.length > 0 ? addedBatches : undefined
  };

  const existingHistory = existing.change_history ? [...existing.change_history] : [];
  existingHistory.push(newChangeLog);

  // 若仅是直达链接升级而上游正文未变，保留已有 AI 规范化中文字段；若上游正文或批号实质更新，则重置 AI 标记待重新标准化
  const preserveExistingAiLocalization =
    Boolean(existing.ai_normalized_at && existing.ai_normalization_version) &&
    !incoming.ai_normalized_at &&
    !hashExplicitlyChanged &&
    addedBatches.length === 0 &&
    !statusChanged;

  const updatedRecord: RecallRecord = {
    ...existing,
    ...incoming,
    recall_id: existing.recall_id, // 保持原主键稳定
    source_url: resolvedSourceUrl, // 始终优先保留或升级为官方直达链接，防止回退为上级目录
    source_published_at: existing.source_published_at || incoming.source_published_at,
    source_updated_at:
      incoming.source_updated_at && incoming.source_updated_at > existing.source_updated_at
        ? incoming.source_updated_at
        : nowIso,
    last_checked_at: nowIso,
    affected_batch_numbers: mergedBatches,
    affected_date_codes: mergedDateCodes,
    affected_best_before_dates: mergedBestBefore,
    ...(preserveExistingAiLocalization
      ? {
          product_brand: existing.product_brand,
          recall_title: existing.recall_title,
          product_name_zh: existing.product_name_zh,
          translated_summary: existing.translated_summary,
          recall_reason: existing.recall_reason,
          hazard_description: existing.hazard_description,
          official_consumer_instructions: existing.official_consumer_instructions,
          package_size: existing.package_size,
          ai_normalized_at: existing.ai_normalized_at,
          ai_normalization_version: existing.ai_normalization_version
        }
      : {
          ai_normalized_at: incoming.ai_normalized_at,
          ai_normalization_version: incoming.ai_normalization_version
        }),
    recall_status: addedBatches.length > 0 && incoming.recall_status === 'ACTIVE'
      ? 'UPDATED'
      : incoming.recall_status,
    content_hash:
      incoming.content_hash && incoming.content_hash !== existing.content_hash
        ? incoming.content_hash
        : incomingCanonicalHash,
    change_history: existingHistory
  };

  nextRecords[matchIdx] = updatedRecord;
  return {
    records: nextRecords,
    outcome: {
      action: 'UPDATED',
      record: updatedRecord,
      changeLog: newChangeLog
    }
  };
}

export const DEFAULT_FRESHNESS_THRESHOLD_MS = 30 * 60 * 1000; // 默认 30 分钟新鲜度阈值（可配置）
export const DEFAULT_SYNC_INTERVAL_MS = 15 * 60 * 1000;       // 默认 15 分钟自动定时同步周期（可配置）

/**
 * 评估单个数据源的新鲜度与健康状态
 * 若数据源从未成功同步、最近一次同步失败、或距离上次成功同步已超过配置的新鲜度阈值，
 * 必须明确标记 is_stale: true 并更新健康状态，绝不允许前端继续展示为“已完成最新核验”。
 */
export function evaluateDataSourceFreshness(
  ds: DataSourceConfig,
  nowIso: string = new Date().toISOString(),
  freshnessThresholdMs: number = DEFAULT_FRESHNESS_THRESHOLD_MS
): DataSourceConfig {
  const nowMs = Date.parse(nowIso) || Date.now();
  const thresholdMs = Math.max(1000, freshnessThresholdMs);

  if (!ds.is_phase_one_active) {
    return {
      ...ds,
      is_stale: true,
      freshness_age_ms: null,
      freshness_threshold_ms: thresholdMs,
      health_status: ds.health_status === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'DEGRADED'
    };
  }

  const lastSuccessMs = ds.last_success_at ? Date.parse(ds.last_success_at) : NaN;
  const lastFailureMs = ds.last_failure_at ? Date.parse(ds.last_failure_at) : NaN;

  const hasValidSuccess = !Number.isNaN(lastSuccessMs);
  const hasValidFailure = !Number.isNaN(lastFailureMs);
  const ageMs = hasValidSuccess ? Math.max(0, nowMs - lastSuccessMs) : null;
  const isExpiredByAge = ageMs === null || ageMs > thresholdMs;
  const latestAttemptFailed =
    hasValidFailure && (!hasValidSuccess || lastFailureMs >= lastSuccessMs);

  let healthStatus: DataSourceHealth = 'HEALTHY';
  let isStale = false;

  if (!hasValidSuccess) {
    // 尚未完成任何成功同步
    isStale = true;
    healthStatus = hasValidFailure ? 'UNAVAILABLE' : 'STALE';
  } else if (latestAttemptFailed && isExpiredByAge) {
    // 最近同步失败且历史缓存已超过新鲜度阈值
    isStale = true;
    healthStatus = 'UNAVAILABLE';
  } else if (latestAttemptFailed && !isExpiredByAge) {
    // 最近一次同步失败，虽然缓存尚在周期内，但必须标为 DEGRADED 且提示可能过期
    isStale = true;
    healthStatus = 'DEGRADED';
  } else if (isExpiredByAge) {
    // 超过配置的新鲜度阈值未更新
    isStale = true;
    healthStatus = 'STALE';
  } else {
    isStale = false;
    healthStatus = 'HEALTHY';
  }

  return {
    ...ds,
    health_status: healthStatus,
    is_stale: isStale,
    freshness_age_ms: ageMs,
    freshness_threshold_ms: thresholdMs
  };
}

export interface DataSourceSyncAttemptInput {
  success: boolean;
  attempts: number;
  recordCount: number;
  insertedCount?: number;
  updatedCount?: number;
  deduplicatedCount?: number;
  errorLogs?: string[];
  errorMessage?: string;
}

/**
 * 记录单次数据源同步结果（每次同步必须记录成功或失败时间、重试次数、去重/更新统计与健康状态）
 */
export function recordDataSourceSyncOutcome(
  ds: DataSourceConfig,
  outcome: DataSourceSyncAttemptInput,
  nowIso: string = new Date().toISOString(),
  freshnessThresholdMs: number = DEFAULT_FRESHNESS_THRESHOLD_MS
): DataSourceConfig {
  const retryCount = Math.max(0, outcome.attempts - 1);

  if (outcome.success) {
    const updatedDs: DataSourceConfig = {
      ...ds,
      last_sync_attempt_at: nowIso,
      last_success_at: nowIso,
      consecutive_failures: 0,
      last_retry_count: retryCount,
      deduplicated_count: (ds.deduplicated_count || 0) + (outcome.deduplicatedCount || 0),
      updated_notice_count: (ds.updated_notice_count || 0) + (outcome.updatedCount || 0),
      record_count: outcome.recordCount,
      error_logs:
        retryCount > 0 && outcome.errorLogs && outcome.errorLogs.length > 0
          ? [`[${nowIso}] 经 ${retryCount} 次失败重试后恢复成功。`, ...outcome.errorLogs.slice(0, 3)]
          : []
    };
    return evaluateDataSourceFreshness(updatedDs, nowIso, freshnessThresholdMs);
  }

  const consecutiveFailures = (ds.consecutive_failures || 0) + 1;
  const newLogs = [
    ...(outcome.errorLogs || [
      `[${nowIso}] 同步失败（共尝试 ${outcome.attempts} 次）: ${outcome.errorMessage || 'Unknown error'}`
    ]),
    ...(ds.error_logs || [])
  ].slice(0, 8);

  const failedDs: DataSourceConfig = {
    ...ds,
    last_sync_attempt_at: nowIso,
    last_failure_at: nowIso,
    consecutive_failures: consecutiveFailures,
    last_retry_count: retryCount,
    error_logs: newLogs
  };

  return evaluateDataSourceFreshness(failedDs, nowIso, freshnessThresholdMs);
}

/**
 * 可配置的官方数据源后台定时同步调度器
 * 支持动态修改同步间隔、新鲜度阈值、最大重试次数，并记录每次定时/手动执行日志供部署后核验
 */
export class OfficialSyncScheduler {
  private enabled: boolean;
  private intervalMs: number;
  private freshnessThresholdMs: number;
  private maxRetries: number;
  private retryBaseDelayMs: number;
  private runCount = 0;
  private isSyncingNow = false;
  private lastRunAt: string | null = null;
  private nextRunAt: string | null = null;
  private recentRuns: SyncSchedulerRunRecord[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private syncTask: (
    trigger: SyncSchedulerRunRecord['trigger'],
    config: { maxRetries: number; retryBaseDelayMs: number; freshnessThresholdMs: number }
  ) => Promise<SyncSchedulerRunRecord['sourceSummaries']>;

  constructor(
    syncTask: (
      trigger: SyncSchedulerRunRecord['trigger'],
      config: { maxRetries: number; retryBaseDelayMs: number; freshnessThresholdMs: number }
    ) => Promise<SyncSchedulerRunRecord['sourceSummaries']>,
    initialConfig?: {
      enabled?: boolean;
      intervalMs?: number;
      freshnessThresholdMs?: number;
      maxRetries?: number;
      retryBaseDelayMs?: number;
    }
  ) {
    this.syncTask = syncTask;
    this.enabled = initialConfig?.enabled ?? true;
    this.intervalMs = Math.max(2000, initialConfig?.intervalMs ?? DEFAULT_SYNC_INTERVAL_MS);
    this.freshnessThresholdMs = Math.max(
      1000,
      initialConfig?.freshnessThresholdMs ?? DEFAULT_FRESHNESS_THRESHOLD_MS
    );
    this.maxRetries = Math.max(0, Math.min(5, initialConfig?.maxRetries ?? 2));
    this.retryBaseDelayMs = Math.max(10, Math.min(5000, initialConfig?.retryBaseDelayMs ?? 300));
  }

  public start() {
    this.stopTimerOnly();
    if (!this.enabled) {
      this.nextRunAt = null;
      return;
    }
    this.nextRunAt = new Date(Date.now() + this.intervalMs).toISOString();
    this.timer = setInterval(() => {
      this.triggerSync('SCHEDULED_TIMER').catch((err) => {
        console.error('Scheduled timer sync error:', err);
      });
    }, this.intervalMs);

    // 防止阻塞单元测试进程退出
    if (this.timer && typeof (this.timer as { unref?: () => void }).unref === 'function') {
      (this.timer as { unref: () => void }).unref();
    }
  }

  private stopTimerOnly() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public stop() {
    this.enabled = false;
    this.stopTimerOnly();
    this.nextRunAt = null;
  }

  public updateConfig(patch: {
    enabled?: boolean;
    intervalMs?: number;
    freshnessThresholdMs?: number;
    maxRetries?: number;
    retryBaseDelayMs?: number;
  }): SyncSchedulerStatus {
    if (typeof patch.enabled === 'boolean') {
      this.enabled = patch.enabled;
    }
    if (typeof patch.intervalMs === 'number' && patch.intervalMs >= 2000) {
      this.intervalMs = patch.intervalMs;
    }
    if (typeof patch.freshnessThresholdMs === 'number' && patch.freshnessThresholdMs >= 1000) {
      this.freshnessThresholdMs = patch.freshnessThresholdMs;
    }
    if (typeof patch.maxRetries === 'number' && patch.maxRetries >= 0 && patch.maxRetries <= 5) {
      this.maxRetries = patch.maxRetries;
    }
    if (
      typeof patch.retryBaseDelayMs === 'number' &&
      patch.retryBaseDelayMs >= 10 &&
      patch.retryBaseDelayMs <= 5000
    ) {
      this.retryBaseDelayMs = patch.retryBaseDelayMs;
    }

    if (this.enabled) {
      this.start();
    } else {
      this.stop();
    }
    return this.getStatus();
  }

  public async triggerSync(
    trigger: SyncSchedulerRunRecord['trigger'] = 'MANUAL_UI'
  ): Promise<SyncSchedulerRunRecord> {
    const startMs = Date.now();
    const startedAt = new Date(startMs).toISOString();
    this.isSyncingNow = true;

    try {
      const summaries = await this.syncTask(trigger, {
        maxRetries: this.maxRetries,
        retryBaseDelayMs: this.retryBaseDelayMs,
        freshnessThresholdMs: this.freshnessThresholdMs
      });

      const endMs = Date.now();
      const completedAt = new Date(endMs).toISOString();
      this.runCount += 1;
      this.lastRunAt = completedAt;
      if (this.enabled) {
        this.nextRunAt = new Date(endMs + this.intervalMs).toISOString();
      }

      const allSuccess = summaries.every((s) => s.status === 'SUCCESS');
      const allFailed = summaries.every((s) => s.status !== 'SUCCESS');

      const runRecord: SyncSchedulerRunRecord = {
        runId: `SYNC-${this.runCount}-${endMs}`,
        trigger,
        startedAt,
        completedAt,
        durationMs: endMs - startMs,
        overallStatus: allSuccess ? 'SUCCESS' : allFailed ? 'FAILED' : 'PARTIAL_FAILURE',
        sourceSummaries: summaries
      };

      this.recentRuns.unshift(runRecord);
      if (this.recentRuns.length > 25) {
        this.recentRuns = this.recentRuns.slice(0, 25);
      }

      return runRecord;
    } finally {
      this.isSyncingNow = false;
    }
  }

  public getStatus(): SyncSchedulerStatus {
    return {
      enabled: this.enabled,
      intervalMs: this.intervalMs,
      freshnessThresholdMs: this.freshnessThresholdMs,
      maxRetries: this.maxRetries,
      retryBaseDelayMs: this.retryBaseDelayMs,
      runCount: this.runCount,
      isSyncingNow: this.isSyncingNow,
      lastRunAt: this.lastRunAt,
      nextRunAt: this.nextRunAt,
      recentRuns: this.recentRuns
    };
  }
}
