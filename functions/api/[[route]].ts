import { GoogleGenAI, Type } from '@google/genai';
import {
  AUTOMATED_TEST_CASES,
  MAINLAND_CHINA_DEMO_TEST_CASES,
  TEST_ONLY_CONFLICT_FIXTURE
} from '../../src/data/officialRecalls';
import {
  PRODUCT_CATALOG_ENTRIES,
  buildCatalogBrandTree,
  filterLatestRecallRecords,
  findCatalogBrandByExactOrAlias,
  getCascadingCatalogOptions,
  searchCatalogBrands
} from '../../src/data/productCatalog';
import { lookupBarcode } from '../../src/data/barcodeLookup';
import { getBatchGuideForBrand, BRAND_BATCH_GUIDES } from '../../src/data/batchGuides';
import { evaluateRecallCheck } from '../../src/utils/matchingEngine';
import { runLocalConcurrentBarcodeStressTest } from '../../src/utils/barcodeStressBenchmark';
import {
  CloudflareKvNamespaceLike,
  DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS,
  DEFAULT_SYNC_COOLDOWN_MS,
  DEFAULT_SYNC_KV_MIN_WRITE_INTERVAL_MS,
  EdgeRecallStore,
  InMemoryKvNamespace,
  buildIncrementalRecallRecordFromInput,
  performIncrementalOfficialSyncWithMeta,
  verifyAdminToken,
  verifyCronSyncToken
} from '../../src/server/edgeStoreAndSync';
import { generateGeminiContentWithFallback } from '../../src/server/aiRecallEnricher';
import {
  OcrExtractionResult,
  RecallRecord,
  VerificationQueryInput
} from '../../src/types/recall';

export interface CloudflareEdgeEnv {
  RECALL_STORE_KV?: CloudflareKvNamespaceLike;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  ADMIN_API_TOKEN?: string;
  CRON_SECRET?: string;
  FRESHNESS_THRESHOLD_MS?: string;
  SYNC_COOLDOWN_MS?: string;
  SYNC_KV_MIN_WRITE_INTERVAL_MS?: string;
}

export interface CloudflarePagesEventContext {
  request: Request;
  env: CloudflareEdgeEnv;
  params?: Record<string, string | string[]>;
  waitUntil?: (promise: Promise<unknown>) => void;
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

const PUBLIC_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  ...SECURITY_HEADERS
};

// 当未在 Cloudflare 绑定 KV 时，使用跨请求内存兜底，确保首次部署零配置即可正常访问与查询
const fallbackMemoryKv = new InMemoryKvNamespace();

function jsonResponse(
  data: unknown,
  status: number = 200,
  options?: { omitWildcardCors?: boolean }
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(options?.omitWildcardCors ? SECURITY_HEADERS : PUBLIC_CORS_HEADERS)
    }
  });
}

function getEdgeStore(env?: CloudflareEdgeEnv): EdgeRecallStore {
  const kv = env?.RECALL_STORE_KV || fallbackMemoryKv;
  return new EdgeRecallStore(kv);
}

/**
 * 统一的 Cloudflare Pages Functions / Workers 边缘 API 路由处理器
 * 同时支持 Web H5 与后续微信/支付宝小程序跨域调用
 */
export async function handleEdgeApiRequest(
  request: Request,
  env: CloudflareEdgeEnv = {}
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const isPrivilegedRoute =
    pathname.startsWith('/api/admin/') ||
    pathname === '/api/cron/sync' ||
    pathname === '/api/sources/sync';

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: isPrivilegedRoute ? SECURITY_HEADERS : PUBLIC_CORS_HEADERS
    });
  }
  const freshnessThresholdMs =
    Number(env.FRESHNESS_THRESHOLD_MS) || DEFAULT_EDGE_FRESHNESS_THRESHOLD_MS;
  const nowIso = new Date().toISOString();
  const store = getEdgeStore(env);
  await store.ensureLoaded(nowIso);

  try {
    // 1. GET /api/state
    if (pathname === '/api/state' && request.method === 'GET') {
      const currentSources = store.getDataSources(freshnessThresholdMs, nowIso);
      const records = store.getRecords();
      return jsonResponse({
        records,
        demoRecords: [],
        catalogEntries: PRODUCT_CATALOG_ENTRIES,
        catalogBrands: buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, false),
        manualSubmissions: store.getManualSubmissions(),
        dataSources: currentSources,
        latestCutoffDate: store.getLatestCutoffDate(),
        schedulerStatus: {
          enabled: true,
          intervalMs: 15 * 60 * 1000,
          freshnessThresholdMs,
          maxRetries: 2,
          retryBaseDelayMs: 300,
          isRunning: false,
          lastRunAt: currentSources[0]?.last_success_at || nowIso,
          nextRunAt: null,
          recentRuns: []
        },
        simulatedFailingSourceId: null,
        auditLogs: store.getAuditLogs().slice(0, 15),
        automatedTestCases: AUTOMATED_TEST_CASES,
        mainlandDemoTestCases: MAINLAND_CHINA_DEMO_TEST_CASES,
        testOnlyConflictFixture: TEST_ONLY_CONFLICT_FIXTURE,
        persistenceStatus: {
          mode: env.RECALL_STORE_KV ? 'CLOUDFLARE_KV_EDGE' : 'EDGE_MEMORY_FALLBACK',
          cloudDatabaseEnabled: Boolean(env.RECALL_STORE_KV),
          autoSchedulerEnabled: true,
          cachedRecordsCount: records.length,
          notice:
            '当前运行于 Cloudflare 全球边缘节点，支持官方基准库与 KV 增量召回公告实时合并核验。'
        }
      });
    }

    // 2. GET /api/catalog
    if (pathname === '/api/catalog' && request.method === 'GET') {
      const brandId = url.searchParams.get('brandId') || undefined;
      const subBrandId = url.searchParams.get('subBrandId') || undefined;
      const market = url.searchParams.get('market') || undefined;
      const productLineId = url.searchParams.get('productLineId') || undefined;
      const stage = url.searchParams.get('stage') || undefined;
      const search = url.searchParams.get('search') || '';
      const includeDemo = url.searchParams.get('includeDemo') === 'true';

      const allBrands = buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, includeDemo);
      const matchedBrands = search ? searchCatalogBrands(search, allBrands) : allBrands;
      const cascading = getCascadingCatalogOptions({
        brandId,
        subBrandId,
        market,
        productLineId,
        stage,
        includeDemo
      });
      const exactMatch = search ? findCatalogBrandByExactOrAlias(search, allBrands) : null;

      return jsonResponse({
        brands: matchedBrands,
        hotBrands: allBrands.filter((b) => b.is_hot_brand),
        exactMatchBrand: exactMatch,
        cascading,
        entries: includeDemo
          ? PRODUCT_CATALOG_ENTRIES
          : PRODUCT_CATALOG_ENTRIES.filter((e) => !e.is_demo)
      });
    }

    // 3. GET /api/batch-guides & /api/batch-guides/:brandId
    if (pathname === '/api/batch-guides' && request.method === 'GET') {
      return jsonResponse(BRAND_BATCH_GUIDES);
    }
    if (pathname.startsWith('/api/batch-guides/') && request.method === 'GET') {
      const brandId = decodeURIComponent(pathname.slice('/api/batch-guides/'.length));
      return jsonResponse(getBatchGuideForBrand(brandId));
    }

    // 4. GET /api/recalls/latest & /api/recalls/:recallId
    if (pathname === '/api/recalls/latest' && request.method === 'GET') {
      const brandId = url.searchParams.get('brandId') || undefined;
      const manualBrandQuery = url.searchParams.get('manualBrandQuery') || undefined;
      const subBrandId = url.searchParams.get('subBrandId') || undefined;
      const market = url.searchParams.get('market') || undefined;
      const productLineId = url.searchParams.get('productLineId') || undefined;
      const stage = url.searchParams.get('stage') || undefined;
      const skuId = url.searchParams.get('skuId') || undefined;
      const includeDemo = url.searchParams.get('includeDemo') === 'true';
      const limitParam = url.searchParams.get('limit');
      const limit = limitParam ? Number(limitParam) : undefined;

      const allRecords = includeDemo
        ? [...store.getRecords(), ...store.getDemoRecords()]
        : [...store.getRecords()];

      const filteredItems = filterLatestRecallRecords(allRecords, {
        brandId,
        manualBrandQuery,
        subBrandId,
        market,
        productLineId,
        stage,
        skuId,
        includeDemo
      });
      const slicedItems = limit && limit > 0 ? filteredItems.slice(0, limit) : filteredItems;

      return jsonResponse({
        items: slicedItems,
        totalMatched: filteredItems.length,
        latestCutoffDate: store.getLatestCutoffDate()
      });
    }

    if (pathname.startsWith('/api/recalls/') && request.method === 'GET') {
      const recallId = decodeURIComponent(pathname.slice('/api/recalls/'.length));
      const matched = store.getRecords().find((r) => r.recall_id === recallId);
      if (!matched) {
        return jsonResponse({ error: `未找到编号为 ${recallId} 的召回公告` }, 404);
      }
      return jsonResponse({ record: matched });
    }

    // 5. POST /api/verify
    if (pathname === '/api/verify' && request.method === 'POST') {
      const startMs = Date.now();
      const body = (await request.json()) as {
        input?: VerificationQueryInput;
        simulateSourceUnavailable?: boolean;
        simulateQueryFailure?: boolean;
        simulateStaleData?: boolean;
        includeTestConflictFixture?: boolean;
        includeDemoRecords?: boolean;
      };
      const input = body?.input;
      if (!input) {
        return jsonResponse({ error: '缺少查询参数 input' }, 400);
      }

      if (input.countryOrMarket) {
        await store.recordSourceQueryTimestamp(input.countryOrMarket, nowIso);
      }

      const evaluatedSources = store.getDataSources(freshnessThresholdMs, nowIso);
      const useDemoRecords =
        body.includeDemoRecords === true || input.includeDemoRecords === true;

      let activeRecords: RecallRecord[] = [...store.getRecords()];
      if (useDemoRecords) {
        activeRecords = [...activeRecords, ...store.getDemoRecords()];
      }
      if (body.includeTestConflictFixture) {
        activeRecords = [...activeRecords, TEST_ONLY_CONFLICT_FIXTURE];
      }

      const finalResult = evaluateRecallCheck(input, activeRecords, evaluatedSources, {
        simulateSourceUnavailable: body.simulateSourceUnavailable,
        simulateQueryFailure: body.simulateQueryFailure,
        simulateStaleData: body.simulateStaleData,
        nowIso
      });

      await store.addAuditLog({
        timestamp: finalResult.checkedAt,
        action: 'VERIFY_QUERY',
        market: finalResult.normalizedInput.countryOrMarket,
        status: finalResult.status,
        durationMs: Date.now() - startMs,
        note: `edge_verify (matched=${finalResult.matchedRecords.length})`
      });

      return jsonResponse(finalResult);
    }

    // 6. GET|POST /api/barcode/lookup
    if (
      pathname === '/api/barcode/lookup' &&
      (request.method === 'GET' || request.method === 'POST')
    ) {
      let code = url.searchParams.get('code') || url.searchParams.get('barcode') || '';
      if (!code && request.method === 'POST') {
        try {
          const body = (await request.json()) as { code?: string; barcode?: string };
          code = body.code || body.barcode || '';
        } catch {
          // ignore
        }
      }
      const localResult = lookupBarcode(code);
      return jsonResponse(localResult);
    }

    // 7. GET|POST /api/barcode/stress-test
    if (
      pathname === '/api/barcode/stress-test' &&
      (request.method === 'GET' || request.method === 'POST')
    ) {
      const concurrency = Number(url.searchParams.get('concurrency')) || 50;
      const report = await runLocalConcurrentBarcodeStressTest({ concurrency });
      return jsonResponse(report);
    }

    // 8. POST /api/sources/sync & POST /api/cron/sync
    if (
      (pathname === '/api/sources/sync' || pathname === '/api/cron/sync') &&
      (request.method === 'POST' || request.method === 'GET')
    ) {
      const providedToken =
        request.headers.get('X-Cron-Secret') ||
        request.headers.get('X-Admin-Token') ||
        request.headers.get('Authorization');
      const authCheck = verifyCronSyncToken(
        providedToken,
        env.CRON_SECRET,
        env.ADMIN_API_TOKEN
      );
      if (!authCheck.authorized) {
        return jsonResponse(
          { ok: false, error: authCheck.error },
          authCheck.status,
          { omitWildcardCors: true }
        );
      }

      let skipExternalNetwork = false;
      let forcePersist = false;
      let forceRun = false;
      if (request.method === 'POST') {
        try {
          const body = (await request.json()) as {
            skipExternalNetwork?: boolean;
            forcePersist?: boolean;
            force?: boolean;
          };
          skipExternalNetwork = Boolean(body?.skipExternalNetwork);
          forcePersist = Boolean(body?.forcePersist);
          forceRun = Boolean(body?.force);
        } catch {
          // ignore empty body
        }
      }

      const syncCooldownMs =
        env.SYNC_COOLDOWN_MS !== undefined
          ? Math.max(0, Number(env.SYNC_COOLDOWN_MS) || 0)
          : DEFAULT_SYNC_COOLDOWN_MS;
      const minKvWriteIntervalMs =
        env.SYNC_KV_MIN_WRITE_INTERVAL_MS !== undefined
          ? Math.max(0, Number(env.SYNC_KV_MIN_WRITE_INTERVAL_MS) || 0)
          : DEFAULT_SYNC_KV_MIN_WRITE_INTERVAL_MS;

      const lastSyncIso = store.getLastSyncTimestampIso();
      const lastSyncMs = lastSyncIso ? Date.parse(lastSyncIso) : NaN;
      const nowMs = Date.parse(nowIso) || Date.now();
      const allowBypassCooldown = authCheck.authConfigured && forceRun;

      if (
        !skipExternalNetwork &&
        !allowBypassCooldown &&
        syncCooldownMs > 0 &&
        !Number.isNaN(lastSyncMs) &&
        nowMs - lastSyncMs >= 0 &&
        nowMs - lastSyncMs < syncCooldownMs
      ) {
        return jsonResponse(
          {
            ok: true,
            syncedAt: lastSyncIso,
            latestCutoffDate: store.getLatestCutoffDate(),
            skippedDueToCooldown: true,
            kvPersisted: false,
            totalChanges: 0,
            summaries: [],
            dataSources: store.getDataSources(freshnessThresholdMs, nowIso),
            records: store.getRecords()
          },
          200,
          { omitWildcardCors: true }
        );
      }

      const { summaries, meta } = await performIncrementalOfficialSyncWithMeta(store, {
        freshnessThresholdMs,
        nowIso,
        skipExternalNetwork,
        minKvWriteIntervalMs,
        forcePersist: authCheck.authConfigured && forcePersist,
        geminiApiKey: env.GEMINI_API_KEY,
        geminiModel: env.GEMINI_MODEL
      });
      return jsonResponse(
        {
          ok: true,
          syncedAt: nowIso,
          latestCutoffDate: store.getLatestCutoffDate(),
          skippedDueToCooldown: false,
          kvPersisted: meta.kvPersisted,
          totalInserted: meta.totalInserted,
          totalUpdated: meta.totalUpdated,
          aiEnrichedCount: meta.aiEnrichedCount,
          aiModelUsed: meta.aiModelUsed,
          aiEnrichmentSkippedReason: meta.aiEnrichmentSkippedReason,
          aiEnrichmentError: meta.aiEnrichmentError,
          totalChanges: meta.totalChanges,
          skippedKvWriteReason: meta.skippedKvWriteReason,
          durationMs: meta.durationMs,
          summaries,
          dataSources: store.getDataSources(freshnessThresholdMs, nowIso),
          records: store.getRecords()
        },
        200,
        { omitWildcardCors: true }
      );
    }

    // 9. POST /api/ocr
    if (pathname === '/api/ocr' && request.method === 'POST') {
      const body = (await request.json()) as {
        imageBase64?: string;
        mimeType?: string;
      };
      const imageBase64 = body?.imageBase64 || '';
      const mimeType = body?.mimeType || 'image/jpeg';

      if (!imageBase64) {
        return jsonResponse({ error: '缺少上传图片数据 imageBase64' }, 400);
      }

      const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedMimeTypes.includes(mimeType)) {
        return jsonResponse({ error: '仅支持 JPG、PNG、WEBP 格式的图片上传。' }, 400);
      }
      const estimatedBytes = Math.ceil((imageBase64.length * 3) / 4);
      if (estimatedBytes > 5 * 1024 * 1024) {
        return jsonResponse({ error: '上传图片过大，请上传小于 5MB 的清晰罐底或正面照片。' }, 413);
      }

      if (!env.GEMINI_API_KEY) {
        const offlineFallback: OcrExtractionResult = {
          extractedAt: nowIso,
          imageRetained: false,
          overallConfidence: 'LOW',
          rawExtractedText:
            '[边缘节点未配置 GEMINI_API_KEY] 请在 Cloudflare 环境变量中设置 GEMINI_API_KEY 以启用 AI 罐底喷码识别，或直接在输入框手动填写罐底批号。',
          fields: {
            brand: { value: '未能识别', confidence: 'LOW' },
            productName: { value: '未能识别', confidence: 'LOW' },
            ageStage: { value: '未能识别', confidence: 'LOW' },
            manufacturer: { value: '未能识别', confidence: 'LOW' },
            productType: { value: 'INFANT_FORMULA', confidence: 'LOW' },
            countryOrMarket: { value: 'CN', confidence: 'LOW' },
            packageSize: { value: '未能识别', confidence: 'LOW' },
            productionDate: { value: '未能识别', confidence: 'LOW' },
            bestBeforeDate: { value: '未能识别', confidence: 'LOW' },
            batchNumber: { value: '未能识别', confidence: 'LOW' }
          },
          warnings: [
            '当前未配置 GEMINI_API_KEY，请对照奶粉罐底实物手动填写批次号或保质期。'
          ]
        };
        return jsonResponse(offlineFallback);
      }

      const ai = new GoogleGenAI({
        apiKey: env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });
      const { result: response } = await generateGeminiContentWithFallback(
        ai,
        (model) =>
          ai.models.generateContent({
            model,
            contents: {
              parts: [
                { inlineData: { mimeType, data: imageBase64 } },
                {
                  text: `Extract infant formula / milk powder packaging or can-bottom details:
1. Brand (品牌)
2. Full Product Name (产品完整名称)
3. Age Stage (段位, e.g. 1段, 2段, 3段, 4段, 特医配方)
4. Manufacturer Name (生产企业)
5. Package Size (规格, e.g. 800g, 900g)
6. Production Date (生产日期, YYYY-MM-DD)
7. Best Before / Expiration Date (保质期, YYYY-MM-DD)
8. Batch Number / Lot Code (罐底批号)
9. Barcode / GTIN (12-14位条形码数字，若画面中有条形码请提取写入 rawExtractedText)
CRITICAL RULE: For any field that cannot be confirmed with certainty, output "未能识别" and set confidence to "LOW".`
                }
              ]
            },
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  overallConfidence: { type: Type.STRING },
                  rawExtractedText: { type: Type.STRING },
                  brand: { type: Type.STRING },
                  brandConfidence: { type: Type.STRING },
                  productName: { type: Type.STRING },
                  productNameConfidence: { type: Type.STRING },
                  ageStage: { type: Type.STRING },
                  ageStageConfidence: { type: Type.STRING },
                  manufacturer: { type: Type.STRING },
                  manufacturerConfidence: { type: Type.STRING },
                  productType: { type: Type.STRING },
                  countryOrMarket: { type: Type.STRING },
                  packageSize: { type: Type.STRING },
                  packageSizeConfidence: { type: Type.STRING },
                  productionDate: { type: Type.STRING },
                  productionDateConfidence: { type: Type.STRING },
                  bestBeforeDate: { type: Type.STRING },
                  dateConfidence: { type: Type.STRING },
                  batchNumber: { type: Type.STRING },
                  batchConfidence: { type: Type.STRING },
                  warnings: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ['overallConfidence', 'rawExtractedText', 'batchNumber']
              }
            }
          }),
        {
          preferredModel: env.GEMINI_MODEL,
          perModelTimeoutMs: 12000,
          totalTimeoutMs: 22000
        }
      );

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const toConf = (val: unknown): 'HIGH' | 'MEDIUM' | 'LOW' => {
        const s = String(val || '').toUpperCase();
        return s === 'HIGH' || s === 'MEDIUM' ? s : 'LOW';
      };
      const normVal = (val: unknown): string => {
        const s = String(val || '').trim();
        return !s || s.toLowerCase() === 'unknown' || s.toLowerCase() === 'n/a'
          ? '未能识别'
          : s;
      };

      const ocrResult: OcrExtractionResult = {
        extractedAt: nowIso,
        imageRetained: false,
        overallConfidence: toConf(parsed.overallConfidence),
        rawExtractedText: String(parsed.rawExtractedText || ''),
        fields: {
          brand: { value: normVal(parsed.brand), confidence: toConf(parsed.brandConfidence) },
          productName: {
            value: normVal(parsed.productName),
            confidence: toConf(parsed.productNameConfidence)
          },
          ageStage: {
            value: normVal(parsed.ageStage),
            confidence: toConf(parsed.ageStageConfidence)
          },
          manufacturer: {
            value: normVal(parsed.manufacturer),
            confidence: toConf(parsed.manufacturerConfidence)
          },
          productType: { value: 'INFANT_FORMULA', confidence: 'MEDIUM' },
          countryOrMarket: { value: normVal(parsed.countryOrMarket) === '未能识别' ? 'CN' : normVal(parsed.countryOrMarket), confidence: 'MEDIUM' },
          packageSize: {
            value: normVal(parsed.packageSize),
            confidence: toConf(parsed.packageSizeConfidence)
          },
          productionDate: {
            value: normVal(parsed.productionDate),
            confidence: toConf(parsed.productionDateConfidence)
          },
          bestBeforeDate: {
            value: normVal(parsed.bestBeforeDate),
            confidence: toConf(parsed.dateConfidence)
          },
          batchNumber: {
            value: normVal(parsed.batchNumber),
            confidence: toConf(parsed.batchConfidence)
          }
        },
        warnings: Array.isArray(parsed.warnings)
          ? parsed.warnings.map(String)
          : ['请对照奶粉罐底实物核对识别出的批次号与保质期。']
      };
      return jsonResponse(ocrResult);
    }

    // 10. POST /api/feedback
    if (pathname === '/api/feedback' && request.method === 'POST') {
      const body = (await request.json()) as {
        category?: string;
        message?: string;
        referenceUrl?: string;
      };
      if (!body?.message || !body.message.trim()) {
        return jsonResponse({ error: '反馈内容不能为空' }, 400);
      }
      const rawRefUrl = body.referenceUrl?.trim();
      if (rawRefUrl && !/^https?:\/\//i.test(rawRefUrl)) {
        return jsonResponse({ error: '参考链接必须为 http:// 或 https:// 开头的有效网址' }, 400);
      }
      const created = await store.addFeedback(
        body.category || 'GENERAL',
        body.message.trim().slice(0, 2000),
        rawRefUrl,
        nowIso
      );
      return jsonResponse({ ok: true, feedback: created });
    }

    // 11. POST /api/admin/append-recall (家里日常维护：单条或批量增量追加召回公告，不覆盖历史数据)
    if (pathname === '/api/admin/append-recall' && request.method === 'POST') {
      const startMs = Date.now();
      const providedToken =
        request.headers.get('X-Admin-Token') || request.headers.get('Authorization');
      const authCheck = verifyAdminToken(providedToken, env.ADMIN_API_TOKEN);
      if (!authCheck.authorized) {
        return jsonResponse(
          { ok: false, error: authCheck.error },
          authCheck.status,
          { omitWildcardCors: true }
        );
      }

      const body = (await request.json()) as Record<string, unknown>;
      const rawItems: Array<Record<string, unknown>> = Array.isArray(body?.records)
        ? (body.records as Array<Record<string, unknown>>)
        : body?.record && typeof body.record === 'object'
          ? [body.record as Record<string, unknown>]
          : [body];

      if (rawItems.length === 0) {
        return jsonResponse(
          { ok: false, error: '至少需要提供 1 条待追加的召回公告数据' },
          400,
          { omitWildcardCors: true }
        );
      }

      const outcomes: Array<{
        recall_id: string;
        action: string;
        brand_id?: string;
        affected_batch_numbers: string[];
      }> = [];

      for (const item of rawItems) {
        const built = buildIncrementalRecallRecordFromInput(item, nowIso);
        if (!built.ok) {
          return jsonResponse({ ok: false, error: built.error }, 400, { omitWildcardCors: true });
        }
        const outcome = await store.appendOrUpdateRecallRecord(built.record, nowIso, false);
        outcomes.push({
          recall_id: built.record.recall_id,
          action: outcome.action,
          brand_id: outcome.record?.brand_id,
          affected_batch_numbers: outcome.record?.affected_batch_numbers || []
        });
      }

      await store.addAuditLog(
        {
          timestamp: nowIso,
          action: 'INCREMENTAL_APPEND',
          durationMs: Date.now() - startMs,
          note: `Admin incremental append (${outcomes.map((o) => `${o.recall_id}:${o.action}`).join(', ')})`
        },
        true
      );

      return jsonResponse(
        {
          ok: true,
          appendedAt: nowIso,
          outcomes,
          totalRecords: store.getRecords().length,
          latestCutoffDate: store.getLatestCutoffDate()
        },
        200,
        { omitWildcardCors: true }
      );
    }

    return jsonResponse({ error: `未找到边缘 API 路由: ${request.method} ${pathname}` }, 404);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Edge Internal Error';
    return jsonResponse({ error: msg }, 500);
  }
}

/**
 * Cloudflare Pages Functions 标准入口
 * 自动拦截并处理所有 /api/* 请求
 */
export const onRequest = async (context: CloudflarePagesEventContext): Promise<Response> => {
  return handleEdgeApiRequest(context.request, context.env);
};
