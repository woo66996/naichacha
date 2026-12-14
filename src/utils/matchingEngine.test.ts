import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBrand,
  normalizeBatchCode,
  normalizeDateString,
  normalizeMarket,
  classifyBrandMatch,
  classifyProductMatch,
  evaluateRecallCheck,
  parseUnifiedSearchQuery,
  toLookalikeSkeleton,
  evaluateStructuredBatchRules,
  findOfficialWhitelistReassurance,
  computeLatestDataCutoffDate
} from './matchingEngine';
import {
  EdgeRecallStore,
  InMemoryKvNamespace,
  RECALL_STORE_KV_KEY,
  isBotChallengeOrWafHtml,
  parseAuFsanzRecallDetailHtml,
  parseAuFsanzRecallListHtml,
  parseGermanyLebensmittelwarnungRssXml,
  parseHkCfsFoodIncidentListHtml,
  parseNzMpiRecallDetailHtml,
  parseNzMpiRecallListHtml,
  performIncrementalOfficialSync,
  performIncrementalOfficialSyncWithMeta,
  sanitizeOfficialExternalUrl
} from '../server/edgeStoreAndSync';
import {
  AI_RECALL_NORMALIZATION_VERSION,
  applyAiLocalizationToRecord,
  buildCandidateGeminiModels,
  generateGeminiContentWithFallback,
  needsAiRecallLocalization,
  reconcileCanonicalChineseBrand,
  selectDiscoveredFlashModels
} from '../server/aiRecallEnricher';
import { handleEdgeApiRequest } from '../../functions/api/[[route]]';
import {
  executeWithRetry,
  computeDeterministicContentHash,
  deduplicateAndUpsertRecord,
  evaluateDataSourceFreshness,
  isGenericDirectoryOrPortalUrl,
  preferMoreSpecificOfficialUrl,
  recordDataSourceSyncOutcome,
  OfficialSyncScheduler
} from './syncEngine';
import {
  INITIAL_RECALL_RECORDS,
  DEMO_MAINLAND_CHINA_RECORDS,
  INITIAL_DATA_SOURCES,
  AUTOMATED_TEST_CASES,
  MAINLAND_CHINA_DEMO_TEST_CASES,
  TEST_ONLY_CONFLICT_FIXTURE
} from '../data/officialRecalls';
import {
  cleanBarcode,
  lookupBarcode,
  inferMarketFromBarcodePrefix,
  KNOWN_GLOBAL_FORMULA_BARCODES
} from '../data/barcodeLookup';
import { getBatchGuideForBrand, BRAND_BATCH_GUIDES } from '../data/batchGuides';
import { DataSourceConfig, RecallRecord } from '../types/recall';
import {
  PRODUCT_CATALOG_ENTRIES,
  buildCatalogBrandTree,
  filterLatestRecallRecords,
  findCatalogBrandByExactOrAlias,
  getCascadingCatalogOptions,
  searchCatalogBrands
} from '../data/productCatalog';
import {
  FIFTY_COMMON_FORMULA_BARCODES,
  runLocalConcurrentBarcodeStressTest
} from './barcodeStressBenchmark';

test('数据集审计：INITIAL_RECALL_RECORDS 仅包含真实的 FDA 与英国 FSA 原始公告，不含任何模拟记录或演示数据', () => {
  assert.ok(INITIAL_RECALL_RECORDS.length >= 7);
  for (const rec of INITIAL_RECALL_RECORDS) {
    assert.equal(rec.is_test_fixture, false, `Record ${rec.recall_id} must not be a test fixture`);
    assert.notEqual(rec.is_demo_record, true, `Record ${rec.recall_id} must not be a demo record`);
    assert.ok(
      rec.source_url.startsWith('https://api.fda.gov/') ||
        rec.source_url.startsWith('https://www.fda.gov/') ||
        rec.source_url.startsWith('https://www.food.gov.uk/') ||
        rec.source_url.startsWith('https://data.food.gov.uk/') ||
        rec.source_url.startsWith('https://www.samr.gov.cn/') ||
        rec.source_url.startsWith('https://www.nestle.com.cn/') ||
        rec.source_url.startsWith('https://www.cfs.gov.hk/') ||
        rec.source_url.startsWith('https://www.foodstandards.gov.au/') ||
        rec.source_url.startsWith('https://www.mpi.govt.nz/'),
      `Record ${rec.recall_id} must have an authentic regulatory or official URL`
    );
    assert.ok(rec.statutory_category, `Record ${rec.recall_id} must have statutory_category`);
    assert.ok(rec.official_hotline, `Record ${rec.recall_id} must have official_hotline`);
    assert.ok(rec.affected_batch_numbers.length > 0, `Record ${rec.recall_id} must retain batch numbers`);
    assert.ok(rec.source_published_at.length >= 10, `Record ${rec.recall_id} must retain published date`);
    assert.ok(rec.source_updated_at.length >= 10, `Record ${rec.recall_id} must retain updated date`);
    assert.ok(rec.content_hash.startsWith('sha256:'), `Record ${rec.recall_id} must retain content hash`);
  }
});

test('数据源初始状态审计：未执行真实 HTTP 同步前，last_success_at 不得伪造时间戳', () => {
  for (const ds of INITIAL_DATA_SOURCES) {
    assert.equal(
      ds.last_success_at,
      null,
      `Data source ${ds.id} must start with last_success_at: null before live HTTP sync`
    );
  }
});

test('标准化与匹配分类函数：严格区分 EXACT（精确匹配）与 FUZZY（相似品牌/相似产品名）', () => {
  assert.equal(normalizeBrand('美赞臣 Enfamil®'), 'reckitt_enfamil_nutramigen');
  assert.equal(normalizeBrand('安敏健 Nutramigen'), 'reckitt_enfamil_nutramigen');
  assert.equal(normalizeBrand('嘉宝 Gerber™'), 'perrigo_gerber');
  assert.equal(normalizeBrand('Nestlé SMA'), 'nestle_nan_alfamino');
  assert.equal(normalizeBrand('Nara Organics'), 'nara_organics');
  assert.equal(normalizeBrand('星护贝'), 'xinghubei_demo');
  assert.equal(normalizeBatchCode('LOT: 3003-57651Z'), '300357651Z');
  assert.equal(normalizeBatchCode('Batch #zl3fhg '), 'ZL3FHG');
  assert.equal(normalizeDateString('2024/7/4'), '2024-07-04');
  assert.equal(normalizeDateString('04/07/2024'), '2024-07-04');
  assert.equal(normalizeDateString('2026年01月15日'), '2026-01-15');
  assert.equal(normalizeMarket('美国'), 'US');
  assert.equal(normalizeMarket('United Kingdom'), 'UK');
  assert.equal(normalizeMarket('中国大陆'), 'CN');

  // 品牌精确 vs 模糊分类验证
  assert.equal(classifyBrandMatch('Nara Organics', 'Nara Organics'), 'EXACT');
  assert.equal(classifyBrandMatch('Nara Organics Plus', 'Nara Organics'), 'FUZZY');
  assert.equal(classifyBrandMatch('Nara Organik', 'Nara Organics'), 'FUZZY');
  assert.equal(classifyBrandMatch('Aptamill', 'Aptamil (Danone / 达能爱他美)'), 'FUZZY');
  assert.equal(classifyBrandMatch('Aptamil Kids', 'Aptamil (Danone / 达能爱他美)'), 'FUZZY');
  assert.equal(classifyBrandMatch('Kendamil', 'Nara Organics'), 'NONE');

  // 产品精确 vs 模糊分类验证
  const naraRecord = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'FDA-H-1137-2026')!;
  assert.equal(classifyProductMatch('Whole Milk Organic Infant Formula', naraRecord), 'EXACT');
  assert.equal(classifyProductMatch('Whole Milk Organic Toddler Formula Stage 2', naraRecord), 'FUZZY');

  const aptamilRecord = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'UK-FSA-PRIN-03-2026')!;
  assert.equal(classifyProductMatch('Aptamil First Infant Formula', aptamilRecord), 'EXACT');
  assert.equal(classifyProductMatch('Aptamil Profutura First Infant Formula', aptamilRecord), 'FUZZY');
  assert.equal(classifyProductMatch('Aptamil Follow On Milk Stage 2', aptamilRecord), 'FUZZY');
});

test('1. 精确批次匹配 (TC-01-EXACT-MATCH, FDA #H-1137-2026) -> FOUND_MATCH', () => {
  const scenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-01-EXACT-MATCH')!;
  const result = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(result.status, 'FOUND_MATCH');
  assert.ok(result.statusTitle.includes('发现匹配的召回公告'));
  assert.equal(result.matchedRecords.length, 1);
  assert.equal(result.matchedRecords[0].matchPriority, 'PRIORITY_1_EXACT_BATCH');
  assert.equal(result.matchedRecords[0].brandMatchType, 'EXACT');
  assert.equal(result.matchedRecords[0].productMatchType, 'EXACT');
  assert.equal(result.matchedRecords[0].record.recall_id, 'FDA-H-1137-2026');
  assert.ok(result.matchedRecords[0].record.source_url.includes('H-1137-2026'));
});

test('2. 不同批次排除 (TC-02-SAME-BRAND-DIFF-BATCH, FDA #F-0809-2024) -> NO_MATCH_FOUND 且不误判为召回', () => {
  const scenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-02-SAME-BRAND-DIFF-BATCH')!;
  const result = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(result.status, 'NO_MATCH_FOUND');
  assert.equal(result.statusTitle, '未发现匹配记录');
  assert.equal(result.matchedRecords.length, 0);
  assert.equal(result.sameBrandDifferentBatchRecords.length, 1);
  assert.equal(result.sameBrandDifferentBatchRecords[0].batchMatched, 'MISMATCH');
  const combinedText = JSON.stringify(result);
  assert.equal(combinedText.includes('100%安全'), false);
  assert.equal(combinedText.includes('绝对放心'), false);
  assert.equal(combinedText.includes('AI认证安全'), false);
});

test('3. 不同规格区分 (TC-03-SIMILAR-NAME-DIFF-SIZE, UK FSA #FSA-PRIN-03-2026)：即使批次/日期码相同，规格不同也必须标为 POSSIBLE_MATCH（待核验）', () => {
  const scenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-03-SIMILAR-NAME-DIFF-SIZE')!;
  const resultNoBatch = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resultNoBatch.status, 'POSSIBLE_MATCH');
  assert.ok(resultNoBatch.statusTitle.includes('存在相关公告，需要进一步核对'));
  assert.ok(resultNoBatch.matchedRecords.length >= 1);
  assert.equal(resultNoBatch.matchedRecords[0].sizeMatched, 'MISMATCH');
  assert.ok(resultNoBatch.whyExplanation.some((r) => r.includes('包装规格差异')));

  const resultWithMatchingBatch = evaluateRecallCheck(
    {
      ...scenario.input,
      batchNumber: '2026-10-31',
      packageSize: '400g'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resultWithMatchingBatch.status, 'POSSIBLE_MATCH');
  assert.equal(resultWithMatchingBatch.matchedRecords[0].sizeMatched, 'MISMATCH');
  assert.ok(resultWithMatchingBatch.whyExplanation.some((r) => r.includes('包装规格差异')));
});

test('4. 不同国家区分 (TC-04-DIFF-COUNTRY-SAME-NAME, FDA #F-0732-2023)：跨国市场同名产品即使批次号相同也必须标为 POSSIBLE_MATCH（待核验）', () => {
  const scenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-04-DIFF-COUNTRY-SAME-NAME')!;
  const resultDiffBatch = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resultDiffBatch.status, 'POSSIBLE_MATCH');
  assert.equal(
    resultDiffBatch.matchedRecords[0].matchPriority,
    'PRIORITY_4_BRAND_OR_SIMILAR_CANDIDATE'
  );
  assert.equal(resultDiffBatch.matchedRecords[0].marketMatched, false);
  assert.ok(resultDiffBatch.whyExplanation.some((r) => r.includes('跨市场同名产品提示')));

  const resultSameBatchCrossCountry = evaluateRecallCheck(
    {
      ...scenario.input,
      countryOrMarket: 'UK',
      batchNumber: '300357651Z'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resultSameBatchCrossCountry.status, 'POSSIBLE_MATCH');
  assert.equal(resultSameBatchCrossCountry.matchedRecords[0].marketMatched, false);
});

test('5. 缺少批次号 (TC-05-MISSING-BATCH, UK FSA #FSA-PRIN-01-2024) -> POSSIBLE_MATCH（待核验）', () => {
  const scenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-05-MISSING-BATCH')!;
  const result = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(result.status, 'POSSIBLE_MATCH');
  assert.equal(result.matchedRecords[0].batchMatched, 'NOT_PROVIDED');
  assert.ok(
    result.whyExplanation.some((r) =>
      r.includes('只能核对品牌和产品名称，不能确认您手中的具体包装是否属于受影响批次')
    )
  );
});

test('6. 模糊匹配铁律：相似品牌或相似产品名称（即使批次号完全重合）必须标为 POSSIBLE_MATCH（待核验），严禁直接判定为 FOUND_MATCH', () => {
  const fuzzyBrandTypoResult = evaluateRecallCheck(
    {
      brand: 'Nara Organik',
      productName: 'Whole Milk Organic Infant Formula',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '408125075E14F2',
      packageSize: '24.7 oz'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(fuzzyBrandTypoResult.status, 'POSSIBLE_MATCH');
  assert.equal(fuzzyBrandTypoResult.matchedRecords[0].brandMatchType, 'FUZZY');
  assert.ok(fuzzyBrandTypoResult.whyExplanation.some((r) => r.includes('相似品牌模糊匹配')));

  const fuzzySubBrandResult = evaluateRecallCheck(
    {
      brand: 'Nara Organics Plus',
      productName: 'Whole Milk Organic Infant Formula',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '408125075E14F2',
      packageSize: '24.7 oz'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(fuzzySubBrandResult.status, 'POSSIBLE_MATCH');
  assert.equal(fuzzySubBrandResult.matchedRecords[0].brandMatchType, 'FUZZY');

  const fuzzyProductStageResult = evaluateRecallCheck(
    {
      brand: 'Nara Organics',
      productName: 'Whole Milk Organic Toddler Formula Stage 2',
      productType: 'FOLLOW_ON_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '408125075E14F2',
      packageSize: '24.7 oz'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(fuzzyProductStageResult.status, 'POSSIBLE_MATCH');
  assert.equal(fuzzyProductStageResult.matchedRecords[0].productMatchType, 'FUZZY');
  assert.ok(fuzzyProductStageResult.whyExplanation.some((r) => r.includes('相似产品名称模糊匹配')));

  const fuzzyProductSeriesResult = evaluateRecallCheck(
    {
      brand: 'Aptamil',
      productName: 'Aptamil Profutura First Infant Formula',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'UK',
      batchNumber: '2026-10-31',
      packageSize: '800g'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(fuzzyProductSeriesResult.status, 'POSSIBLE_MATCH');
  assert.equal(fuzzyProductSeriesResult.matchedRecords[0].productMatchType, 'FUZZY');

  const similarSiblingProductResult = evaluateRecallCheck(
    {
      brand: 'Gerber',
      productName: 'Gerber Good Start GentlePro Infant Formula',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '300357651Z',
      packageSize: '12.4 oz'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(similarSiblingProductResult.status, 'POSSIBLE_MATCH');
  assert.equal(similarSiblingProductResult.matchedRecords[0].productMatchType, 'FUZZY');
});

test('7. 来源冲突验证 (TC-10 及多条独立官方记录批次范围冲突)', () => {
  const scenario = AUTOMATED_TEST_CASES.find(
    (c) => c.id === 'TC-10-CONFLICTING-OFFICIAL-SOURCES'
  )!;
  const recordsWithTestFixture = [...INITIAL_RECALL_RECORDS, TEST_ONLY_CONFLICT_FIXTURE];
  const result = evaluateRecallCheck(
    scenario.input,
    recordsWithTestFixture,
    INITIAL_DATA_SOURCES
  );
  assert.equal(result.status, 'FOUND_MATCH');
  assert.equal(
    result.matchedRecords[0].record.verification_status,
    'CONFLICTING_SOURCES'
  );
  assert.ok(result.whyExplanation.some((r) => r.includes('多官方来源差异提示')));

  const conflictingBrandSupplement: RecallRecord = {
    ...INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'FDA-F-0809-2024')!,
    recall_id: 'BRAND-SUPP-F-0809-2024',
    source_name: 'Reckitt / Mead Johnson Official Press Release (Supplement)',
    source_type: 'BRAND_OFFICIAL',
    affected_batch_numbers: ['ZL3FHG', 'ZL3CONFLICT99'],
    is_test_fixture: true
  };
  const crossConflictResult = evaluateRecallCheck(
    {
      brand: 'Enfamil Nutramigen',
      productName: 'Enfamil Nutramigen Hypoallergenic Infant Formula Powder',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'US',
      batchNumber: 'ZL3CONFLICT99',
      packageSize: '12.6 oz'
    },
    [...INITIAL_RECALL_RECORDS, conflictingBrandSupplement],
    INITIAL_DATA_SOURCES
  );
  assert.equal(crossConflictResult.status, 'FOUND_MATCH');
  assert.equal(crossConflictResult.sameBrandDifferentBatchRecords.length, 1);
  assert.ok(crossConflictResult.whyExplanation.some((r) => r.includes('多官方来源差异提示')));
});

test('8. 过期数据拦截：当数据源同步时间超过阈值、状态为 STALE 或本地记录核验时间过期时 -> CHECK_INCOMPLETE 且标记 isDataPossiblyStale', () => {
  const sampleInput = {
    brand: 'Nara Organics',
    productName: 'Whole Milk Organic Infant Formula',
    productType: 'INFANT_FORMULA' as const,
    countryOrMarket: 'US',
    batchNumber: 'SAFE-BATCH-001'
  };

  const staleTimestampSources: DataSourceConfig[] = INITIAL_DATA_SOURCES.map((ds) =>
    ds.country_or_market === 'US'
      ? { ...ds, last_success_at: '2026-09-01T00:00:00Z' }
      : ds
  );
  const resStaleTimestamp = evaluateRecallCheck(
    sampleInput,
    INITIAL_RECALL_RECORDS,
    staleTimestampSources,
    { nowIso: '2026-10-29T03:30:00Z' }
  );
  assert.equal(resStaleTimestamp.status, 'CHECK_INCOMPLETE');
  assert.equal(resStaleTimestamp.isDataPossiblyStale, true);
  assert.ok(resStaleTimestamp.statusTitle.includes('本次无法完成核验'));
  assert.ok(resStaleTimestamp.statusTitle.includes('已过期'));
  assert.ok(resStaleTimestamp.whyExplanation.some((r) => r.includes('已过期')));

  const resSimulatedStale = evaluateRecallCheck(
    sampleInput,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES,
    { simulateStaleData: true }
  );
  assert.equal(resSimulatedStale.status, 'CHECK_INCOMPLETE');
  assert.equal(resSimulatedStale.isDataPossiblyStale, true);
  assert.ok(resSimulatedStale.statusTitle.includes('已过期'));

  const staleRecords = INITIAL_RECALL_RECORDS.map((r) => ({
    ...r,
    last_checked_at: '2026-08-01T00:00:00Z'
  }));
  const resStaleRecords = evaluateRecallCheck(
    sampleInput,
    staleRecords,
    INITIAL_DATA_SOURCES,
    { nowIso: '2026-10-29T03:30:00Z' }
  );
  assert.equal(resStaleRecords.status, 'CHECK_INCOMPLETE');
  assert.equal(resStaleRecords.isDataPossiblyStale, true);
  assert.ok(resStaleRecords.statusTitle.includes('已过期'));
});

test('9. 查询失败、官方数据源不可用、必填项缺失与低置信度 OCR 拦截 -> CHECK_INCOMPLETE', () => {
  const scenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-06-SOURCE-UNAVAILABLE')!;

  const resUnavailable = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES,
    { simulateSourceUnavailable: true }
  );
  assert.equal(resUnavailable.status, 'CHECK_INCOMPLETE');
  assert.ok(resUnavailable.statusTitle.includes('本次无法完成核验'));
  assert.ok(resUnavailable.statusTitle.includes('不可用或查询失败'));

  const resQueryFailure = evaluateRecallCheck(
    scenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES,
    { simulateQueryFailure: true, queryError: 'HTTP 504 Gateway Timeout from api.fda.gov' }
  );
  assert.equal(resQueryFailure.status, 'CHECK_INCOMPLETE');
  assert.ok(resQueryFailure.whyExplanation.some((r) => r.includes('HTTP 504 Gateway Timeout')));

  const resMissingRequired = evaluateRecallCheck(
    {
      brand: '',
      productName: 'Similac Pro-Advance',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resMissingRequired.status, 'CHECK_INCOMPLETE');
  assert.ok(resMissingRequired.statusTitle.includes('缺少必填产品信息'));

  const ocrScenario = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-08-OCR-LOW-CONFIDENCE')!;
  const resOcr = evaluateRecallCheck(
    ocrScenario.input,
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resOcr.status, 'CHECK_INCOMPLETE');
  assert.ok(resOcr.statusTitle.includes('包装照片识别结果尚待人工确认'));
});

test('10. 其他完整覆盖场景验证：搜索无结果 (TC-07)、公告动态更新 (TC-09) 与不完整批次范围 (FDA-H-0249-2026)', () => {
  const tc07 = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-07-NO-SEARCH-RESULTS')!;
  const res07 = evaluateRecallCheck(tc07.input, INITIAL_RECALL_RECORDS, INITIAL_DATA_SOURCES);
  assert.equal(res07.status, 'NO_MATCH_FOUND');
  assert.equal(res07.matchedRecords.length, 0);
  assert.ok(
    res07.limitationsAndDisclaimers.some((d) =>
      d.includes('未发现匹配记录不代表产品“绝对安全”')
    )
  );

  const tc09 = AUTOMATED_TEST_CASES.find((c) => c.id === 'TC-09-UPDATED-RECALL-NOTICE')!;
  const res09 = evaluateRecallCheck(tc09.input, INITIAL_RECALL_RECORDS, INITIAL_DATA_SOURCES);
  assert.equal(res09.status, 'FOUND_MATCH');
  assert.ok(res09.whyExplanation.some((r) => r.includes('公告动态更新命中')));
  assert.ok((res09.matchedRecords[0].record.change_history?.length || 0) >= 2);

  const resIncompleteBatchList = evaluateRecallCheck(
    {
      brand: 'ByHeart',
      productName: 'ByHeart Whole Nutrition Infant Formula',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: 'BH20249999'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resIncompleteBatchList.status, 'POSSIBLE_MATCH');
  assert.ok(resIncompleteBatchList.whyExplanation.some((r) => r.includes('公告未提供完整批次范围')));
});

test('11. 数据源更新机制验证：失败指数退避重试 (executeWithRetry)', async () => {
  let callCount = 0;
  const retrySuccess = await executeWithRetry(
    async () => {
      callCount++;
      if (callCount < 3) {
        throw new Error(`Transient HTTP 503 error on call #${callCount}`);
      }
      return { items: ['ok'] };
    },
    { maxRetries: 2, baseDelayMs: 5 }
  );
  assert.equal(retrySuccess.success, true);
  assert.equal(retrySuccess.attempts, 3);
  assert.equal(retrySuccess.errorLogs.length, 2);

  let failCalls = 0;
  const retryFail = await executeWithRetry(
    async () => {
      failCalls++;
      throw new Error('Upstream timeout');
    },
    { maxRetries: 2, baseDelayMs: 5 }
  );
  assert.equal(retryFail.success, false);
  assert.equal(retryFail.attempts, 3);
  assert.equal(retryFail.error, 'Upstream timeout');
});

test('12. 重复公告去重、跨国市场隔离与公告更新记录 (deduplicateAndUpsertRecord)', () => {
  const baseRecord = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'FDA-H-1137-2026')!;
  const canonicalBase: RecallRecord = {
    ...baseRecord,
    content_hash: computeDeterministicContentHash(baseRecord)
  };

  const step1 = deduplicateAndUpsertRecord([], canonicalBase, '2026-10-29T01:00:00Z');
  assert.equal(step1.outcome.action, 'INSERTED');
  assert.equal(step1.records.length, 1);

  const duplicateSameContent: RecallRecord = {
    ...canonicalBase,
    last_checked_at: '2026-10-29T02:00:00Z'
  };
  const step2 = deduplicateAndUpsertRecord(step1.records, duplicateSameContent, '2026-10-29T02:00:00Z');
  assert.equal(step2.outcome.action, 'DEDUPLICATED_UNCHANGED');
  assert.equal(step2.records.length, 1);
  assert.equal(step2.records[0].last_checked_at, '2026-10-29T02:00:00Z');

  const expandedNotice: RecallRecord = {
    ...canonicalBase,
    affected_batch_numbers: [...canonicalBase.affected_batch_numbers, '408125075E99NEW'],
    recall_status: 'UPDATED',
    source_updated_at: '2026-10-29T03:00:00Z'
  };
  const step3 = deduplicateAndUpsertRecord(step2.records, expandedNotice, '2026-10-29T03:00:00Z');
  assert.equal(step3.outcome.action, 'UPDATED');
  assert.equal(step3.records.length, 1);
  assert.ok(step3.records[0].affected_batch_numbers.includes('408125075E99NEW'));
  assert.ok(step3.outcome.changeLog);
  assert.ok(step3.outcome.changeLog!.added_batches?.includes('408125075E99NEW'));
  assert.ok((step3.records[0].change_history?.length || 0) >= 1);

  const ukNoticeSameProduct: RecallRecord = {
    ...canonicalBase,
    recall_id: 'UK-NARA-2026',
    country_or_market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-nara-2026'
  };
  const step4 = deduplicateAndUpsertRecord(step3.records, ukNoticeSameProduct, '2026-10-29T03:10:00Z');
  assert.equal(step4.outcome.action, 'INSERTED');
  assert.equal(step4.records.length, 2);
});

test('13. 数据源健康状态、新鲜度阈值与可配置定时同步调度器 (evaluateDataSourceFreshness & OfficialSyncScheduler)', async () => {
  const fdaBase = INITIAL_DATA_SOURCES.find((d) => d.id === 'us-fda-recalls')!;

  const afterSuccess = recordDataSourceSyncOutcome(
    fdaBase,
    {
      success: true,
      attempts: 2,
      recordCount: 8,
      insertedCount: 1,
      updatedCount: 1,
      deduplicatedCount: 5
    },
    '2026-10-29T03:00:00Z',
    30 * 60 * 1000
  );
  assert.equal(afterSuccess.health_status, 'HEALTHY');
  assert.equal(afterSuccess.is_stale, false);
  assert.equal(afterSuccess.last_success_at, '2026-10-29T03:00:00Z');
  assert.equal(afterSuccess.last_retry_count, 1);
  assert.equal(afterSuccess.deduplicated_count, 5);
  assert.equal(afterSuccess.updated_notice_count, 1);

  const evaluatedAfter45Min = evaluateDataSourceFreshness(
    afterSuccess,
    '2026-10-29T03:45:00Z',
    30 * 60 * 1000
  );
  assert.equal(evaluatedAfter45Min.is_stale, true);
  assert.equal(evaluatedAfter45Min.health_status, 'STALE');

  const afterFailure = recordDataSourceSyncOutcome(
    afterSuccess,
    {
      success: false,
      attempts: 3,
      recordCount: 8,
      errorLogs: ['HTTP 503 Service Unavailable'],
      errorMessage: 'HTTP 503 Service Unavailable'
    },
    '2026-10-29T03:10:00Z',
    30 * 60 * 1000
  );
  assert.equal(afterFailure.last_failure_at, '2026-10-29T03:10:00Z');
  assert.equal(afterFailure.last_success_at, '2026-10-29T03:00:00Z');
  assert.equal(afterFailure.health_status, 'DEGRADED');
  assert.equal(afterFailure.is_stale, true);
  assert.equal(afterFailure.consecutive_failures, 1);
  assert.equal(afterFailure.last_retry_count, 2);

  let scheduledCalls = 0;
  const testScheduler = new OfficialSyncScheduler(
    async () => {
      scheduledCalls++;
      return [
        {
          id: 'us-fda-recalls',
          status: 'SUCCESS',
          attempts: 1,
          insertedCount: 0,
          updatedCount: 0,
          deduplicatedCount: 4,
          message: 'Scheduled sync ok'
        }
      ];
    },
    {
      enabled: true,
      intervalMs: 2000,
      freshnessThresholdMs: 5000,
      maxRetries: 2,
      retryBaseDelayMs: 10
    }
  );

  await testScheduler.triggerSync('MANUAL_UI');
  const statusAfterManual = testScheduler.getStatus();
  assert.equal(statusAfterManual.runCount, 1);
  assert.equal(statusAfterManual.recentRuns[0].trigger, 'MANUAL_UI');
  assert.equal(scheduledCalls, 1);
  testScheduler.stop();
});

test('14. 中国大陆及跨境官方来源配置与演示数据严格隔离验证', () => {
  // 验证 SAMR、食品安全抽检司、海关总署进出口食品安全局 (GACC)、省市监管部门、乳企中国大陆官网 5 类中国大陆数据源配置 + 香港食安中心 (CFS)
  const cnSources = INITIAL_DATA_SOURCES.filter((d) => d.country_or_market === 'CN');
  assert.ok(cnSources.length >= 5, 'Should have at least 5 CN official platforms');
  const samrNational = cnSources.find((d) => d.id === 'cn-samr-national')!;
  assert.equal(samrNational.official_url, 'https://www.samr.gov.cn/');
  assert.equal(samrNational.has_automated_api, false, 'SAMR must not claim an automated API');

  const gaccCustoms = cnSources.find((d) => d.id === 'cn-gacc-import-food')!;
  assert.equal(gaccCustoms.official_url, 'https://jckspj.customs.gov.cn/');
  assert.equal(gaccCustoms.is_phase_one_active, true);

  const hkCfs = INITIAL_DATA_SOURCES.find((d) => d.id === 'hk-cfs-alerts')!;
  assert.equal(hkCfs.country_or_market, 'HK');
  assert.equal(hkCfs.is_phase_one_active, true);

  // 验证 DEMO_MAINLAND_CHINA_RECORDS 全部显式标注 is_demo_record: true 与“演示数据”，且不混入 INITIAL_RECALL_RECORDS
  assert.equal(DEMO_MAINLAND_CHINA_RECORDS.length, 3);
  for (const demoRec of DEMO_MAINLAND_CHINA_RECORDS) {
    assert.equal(demoRec.is_demo_record, true);
    assert.ok(demoRec.original_title.includes('演示数据'));
    assert.ok(demoRec.translated_summary.includes('演示数据'));
    assert.ok(demoRec.source_url.startsWith('https://'));
    assert.ok(demoRec.source_published_at.length >= 10);
    assert.ok(demoRec.last_checked_at.length >= 10);
  }
});

test('15. 中国大陆市场 8 项专项规则测试：精确命中、海外召回防误判、批次/规格歧义转人工核验、不同段数区分、OCR“未能识别”拦截', () => {
  const combinedRecords = [...INITIAL_RECALL_RECORDS, ...DEMO_MAINLAND_CHINA_RECORDS];

  for (const tc of MAINLAND_CHINA_DEMO_TEST_CASES) {
    const res = evaluateRecallCheck(tc.input, combinedRecords, INITIAL_DATA_SOURCES, {
      simulateSourceUnavailable: tc.simulateSourceUnavailable,
      simulateStaleData: tc.simulateStaleData
    });

    assert.equal(
      res.status,
      tc.expectedStatus,
      `Mainland China test case ${tc.id} expected ${tc.expectedStatus} but got ${res.status}`
    );

    // 验证禁止出现“100%安全”“绝对放心”“AI认证安全”
    const serialized = JSON.stringify(res);
    assert.equal(serialized.includes('100%安全'), false);
    assert.equal(serialized.includes('绝对放心'), false);
    assert.equal(serialized.includes('AI认证安全'), false);
  }

  // 专项断言 15a：进口品牌在海外发生召回（如 Aptamil 英国批次 2026-10-31），在中国大陆查询时绝不能直接判为 FOUND_MATCH
  const tcOverseas = MAINLAND_CHINA_DEMO_TEST_CASES.find(
    (c) => c.id === 'CN-DEMO-TC-02-OVERSEAS-BRAND-IN-CN'
  )!;
  const resOverseas = evaluateRecallCheck(tcOverseas.input, combinedRecords, INITIAL_DATA_SOURCES);
  assert.equal(resOverseas.status, 'POSSIBLE_MATCH');
  assert.ok(resOverseas.statusTitle.includes('存在相关公告，需要进一步核对'));
  assert.ok(resOverseas.whyExplanation.some((r) => r.includes('海外召回防误判规则')));

  // 专项断言 15b：公告中的批次号、日期格式或产品规格存在歧义 (CN-DEMO-PROV-GD-2026-02)，强制转为人工核验 POSSIBLE_MATCH
  const tcAmbiguity = MAINLAND_CHINA_DEMO_TEST_CASES.find(
    (c) => c.id === 'CN-DEMO-TC-03-AMBIGUOUS-BATCH-SPEC'
  )!;
  const resAmbiguity = evaluateRecallCheck(tcAmbiguity.input, combinedRecords, INITIAL_DATA_SOURCES);
  assert.equal(resAmbiguity.status, 'POSSIBLE_MATCH');
  assert.equal(resAmbiguity.matchedRecords[0].batchMatched, 'AMBIGUOUS_FORMAT');
  assert.ok(resAmbiguity.whyExplanation.some((r) => r.includes('强制转人工核验')));

  // 专项断言 15c：包装照片 OCR 含“未能识别”字段未修正 -> CHECK_INCOMPLETE（本次无法完成核验）
  const tcOcrUnrec = MAINLAND_CHINA_DEMO_TEST_CASES.find(
    (c) => c.id === 'CN-DEMO-TC-07-OCR-UNRECOGNIZED-BLOCK'
  )!;
  const resOcrUnrec = evaluateRecallCheck(tcOcrUnrec.input, combinedRecords, INITIAL_DATA_SOURCES);
  assert.equal(resOcrUnrec.status, 'CHECK_INCOMPLETE');
  assert.ok(resOcrUnrec.statusTitle.includes('本次无法完成核验'));
});

test('16. 首页单一搜索框解析器 (parseUnifiedSearchQuery)：支持品牌、产品名称、批次号及组合输入并准确触发四类结果状态', () => {
  const combinedRecords = [...INITIAL_RECALL_RECORDS, ...DEMO_MAINLAND_CHINA_RECORDS];

  // 1) 输入品牌+命中批次 -> 直接跳过确认页并命中 FOUND_MATCH
  const parsedHit = parseUnifiedSearchQuery('星护贝 CN20260315A01', combinedRecords);
  assert.equal(parsedHit.needsConfirmation, false);
  const resHit = evaluateRecallCheck(parsedHit.input, combinedRecords, INITIAL_DATA_SOURCES);
  assert.equal(resHit.status, 'FOUND_MATCH');

  // 2) 仅输入已知召回批次号 -> 自动匹配对应记录并命中 FOUND_MATCH
  const parsedBatchOnlyHit = parseUnifiedSearchQuery('408125075E14F2', combinedRecords);
  assert.equal(parsedBatchOnlyHit.needsConfirmation, false);
  const resBatchOnlyHit = evaluateRecallCheck(
    parsedBatchOnlyHit.input,
    combinedRecords,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resBatchOnlyHit.status, 'FOUND_MATCH');

  // 3) 仅输入存在相关召回记录的品牌（无批次号） -> POSSIBLE_MATCH
  const parsedPossible = parseUnifiedSearchQuery('爱他美', combinedRecords);
  assert.equal(parsedPossible.needsConfirmation, false);
  const resPossible = evaluateRecallCheck(
    parsedPossible.input,
    combinedRecords,
    INITIAL_DATA_SOURCES
  );
  assert.equal(resPossible.status, 'POSSIBLE_MATCH');

  // 4) 输入常规无召回品牌与批次 -> NO_MATCH_FOUND
  const parsedSafe = parseUnifiedSearchQuery('飞鹤 星飞帆 20260512FH01', combinedRecords);
  assert.equal(parsedSafe.needsConfirmation, false);
  const resSafe = evaluateRecallCheck(parsedSafe.input, combinedRecords, INITIAL_DATA_SOURCES);
  assert.equal(resSafe.status, 'NO_MATCH_FOUND');

  // 5) 仅输入未知的孤立批次号（缺失品牌与产品名） -> needsConfirmation = true
  const parsedUnknownBatch = parseUnifiedSearchQuery('LOT999888777', combinedRecords);
  assert.equal(parsedUnknownBatch.needsConfirmation, true);
});

test('17. 渐进式奶粉品牌目录（品牌 -> 版本/国家 -> 系列 -> 段位）结构、无虚拟 DEMO 数据、上级变更重置与段数精确约束验证', () => {
  // 验证目录条目全部为真实品牌与规格，不含任何虚拟 DEMO 条目
  assert.ok(PRODUCT_CATALOG_ENTRIES.length >= 25);
  for (const item of PRODUCT_CATALOG_ENTRIES) {
    assert.ok(item.brand_id);
    assert.ok(item.brand_name);
    assert.ok(Array.isArray(item.aliases) && item.aliases.length >= 1);
    assert.ok(item.stage);
    assert.ok(item.sku_id);
    assert.ok(item.sku_name);
    assert.ok(item.specification);
    assert.ok(item.market);
    assert.ok(item.source_url.startsWith('https://'));
    assert.ok(item.last_verified_at.length >= 10);
    assert.equal(item.is_demo, false, 'Catalog must not contain virtual DEMO entries');
    assert.ok(
      item.verification_status === 'PUBLIC_CATALOG_CURATED' ||
        item.verification_status === 'VERIFIED_REGULATORY_NOTICE'
    );
  }

  // 场景 1：选择品牌后，返回对应的国家/地区版本（marketVersions）及产品系列
  // 例如：爱他美 (brand_aptamil) 全面覆盖 中国大陆版 (国行)、英国版 (UK)、德国/欧洲版 (DE)、中国香港版 (HK)、澳新本土版 (AU/NZ) 5 个国家/地区版本
  const aptamilCascade = getCascadingCatalogOptions({ brandId: 'brand_aptamil' });
  assert.ok(aptamilCascade.selectedBrand);
  assert.equal(aptamilCascade.marketVersions.length, 5);
  assert.equal(aptamilCascade.productLines.length, 9);

  // 选择“英国版 (UK)” (sub_aptamil_uk) 后，产品系列仅显示英国版 Aptamil First Infant Formula
  const aptamilUkVersionCascade = getCascadingCatalogOptions({
    brandId: 'brand_aptamil',
    subBrandId: 'sub_aptamil_uk'
  });
  assert.equal(aptamilUkVersionCascade.productLines.length, 1);
  assert.equal(
    aptamilUkVersionCascade.productLines[0].product_line_id,
    'pl_aptamil_uk_first'
  );

  // 场景 1b：a2 (brand_a2) 全面覆盖 中国大陆版 (sub_a2_cn: a2 至初/至臻)、香港版 (sub_a2_hk)、澳新原装版 (sub_a2_au_nz) 与 美国版 (sub_a2_us)
  const a2Cascade = getCascadingCatalogOptions({ brandId: 'brand_a2' });
  assert.equal(a2Cascade.marketVersions.length, 4);
  const a2CnVersion = getCascadingCatalogOptions({
    brandId: 'brand_a2',
    subBrandId: 'sub_a2_cn'
  });
  assert.equal(a2CnVersion.productLines.length, 2);
  assert.equal(a2CnVersion.productLines[0].product_line_id, 'pl_a2_zhichu_cn');

  // 场景 2：修改品牌后，若传入旧品牌的版本或产品系列 ID，自动失效/重置，不会混入新品牌
  const switchedToAptamilWithOldFeiheIds = getCascadingCatalogOptions({
    brandId: 'brand_aptamil',
    subBrandId: 'sub_feihe_xingfeifan',
    productLineId: 'pl_feihe_zhuorui',
    stage: '4段'
  });
  assert.equal(
    switchedToAptamilWithOldFeiheIds.productLines.some(
      (p) => p.product_line_id === 'pl_feihe_zhuorui'
    ),
    false
  );
  assert.equal(switchedToAptamilWithOldFeiheIds.skus.length, 0);

  // 场景 3：选择产品系列后，段位只显示该系列实际存在的段位
  // 例如：美赞臣美国版 Nutramigen (pl_mj_nutramigen_us) 仅存在 ['特医配方']，不存在 1段/2段/3段
  const mjNutramigenUsCascade = getCascadingCatalogOptions({
    brandId: 'brand_meadjohnson',
    subBrandId: 'sub_mj_enfamil',
    productLineId: 'pl_mj_nutramigen_us'
  });
  assert.deepEqual(
    mjNutramigenUsCascade.stages.map((s) => s.stage),
    ['特医配方']
  );

  // 英国版 Aptamil (pl_aptamil_uk_first) 完整覆盖 ['1段', '2段', '3段', '4段', '特医配方']
  const aptamilUkCascade = getCascadingCatalogOptions({
    brandId: 'brand_aptamil',
    subBrandId: 'sub_aptamil_uk',
    productLineId: 'pl_aptamil_uk_first'
  });
  assert.deepEqual(
    aptamilUkCascade.stages.map((s) => s.stage),
    ['1段', '2段', '3段', '4段', '特医配方']
  );

  // 部分品牌无独立多系列（如必慧 ByHeart：skipsProductLine = true）
  const byheartCascade = getCascadingCatalogOptions({ brandId: 'brand_byheart' });
  assert.equal(byheartCascade.skipsProductLine, true);
  assert.deepEqual(
    byheartCascade.stages.map((s) => s.stage),
    ['1段']
  );

  // 验证品牌别名精确识别（不依赖模糊子串猜测）及市面常见主流品牌（飞鹤、君乐宝、贝因美、伊利、佳贝艾特、蒙牛瑞哺恩、完达山、喜宝）完整收录
  const aliasMatch1 = findCatalogBrandByExactOrAlias('达能爱他美');
  assert.equal(aliasMatch1?.brand_id, 'brand_aptamil');
  const aliasMatch2 = findCatalogBrandByExactOrAlias('Nutramigen');
  assert.equal(aliasMatch2?.brand_id, 'brand_meadjohnson');
  const aliasMatch3 = findCatalogBrandByExactOrAlias('喜康宝贝添');
  assert.equal(aliasMatch3?.brand_id, 'brand_abbott');
  assert.equal(findCatalogBrandByExactOrAlias('飞鹤')?.brand_id, 'brand_feihe');
  assert.equal(findCatalogBrandByExactOrAlias('君乐宝')?.brand_id, 'brand_junlebao');
  assert.equal(findCatalogBrandByExactOrAlias('贝因美')?.brand_id, 'brand_beingmate');
  assert.equal(findCatalogBrandByExactOrAlias('伊利')?.brand_id, 'brand_yili');
  assert.equal(findCatalogBrandByExactOrAlias('佳贝艾特')?.brand_id, 'brand_kabrita');
  assert.equal(findCatalogBrandByExactOrAlias('蒙牛瑞哺恩')?.brand_id, 'brand_mengniu');
  assert.equal(findCatalogBrandByExactOrAlias('完达山')?.brand_id, 'brand_wandashan');
  assert.equal(findCatalogBrandByExactOrAlias('喜宝')?.brand_id, 'brand_hipp');

  // 验证单一版本品牌（如君乐宝、贝因美、伊利金领冠、飞鹤）自动跳过版本选择步骤 (skipsVersionStep = true)，无需传 subBrandId 即可直达产品系列选择
  const jlbCascade = getCascadingCatalogOptions({
    brandId: 'brand_junlebao'
  });
  assert.equal(jlbCascade.skipsVersionStep, true);
  assert.equal(jlbCascade.autoSelectedVersionId, 'sub_jlb_cn');
  assert.equal(jlbCascade.productLines.length, 4);

  const beingmateCascade = getCascadingCatalogOptions({
    brandId: 'brand_beingmate'
  });
  assert.equal(beingmateCascade.skipsVersionStep, true);
  assert.equal(beingmateCascade.autoSelectedVersionId, 'sub_beingmate_cn');
  assert.equal(beingmateCascade.productLines.length, 4);

  const yiliCascade = getCascadingCatalogOptions({
    brandId: 'brand_yili'
  });
  assert.equal(yiliCascade.skipsVersionStep, true);
  assert.equal(yiliCascade.autoSelectedVersionId, 'sub_yili_jinlingguan');
  assert.equal(yiliCascade.productLines.length, 7);

  // 而多版本品牌（如爱他美、喜宝、合生元）skipsVersionStep 为 false，需先选择国家/地区版本
  assert.equal(aptamilCascade.skipsVersionStep, false);
  assert.equal(aptamilCascade.autoSelectedVersionId, null);

  const aliasNoFuzzyGuess = findCatalogBrandByExactOrAlias('爱他美山羊奶未知品牌');
  assert.equal(aliasNoFuzzyGuess, null);
});

test('18. 首页「最新召回记录」权威数据默认排除 DEMO、按品牌/国家版本/系列/段位实时联动过滤及「产品范围待核实」防漏检规则验证', () => {
  // 默认情况下（includeDemo 未开启），仅返回全部 8 条权威监管召回记录，绝不混入 DEMO 数据，且按发布日期倒序排列
  const combinedRecords = [...INITIAL_RECALL_RECORDS, ...DEMO_MAINLAND_CHINA_RECORDS];
  const authoritativeLatest = filterLatestRecallRecords(combinedRecords, {});
  assert.equal(authoritativeLatest.length, INITIAL_RECALL_RECORDS.length);
  for (let i = 0; i < authoritativeLatest.length; i++) {
    assert.equal(authoritativeLatest[i].record.is_demo_record, false);
    if (i > 0) {
      const prevDate =
        authoritativeLatest[i - 1].record.announcement_date ||
        authoritativeLatest[i - 1].record.source_published_at;
      const currDate =
        authoritativeLatest[i].record.announcement_date ||
        authoritativeLatest[i].record.source_published_at;
      assert.ok(
        prevDate.localeCompare(currDate) >= 0,
        `Expected descending announcement_date order: ${prevDate} >= ${currDate}`
      );
    }
  }

  // 场景 4：选择品牌“爱他美 (brand_aptamil)”后，仅筛选出爱他美相关召回记录 (UK-FSA-PRIN-07-2026、CFS-HK-2026-611 与 UK-FSA-PRIN-03-2026)
  const aptamilRecalls = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_aptamil'
  });
  assert.equal(aptamilRecalls.length, 3);
  assert.equal(aptamilRecalls[0].record.recall_id, 'UK-FSA-PRIN-07-2026');
  assert.equal(aptamilRecalls[1].record.recall_id, 'CFS-HK-2026-611');
  assert.equal(aptamilRecalls[2].record.recall_id, 'UK-FSA-PRIN-03-2026');

  // 场景 4b：选择品牌“伊利金领冠 (brand_yili)”后，筛选出香港食安中心 2026_618 食物警报（金领冠珍护铂金阶段3奶粉 批次 7P7ID2338）
  const yiliRecalls = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_yili'
  });
  assert.equal(yiliRecalls.length, 1);
  assert.equal(yiliRecalls[0].record.recall_id, 'CFS-HK-2026-618');
  assert.equal(
    yiliRecalls[0].record.source_url,
    'https://www.cfs.gov.hk/sc_chi/whatsnew/whatsnew_fa/2026_618.html'
  );

  // 场景 5：选择品牌“美赞臣 (brand_meadjohnson)”显示 2 条记录（美版与英版 Nutramigen）；进一步选美国版系列后缩小为 1 条
  const mjAllRecalls = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_meadjohnson'
  });
  assert.equal(mjAllRecalls.length, 2);

  const mjUsSeriesRecalls = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_meadjohnson',
    productLineId: 'pl_mj_nutramigen_us'
  });
  assert.equal(mjUsSeriesRecalls.length, 1);
  assert.equal(mjUsSeriesRecalls[0].record.recall_id, 'FDA-F-0809-2024');

  // 场景 5b：选择品牌“雅培 (brand_abbott)” + 中国大陆版 (sub_abbott_cn)，匹配海关总署/市场监管总局关于喜康宝贝添及 Similac 的官方公告
  const abbottCnRecalls = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_abbott',
    subBrandId: 'sub_abbott_cn'
  });
  assert.equal(abbottCnRecalls.length, 1);
  assert.equal(abbottCnRecalls[0].record.recall_id, 'FDA-ABBOTT-STURGIS-2022');

  // 场景 6：当某条召回公告未枚举全部单罐批号或未限定具体段位时（如必慧 ByHeart FDA-H-0249-2026），保留并标记 scopeNeedsVerification = true（「产品范围待核实」）
  const byheartStage1Recalls = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_byheart',
    stage: '1段'
  });
  assert.equal(byheartStage1Recalls.length, 1);
  assert.equal(byheartStage1Recalls[0].record.recall_id, 'FDA-H-0249-2026');
  assert.equal(byheartStage1Recalls[0].scopeNeedsVerification, true);
});

test('19. 目录级联选择提交召回核验：精确批次命中 FOUND_MATCH vs 仅选品牌不填批次返回 POSSIBLE_MATCH / NO_MATCH_FOUND', () => {
  // 场景 9：选择具体品牌、系列、段位并输入命中批次时，显示明确召回警告 (FOUND_MATCH)
  const hitResult = evaluateRecallCheck(
    {
      brand: 'Nara Organics',
      productName: 'Nara Organics Whole Milk Organic Infant Formula 24.7 oz (700g)',
      ageStage: '1段（美版 0—12月龄）',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '408125075E14F2',
      packageSize: '24.7 oz (700g)',
      brandId: 'brand_nara',
      productLineId: 'pl_nara_whole_milk',
      skuId: 'sku_nara_whole_milk_700g'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(hitResult.status, 'FOUND_MATCH');

  // 场景 10a：只选择有召回记录的品牌（如 Nara Organics 或 爱他美），但未输入批次号时，绝不误判为 FOUND_MATCH，而是返回 POSSIBLE_MATCH
  const brandOnlyWithRecall = evaluateRecallCheck(
    {
      brand: 'Nara Organics',
      productName: 'Nara Organics Whole Milk Organic Infant Formula',
      ageStage: '1段',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '',
      brandId: 'brand_nara'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(brandOnlyWithRecall.status, 'POSSIBLE_MATCH');
  assert.notEqual(brandOnlyWithRecall.status, 'FOUND_MATCH');

  // 场景 10b：只选择无召回记录的品牌（如 飞鹤 Feihe），未输入批次号时，返回 NO_MATCH_FOUND
  const brandOnlyNoRecall = evaluateRecallCheck(
    {
      brand: '飞鹤',
      productName: '飞鹤 星飞帆卓睿 1段',
      ageStage: '1段（0—6月龄）',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'CN',
      batchNumber: '',
      brandId: 'brand_feihe',
      productLineId: 'pl_feihe_zhuorui'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(brandOnlyNoRecall.status, 'NO_MATCH_FOUND');
});

test('20. P0 四步瀑布流规则引擎：号段区间 (BATCH_RANGE)、多条件特征正则+保质期联合校验 (REGEX_MULTI)、时间窗召回 (DATE_WINDOW)、形近字容错 (0↔O/1↔I/2↔Z)、跨渠道同名串味拦截与官方白名单定心丸', () => {
  // 1) BATCH_RANGE：嘉宝 Gerber 连续号段 300357651Z - 301557652Z 内未单独枚举的中间批次 300657651Z 命中 FOUND_MATCH
  const gerberRangeHit = evaluateRecallCheck(
    {
      brand: 'Gerber',
      productName: 'Gerber Good Start SootheProTM Powdered Infant Formula',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'US',
      batchNumber: '300657651Z',
      packageSize: '12.4 oz (352g)',
      brandId: 'brand_gerber',
      productLineId: 'pl_gerber_soothepro'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(gerberRangeHit.status, 'FOUND_MATCH');
  assert.equal(gerberRangeHit.matchedRecords[0].batchMatched, 'BATCH_RANGE_HIT');

  // 2) REGEX_MULTI + 保质期阈值联合校验：雅培 Abbott Sturgis 批次 27999K800（前两位 22-37 且含 K8）
  // 2a) 保质期为 2022-09-01 (>= 2022-04-01) -> 命中 FOUND_MATCH (REGEX_RULE_HIT)
  const abbottRegexHit = evaluateRecallCheck(
    {
      brand: 'Abbott',
      productName: 'Similac, Alimentum, EleCare, and Similac Human Milk Fortifier (喜康宝贝添)',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'CN',
      batchNumber: '27999K800',
      bestBeforeDate: '2022-09-01',
      brandId: 'brand_abbott',
      productLineId: 'pl_abbott_hfm_cn'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(abbottRegexHit.status, 'FOUND_MATCH');
  assert.equal(abbottRegexHit.matchedRecords[0].batchMatched, 'REGEX_RULE_HIT');

  // 2b) 相同批次特征 27999K800，但保质期为 2022-02-01 (早于 2022-04-01 阈值) -> 不命中该正则规则
  const abbottRegexExcludedByExpiry = evaluateRecallCheck(
    {
      brand: 'Abbott',
      productName: 'Similac, Alimentum, EleCare, and Similac Human Milk Fortifier (喜康宝贝添)',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'CN',
      batchNumber: '27999K800',
      bestBeforeDate: '2022-02-01',
      brandId: 'brand_abbott',
      productLineId: 'pl_abbott_hfm_cn'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.notEqual(abbottRegexExcludedByExpiry.status, 'FOUND_MATCH');

  // 3) DATE_WINDOW：2026-02-06 英国 FSA 达能爱他美最佳食用期时间窗 [2026-06-10 至 2027-01-25]
  const ukAptamilDateWindowHit = evaluateRecallCheck(
    {
      brand: 'Aptamil',
      productName: 'Aptamil First Infant Milk & Follow On Milk / Cow & Gate First Infant Milk (15 Products)',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'UK',
      batchNumber: '',
      bestBeforeDate: '2026-09-15',
      packageSize: '800g',
      brandId: 'brand_aptamil',
      productLineId: 'pl_aptamil_uk_first'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(ukAptamilDateWindowHit.status, 'FOUND_MATCH');
  assert.equal(ukAptamilDateWindowHit.matchedRecords[0].batchMatched, 'DATE_WINDOW_HIT');

  // 4) 形近字容错拦截 (0↔O, 1↔I/L, 2↔Z)：用户输入 5155O742FI（把 51550742F1 中的 0 输成 O、1 输成 I）
  assert.equal(toLookalikeSkeleton('5155O742FI'), toLookalikeSkeleton('51550742F1'));
  const lookalikeRes = evaluateRecallCheck(
    {
      brand: '雀巢',
      productName: '雀巢力多精 / 铂初能恩 / 舒宜能恩 / 惠氏膳儿加 / 跨境 BEBA 与启赋特定批次',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'CN',
      batchNumber: '5155O742FI',
      brandId: 'brand_nestle',
      productLineId: 'pl_nestle_beba_de'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(lookalikeRes.status, 'POSSIBLE_MATCH');
  assert.equal(lookalikeRes.matchedRecords[0].batchMatched, 'LOOKALIKE_WARNING');
  assert.ok(lookalikeRes.lookalikeBatchWarning?.includes('形近字'));

  // 5) 跨渠道同名串味拦截：用户选择了“国行版爱他美卓傲 (pl_aptamil_cn_zhuoao)”，却输入了英国召回批次 2026-10-31
  const crossChannelRes = evaluateRecallCheck(
    {
      brand: '爱他美',
      productName: '爱他美 卓傲 1段 800g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'CN',
      batchNumber: '2026-10-31',
      packageSize: '800g',
      brandId: 'brand_aptamil',
      productLineId: 'pl_aptamil_cn_zhuoao'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(crossChannelRes.status, 'POSSIBLE_MATCH');
  assert.ok(crossChannelRes.crossChannelBatchWarning?.includes('碰撞预警'));

  // 6) 官方白名单定心丸：用户查询国行版爱他美卓傲 + 正常批次 20260808CN -> NO_MATCH_FOUND 且附带 whitelistReassurance
  const whitelistSafeRes = evaluateRecallCheck(
    {
      brand: '爱他美',
      productName: '爱他美 卓傲 1段 800g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'CN',
      batchNumber: '20260808CN',
      packageSize: '800g',
      brandId: 'brand_aptamil',
      productLineId: 'pl_aptamil_cn_zhuoao'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(whitelistSafeRes.status, 'NO_MATCH_FOUND');
  assert.ok(whitelistSafeRes.whitelistReassurance);
  assert.ok(whitelistSafeRes.whitelistReassurance?.title.includes('达能'));
  assert.equal(JSON.stringify(whitelistSafeRes).includes('毒奶粉'), false);
});

test('21. P1 条形码 / GTIN 解析与版本/系列/段位自动锁定测试', () => {
  // 1. 条形码清洗测试 (移除空格、破折号)
  assert.equal(cleanBarcode('400-8976-022320'), '4008976022320');
  assert.equal(cleanBarcode(' 6901234567890 '), '6901234567890');

  // 2. 国家前缀自动推导 (GS1 规则)
  assert.equal(inferMarketFromBarcodePrefix('4008976022320')?.market, 'EU');
  assert.equal(inferMarketFromBarcodePrefix('6901234567890')?.market, 'CN');
  assert.equal(inferMarketFromBarcodePrefix('3501234567890')?.market, 'EU');
  assert.equal(inferMarketFromBarcodePrefix('5001234567890')?.market, 'UK');
  assert.equal(inferMarketFromBarcodePrefix('9301234567890')?.market, 'AU');
  assert.equal(inferMarketFromBarcodePrefix('9401234567890')?.market, 'AU');
  assert.equal(inferMarketFromBarcodePrefix('001234567890')?.market, 'US');

  // 3. 真实商品条形码精确解析与目录锁定
  // 德国爱他美白金版 1段 (4008976022320)
  const aptamilRes = lookupBarcode('4008976022320');
  assert.equal(aptamilRes.found, true);
  assert.equal(aptamilRes.brand_id, 'brand_aptamil');
  assert.equal(aptamilRes.market, 'EU');
  assert.equal(aptamilRes.stage, '1段');
  assert.ok(aptamilRes.product_name?.includes('爱他美'));

  // 飞鹤星飞帆 1段 (6922711021811)
  const feiheRes = lookupBarcode('6922711021811');
  assert.equal(feiheRes.found, true);
  assert.equal(feiheRes.brand_id, 'brand_feihe');
  assert.equal(feiheRes.market, 'CN');
  assert.equal(feiheRes.stage, '1段');

  // 美赞臣 Enfamil (0300871214418)
  const meadRes = lookupBarcode('0300871214418');
  assert.equal(meadRes.found, true);
  assert.equal(meadRes.brand_id, 'brand_meadjohnson');
  assert.equal(meadRes.market, 'US');

  // 未收录条码：仍可依据 GS1 前缀提供版本推导建议
  const unrecordedGerman = lookupBarcode('4012345678901');
  assert.equal(unrecordedGerman.found, true);
  assert.equal(unrecordedGerman.market, 'EU');
  assert.ok(unrecordedGerman.notes?.includes('德国'));

  // 4. 首页单一搜索框解析器 (parseUnifiedSearchQuery) 直接输入条形码反查验证
  // 4a: 纯条码输入 -> 自动识别爱他美德版并跳过确认页
  const parsedBarcodeOnly = parseUnifiedSearchQuery('4008976022320', INITIAL_RECALL_RECORDS);
  assert.equal(parsedBarcodeOnly.needsConfirmation, false);
  assert.equal(parsedBarcodeOnly.input.brandId, 'brand_aptamil');
  assert.equal(parsedBarcodeOnly.input.countryOrMarket, 'EU');
  assert.equal(parsedBarcodeOnly.input.batchNumber, '');

  // 4b: 纯条码输入 -> 自动识别飞鹤国行版
  const parsedFeiheBarcode = parseUnifiedSearchQuery('6922711021811', INITIAL_RECALL_RECORDS);
  assert.equal(parsedFeiheBarcode.needsConfirmation, false);
  assert.equal(parsedFeiheBarcode.input.brandId, 'brand_feihe');
  assert.equal(parsedFeiheBarcode.input.countryOrMarket, 'CN');

  // 4c: 条码 + 罐底批次号组合输入 -> 自动绑定条码品牌与对应批次号
  const parsedBarcodeWithBatch = parseUnifiedSearchQuery('4008976022320 20261015LOT', INITIAL_RECALL_RECORDS);
  assert.equal(parsedBarcodeWithBatch.needsConfirmation, false);
  assert.equal(parsedBarcodeWithBatch.input.brandId, 'brand_aptamil');
  assert.equal(parsedBarcodeWithBatch.input.batchNumber, '20261015LOT');

  // 4d: 港版爱他美白金版 1段 900g 真实条码 (9418783008938) 快速识别验证
  const hkAptamilBarcodeRes = lookupBarcode('9418783008938');
  assert.equal(hkAptamilBarcodeRes.found, true);
  assert.equal(hkAptamilBarcodeRes.brand_id, 'brand_aptamil');
  assert.equal(hkAptamilBarcodeRes.sub_brand_id, 'sub_aptamil_hk');
  assert.equal(hkAptamilBarcodeRes.product_line_id, 'pl_aptamil_hk_platinum');
  assert.equal(hkAptamilBarcodeRes.stage, '1段');
  assert.equal(hkAptamilBarcodeRes.market, 'HK');
  assert.equal(hkAptamilBarcodeRes.specification, '900g/罐');
  assert.ok(hkAptamilBarcodeRes.product_name?.includes('港版白金爱他美') || hkAptamilBarcodeRes.product_name?.includes('Aptamil'));

  // 4e: 澳新 a2 Platinum 1段 400g 真实条码 (9421902960635) 及 942190296 厂商号段验证
  const a2SmallCanRes = lookupBarcode('9421902960635');
  assert.equal(a2SmallCanRes.found, true);
  assert.equal(a2SmallCanRes.brand_id, 'brand_a2');
  assert.equal(a2SmallCanRes.sub_brand_id, 'sub_a2_au_nz');
  assert.equal(a2SmallCanRes.product_line_id, 'pl_a2_platinum_au');
  assert.equal(a2SmallCanRes.stage, '1段');
  assert.equal(a2SmallCanRes.market, 'AU');

  // 4f: 喜宝 (4062300456648)、伊利金领冠珍护铂金 (6907992512894)、君乐宝 (6923463210010) 及同厂未收录新包装号段兜底验证
  const hippRes = lookupBarcode('4062300456648');
  assert.equal(hippRes.brand_id, 'brand_hipp');
  assert.equal(hippRes.market, 'EU');
  assert.equal(lookupBarcode('4062300999991').brand_id, 'brand_hipp');
  assert.equal(lookupBarcode('9421902969991').brand_id, 'brand_a2');
  assert.equal(lookupBarcode('6907992512894').brand_id, 'brand_yili');
  assert.equal(lookupBarcode('6923463999991').brand_id, 'brand_junlebao');

  // 4g: 美版 a2 Platinum 900g 召回涉事条码 (813267020335 / 0813267020335) 与多号段归一化识别验证
  const usA2Res = lookupBarcode('813267020335');
  assert.equal(usA2Res.found, true);
  assert.equal(usA2Res.brand_id, 'brand_a2');
  assert.equal(usA2Res.market, 'US');
  assert.ok(usA2Res.product_name?.includes('a2 Platinum'));
  // 前导 0 的 13 位 EAN 兼容匹配
  const usA2Ean13Res = lookupBarcode('0813267020335');
  assert.equal(usA2Ean13Res.found, true);
  assert.equal(usA2Ean13Res.brand_id, 'brand_a2');
  // 美版 a2 同厂未收录单品号段兜底 (81326702xxxx)
  assert.equal(lookupBarcode('813267029999').brand_id, 'brand_a2');
  // FDA 召回关联条码：Nara Organics (860006187408)、嘉宝 SoothePro (050000488247)、美版 Nutramigen (300871239418)
  assert.equal(lookupBarcode('860006187408').brand_id, 'brand_nara');
  assert.equal(lookupBarcode('050000488247').brand_id, 'brand_gerber');
  assert.equal(lookupBarcode('300871239418').brand_id, 'brand_meadjohnson');

  // 4h: 英国纽迪希亚 (Nutricia UK) 5051594 号段条码：英国爱他美 2段 800g (5051594006829) 与英国牛栏 1段 (5051594006874)
  const ukAptamilS2Res = lookupBarcode('5051594006829');
  assert.equal(ukAptamilS2Res.found, true);
  assert.equal(ukAptamilS2Res.brand_id, 'brand_aptamil');
  assert.equal(ukAptamilS2Res.sub_brand_id, 'sub_aptamil_uk');
  assert.equal(ukAptamilS2Res.stage, '2段');
  assert.equal(ukAptamilS2Res.market, 'UK');
  assert.ok(ukAptamilS2Res.product_name?.includes('Aptamil 2'));
  assert.equal(lookupBarcode('5051594006874').brand_id, 'brand_aptamil');
  assert.equal(lookupBarcode('5051594999999').brand_id, 'brand_aptamil');
});

test('22. P1 罐底喷码指引与 P2 官方追溯直达平台合规配置验证', () => {
  // 1. 各主要品牌的罐底专属喷码指引与点阵图测试
  const feiheGuide = getBatchGuideForBrand('brand_feihe');
  assert.equal(feiheGuide.brand_name, '飞鹤 (Feihe / 星飞帆)');
  assert.equal(feiheGuide.diagram_lines.length, 3);
  assert.ok(feiheGuide.diagram_lines[2].label.includes('批号'));
  assert.ok(feiheGuide.lookalike_warning.includes('批次号') || feiheGuide.lookalike_warning.includes('区分'));

  const frisoGuide = getBatchGuideForBrand('brand_friso');
  assert.ok(frisoGuide.batch_format_desc.includes('7位'));

  const aptamilGuide = getBatchGuideForBrand('brand_aptamil');
  assert.ok(aptamilGuide.date_format_desc.includes('日月年') || aptamilGuide.date_format_desc.includes('DD/MM'));

  // 默认降级指引
  const defaultGuide = getBatchGuideForBrand('unknown_brand');
  assert.ok(defaultGuide.diagram_lines.length > 0);

  // 2. P2 官方数据源直达追溯平台验证
  const miitPortal = INITIAL_DATA_SOURCES.find((d) => d.id === 'miit-tracking-portal')!;
  assert.ok(miitPortal.official_url.includes('gjzwfw.www.gov.cn'));
  assert.ok(miitPortal.name.includes('全国婴配乳粉追溯信息平台'));

  const tsspxxPortal = INITIAL_DATA_SOURCES.find((d) => d.id === 'tsspxx-samr-portal')!;
  assert.ok(tsspxxPortal.official_url.includes('tsspxx.gsxt.gov.cn'));
  assert.ok(tsspxxPortal.name.includes('特殊食品信息查询平台'));

  // 3. 全局合规用语：严禁出现恶意营销词汇“毒奶粉”
  for (const guide of Object.values(BRAND_BATCH_GUIDES)) {
    assert.equal(JSON.stringify(guide).includes('毒奶粉'), false);
  }
});

test('23. P0 国内在售品牌扩展（雅士利/光明/太子乐/安满/圣元/三元/宜品/蓝胖子/德运/安佳）与全年龄段跨品类严格隔离验证', () => {
  // 1. 验证新增国内在售品牌与全年龄段成人/孕妇品牌在目录树中的完整收录与别名识别
  assert.equal(findCatalogBrandByExactOrAlias('雅士利')?.brand_id, 'brand_yashili');
  assert.equal(findCatalogBrandByExactOrAlias('光明')?.brand_id, 'brand_bright');
  assert.equal(findCatalogBrandByExactOrAlias('光明致优')?.brand_id, 'brand_bright');
  assert.equal(findCatalogBrandByExactOrAlias('太子乐')?.brand_id, 'brand_taizile');
  assert.equal(findCatalogBrandByExactOrAlias('安满')?.brand_id, 'brand_anmum');
  assert.equal(findCatalogBrandByExactOrAlias('安满智孕宝')?.brand_id, 'brand_anmum');
  assert.equal(findCatalogBrandByExactOrAlias('圣元')?.brand_id, 'brand_synutra');
  assert.equal(findCatalogBrandByExactOrAlias('三元')?.brand_id, 'brand_sanyuan');
  assert.equal(findCatalogBrandByExactOrAlias('宜品')?.brand_id, 'brand_yipin');
  assert.equal(findCatalogBrandByExactOrAlias('蓝胖子')?.brand_id, 'brand_maxigenes');
  assert.equal(findCatalogBrandByExactOrAlias('德运')?.brand_id, 'brand_devondale');
  assert.equal(findCatalogBrandByExactOrAlias('安佳')?.brand_id, 'brand_anchor');

  // 2. 验证品牌的 target_groups 适用人群自动聚合（如安满同时覆盖 MATERNAL 与 INFANT_TODDLER；飞鹤覆盖 INFANT_TODDLER、CHILD_GROWTH、SENIOR_HEALTH、MATERNAL）
  const anmumCascade = getCascadingCatalogOptions({ brandId: 'brand_anmum' });
  assert.ok(anmumCascade.selectedBrand?.target_groups?.includes('MATERNAL'));
  assert.ok(anmumCascade.selectedBrand?.target_groups?.includes('INFANT_TODDLER'));

  const feiheCascade = getCascadingCatalogOptions({ brandId: 'brand_feihe' });
  assert.ok(feiheCascade.selectedBrand?.target_groups?.includes('SENIOR_HEALTH'));
  assert.ok(feiheCascade.selectedBrand?.target_groups?.includes('MATERNAL'));

  const maxigenesCascade = getCascadingCatalogOptions({ brandId: 'brand_maxigenes' });
  assert.deepEqual(maxigenesCascade.selectedBrand?.target_groups, ['ADULT_FAMILY']);
  assert.deepEqual(
    maxigenesCascade.stages.map((s) => s.stage),
    ['成人全脂', '成人脱脂']
  );

  // 3. 跨品类严格隔离核心红线测试：
  // 3a) 查询“雀巢怡养中老年高钙多维调制乳粉”（雀巢名下有婴幼儿配方奶粉召回记录），未输入婴儿召回批次时，必须直接返回 NO_MATCH_FOUND（绝不误报婴儿奶粉召回），且包含 GB 19644 说明
  const nestleSeniorSafeRes = evaluateRecallCheck(
    {
      brand: '雀巢',
      productName: '雀巢怡养中老年高钙多维调制乳粉 850g',
      ageStage: '中老年配方',
      productType: 'ADULT_MILK_POWDER',
      countryOrMarket: 'CN',
      batchNumber: '20260918CY01',
      brandId: 'brand_nestle',
      productLineId: 'pl_nestle_yiyang',
      skuId: 'sku_nestle_yiyang_850g'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(nestleSeniorSafeRes.status, 'NO_MATCH_FOUND');
  assert.equal(nestleSeniorSafeRes.matchedRecords.length, 0);
  assert.ok(
    nestleSeniorSafeRes.whyExplanation.some((w) => w.includes('GB 19644') && w.includes('独立隔离'))
  );

  // 3b) 查询“安满智孕宝孕产妇配方调制乳粉” -> 返回 NO_MATCH_FOUND 且包含 GB 31601 孕产妇营养标准说明
  const anmumMaternalSafeRes = evaluateRecallCheck(
    {
      brand: '安满',
      productName: '安满智孕宝孕产妇配方调制乳粉 800g',
      ageStage: '孕产妇配方',
      productType: 'ADULT_MILK_POWDER',
      countryOrMarket: 'CN',
      batchNumber: '20261001NZ',
      brandId: 'brand_anmum',
      productLineId: 'pl_anmum_zhiyunbao',
      skuId: 'sku_anmum_zhiyunbao_800g'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(anmumMaternalSafeRes.status, 'NO_MATCH_FOUND');
  assert.ok(
    anmumMaternalSafeRes.whyExplanation.some((w) => w.includes('GB 31601') && w.includes('孕产妇'))
  );

  // 3c) 极端跨品类批号碰撞测试：用户选择了“雀巢怡养中老年奶粉”，却故意输入了雀巢婴儿奶粉召回批次 51550742F1 -> 强制拦截 FOUND_MATCH，降级为 POSSIBLE_MATCH 并提示跨品类严格隔离
  const crossCategoryBatchCollision = evaluateRecallCheck(
    {
      brand: '雀巢',
      productName: '雀巢怡养中老年高钙多维调制乳粉 850g',
      ageStage: '中老年配方',
      productType: 'ADULT_MILK_POWDER',
      countryOrMarket: 'CN',
      batchNumber: '51550742F1',
      brandId: 'brand_nestle',
      productLineId: 'pl_nestle_yiyang'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(crossCategoryBatchCollision.status, 'POSSIBLE_MATCH');
  assert.notEqual(crossCategoryBatchCollision.status, 'FOUND_MATCH');
  assert.ok(
    crossCategoryBatchCollision.whyExplanation.some((w) => w.includes('跨品类严格隔离提示'))
  );

  // 4. 统一搜索框对新品牌与成人/孕妇奶粉的智能解析验证
  const parsedAnmum = parseUnifiedSearchQuery('安满 智孕宝 20260812', INITIAL_RECALL_RECORDS);
  assert.equal(parsedAnmum.needsConfirmation, false);
  assert.equal(parsedAnmum.input.productType, 'ADULT_MILK_POWDER');
  assert.equal(parsedAnmum.input.ageStage, '孕产妇配方');

  const parsedNestleSenior = parseUnifiedSearchQuery('雀巢 怡养 中老年', INITIAL_RECALL_RECORDS);
  assert.equal(parsedNestleSenior.needsConfirmation, false);
  assert.equal(parsedNestleSenior.input.productType, 'ADULT_MILK_POWDER');
  assert.equal(parsedNestleSenior.input.ageStage, '中老年配方');
});

test('24. P1 国内新增品牌及全年龄段成人乳粉条形码字典、GS1 厂商号段泛化与包装喷码指引验证', () => {
  // 1. 新增国内在售品牌单品条码精确匹配 (0ms 本地命中)
  const yashiliS1 = lookupBarcode('6902939110215');
  assert.equal(yashiliS1.found, true);
  assert.equal(yashiliS1.brand_id, 'brand_yashili');
  assert.equal(yashiliS1.product_line_id, 'pl_yashili_qinershi');
  assert.equal(yashiliS1.stage, '1段');

  const yashiliS2 = lookupBarcode('6902939110222');
  assert.equal(yashiliS2.found, true);
  assert.equal(yashiliS2.brand_id, 'brand_yashili');
  assert.equal(yashiliS2.stage, '2段');

  const brightZhiyou = lookupBarcode('6901121401119');
  assert.equal(brightZhiyou.found, true);
  assert.equal(brightZhiyou.brand_id, 'brand_bright');
  assert.equal(brightZhiyou.product_line_id, 'pl_bright_zhiyou');
  assert.equal(brightZhiyou.stage, '1段');

  const taizileZhien = lookupBarcode('6925864301119');
  assert.equal(taizileZhien.found, true);
  assert.equal(taizileZhien.brand_id, 'brand_taizile');
  assert.equal(taizileZhien.stage, '1段');

  const anmumMama = lookupBarcode('9415007012887');
  assert.equal(anmumMama.found, true);
  assert.equal(anmumMama.brand_id, 'brand_anmum');
  assert.equal(anmumMama.product_line_id, 'pl_anmum_zhiyunbao');
  assert.equal(anmumMama.stage, '孕产妇配方');

  const hyprocaHezhi = lookupBarcode('8717755250117');
  assert.equal(hyprocaHezhi.found, true);
  assert.equal(hyprocaHezhi.brand_id, 'brand_ausnutria');
  assert.equal(hyprocaHezhi.stage, '1段');

  const synutraRuimu = lookupBarcode('6921614701112');
  assert.equal(synutraRuimu.found, true);
  assert.equal(synutraRuimu.brand_id, 'brand_synutra');
  assert.equal(synutraRuimu.stage, '1段');

  const sanyuanAiliyou = lookupBarcode('6901068101110');
  assert.equal(sanyuanAiliyou.found, true);
  assert.equal(sanyuanAiliyou.brand_id, 'brand_sanyuan');
  assert.equal(sanyuanAiliyou.stage, '1段');

  const yipinGoat = lookupBarcode('6926892501113');
  assert.equal(yipinGoat.found, true);
  assert.equal(yipinGoat.brand_id, 'brand_yipin');
  assert.equal(yipinGoat.stage, '1段');

  // 2. 全年龄段（成人全脂/脱脂、中老年高钙、孕产妇）单品条码精确匹配
  const maxigenesFull = lookupBarcode('9349107000018');
  assert.equal(maxigenesFull.brand_id, 'brand_maxigenes');
  assert.equal(maxigenesFull.stage, '成人全脂');

  const devondaleSkim = lookupBarcode('9300639600338');
  assert.equal(devondaleSkim.brand_id, 'brand_devondale');
  assert.equal(devondaleSkim.stage, '成人脱脂');

  const anchorFull = lookupBarcode('9415007004011');
  assert.equal(anchorFull.brand_id, 'brand_anchor');
  assert.equal(anchorFull.stage, '成人全脂');

  const feiheAiben = lookupBarcode('6922711038819');
  assert.equal(feiheAiben.brand_id, 'brand_feihe');
  assert.equal(feiheAiben.product_line_id, 'pl_feihe_aiben');
  assert.equal(feiheAiben.stage, '中老年配方');

  const yiliXinhuo = lookupBarcode('6907992512880');
  assert.equal(yiliXinhuo.brand_id, 'brand_yili');
  assert.equal(yiliXinhuo.product_line_id, 'pl_yili_xinhuo');
  assert.equal(yiliXinhuo.stage, '中老年配方');

  const mengniuYourui = lookupBarcode('6923644281994');
  assert.equal(mengniuYourui.brand_id, 'brand_mengniu');
  assert.equal(mengniuYourui.product_line_id, 'pl_mengniu_yourui');
  assert.equal(mengniuYourui.stage, '中老年配方');

  const nestleYiyang = lookupBarcode('6917878031880');
  assert.equal(nestleYiyang.brand_id, 'brand_nestle');
  assert.equal(nestleYiyang.product_line_id, 'pl_nestle_yiyang');
  assert.equal(nestleYiyang.stage, '中老年配方');

  // 3. GS1 厂商前缀泛化兜底验证（同厂商未收录新包装条码仍能精确识别品牌与版本）
  assert.equal(lookupBarcode('6902939999991').brand_id, 'brand_yashili');
  assert.equal(lookupBarcode('9421901599991').brand_id, 'brand_yashili');
  assert.equal(lookupBarcode('6901121999991').brand_id, 'brand_bright');
  assert.equal(lookupBarcode('6925864999991').brand_id, 'brand_taizile');
  assert.equal(lookupBarcode('9415007019999').brand_id, 'brand_anmum');
  assert.equal(lookupBarcode('9415007009999').brand_id, 'brand_anchor');
  assert.equal(lookupBarcode('8717755999991').brand_id, 'brand_ausnutria');
  assert.equal(lookupBarcode('6921614999991').brand_id, 'brand_synutra');
  assert.equal(lookupBarcode('6901068999991').brand_id, 'brand_sanyuan');
  assert.equal(lookupBarcode('6926892999991').brand_id, 'brand_yipin');
  assert.equal(lookupBarcode('9349107999991').brand_id, 'brand_maxigenes');
  assert.equal(lookupBarcode('9300639999991').brand_id, 'brand_devondale');
  assert.equal(lookupBarcode('6923644999991').brand_id, 'brand_mengniu');
  assert.equal(lookupBarcode('6917878999991').brand_id, 'brand_nestle');

  // 4. 新增品牌专属包装喷码图文指引验证（含罐装与软袋装说明）
  const newBrandGuideIds = [
    'brand_yashili',
    'brand_bright',
    'brand_taizile',
    'brand_anmum',
    'brand_ausnutria',
    'brand_synutra',
    'brand_sanyuan',
    'brand_yipin',
    'brand_maxigenes',
    'brand_devondale',
    'brand_anchor',
    'brand_yili',
    'brand_mengniu'
  ];
  for (const bid of newBrandGuideIds) {
    const guide = getBatchGuideForBrand(bid);
    assert.equal(guide.brand_id, bid);
    assert.ok(guide.diagram_lines.length >= 2);
    assert.equal(JSON.stringify(guide).includes('毒奶粉'), false);
  }
  // 德运袋装成人奶粉与光明袋装全脂奶粉均需包含袋装喷码位置提示
  assert.ok(getBatchGuideForBrand('brand_devondale').location_summary.includes('袋'));
  assert.ok(getBatchGuideForBrand('brand_bright').location_summary.includes('袋'));
});

test('25. P2 适用人群标签筛选（婴幼儿/孕产妇/中老年及成人全家）、级联系列 target_group 标注与跨品类核验闭环验证', () => {
  const brandTree = buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, false);

  // 1. 适用人群标签筛选验证
  const maternalBrands = brandTree.filter((b) =>
    (b.target_groups || []).includes('MATERNAL')
  );
  const maternalBrandIds = new Set(maternalBrands.map((b) => b.brand_id));
  assert.ok(maternalBrandIds.has('brand_anmum'));
  assert.ok(maternalBrandIds.has('brand_feihe'));
  assert.ok(maternalBrandIds.has('brand_yili'));

  const adultSeniorBrands = brandTree.filter(
    (b) =>
      (b.target_groups || []).includes('ADULT_FAMILY') ||
      (b.target_groups || []).includes('SENIOR_HEALTH')
  );
  const adultSeniorIds = new Set(adultSeniorBrands.map((b) => b.brand_id));
  assert.ok(adultSeniorIds.has('brand_maxigenes'));
  assert.ok(adultSeniorIds.has('brand_devondale'));
  assert.ok(adultSeniorIds.has('brand_anchor'));
  assert.ok(adultSeniorIds.has('brand_nestle'));
  assert.ok(adultSeniorIds.has('brand_feihe'));
  assert.ok(adultSeniorIds.has('brand_yili'));
  assert.ok(adultSeniorIds.has('brand_mengniu'));
  assert.ok(adultSeniorIds.has('brand_bright'));

  // 2. 级联系列选项 target_group 标注验证（混合品牌如雀巢/飞鹤/伊利可区分婴配与成人/孕产妇系列）
  const nestleCascading = getCascadingCatalogOptions({
    brandId: 'brand_nestle',
    subBrandId: 'sub_nestle_cn',
    productLineId: 'pl_nestle_yiyang',
    stage: null,
    includeDemo: false
  });
  const yiyangLine = nestleCascading.productLines.find(
    (pl) => pl.product_line_id === 'pl_nestle_yiyang'
  );
  assert.ok(yiyangLine);
  assert.equal(yiyangLine.target_group, 'SENIOR_HEALTH');
  assert.equal(nestleCascading.stages[0]?.stage, '中老年配方');

  // 3. 混合品牌下选择成人/中老年系列并输入正常批次，严格隔离不串味且输出 GB 19644 标准提示
  const feiheAdultReport = evaluateRecallCheck(
    {
      brand: '飞鹤',
      productName: '飞鹤 爱本牛初乳中老年高钙奶粉 中老年配方',
      ageStage: '中老年配方',
      manufacturer: '黑龙江飞鹤乳业有限公司',
      productType: 'ADULT_MILK_POWDER',
      countryOrMarket: 'CN',
      batchNumber: '20260918FH',
      productionDate: '',
      bestBeforeDate: '',
      packageSize: '800g',
      brandId: 'brand_feihe',
      subBrandId: 'sub_feihe_cn',
      productLineId: 'pl_feihe_aiben',
      includeDemoRecords: false
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(feiheAdultReport.status, 'NO_MATCH_FOUND');
  assert.ok(
    feiheAdultReport.whyExplanation.some((w) => w.includes('GB 19644'))
  );
});

test('26. 条形码专项修复与多号段泛化回归测试（9415007035275 / 4710958449764 及中国台湾 471 / 恒天然 9415007 全号段覆盖）', () => {
  // 1. 用户实测反馈条码 1：9415007035275（安满智孕宝孕产妇配方调制乳粉 Anmum Materna 800g，恒天然新西兰 941500703 号段）
  const anmumNz941500703 = lookupBarcode('9415007035275');
  assert.equal(anmumNz941500703.found, true);
  assert.equal(anmumNz941500703.brand_id, 'brand_anmum');
  assert.equal(anmumNz941500703.sub_brand_id, 'sub_anmum_cn');
  assert.equal(anmumNz941500703.product_line_id, 'pl_anmum_zhiyunbao');
  assert.equal(anmumNz941500703.stage, '孕产妇配方');
  assert.equal(anmumNz941500703.market, 'CN');

  // 2. 用户实测反馈条码 2：4710958449764（台湾版安满孕妈妈奶粉 Anmum Materna 900g，恒天然台湾 4710958 号段）
  const anmumTw4710958 = lookupBarcode('4710958449764');
  assert.equal(anmumTw4710958.found, true);
  assert.equal(anmumTw4710958.brand_id, 'brand_anmum');
  assert.equal(anmumTw4710958.sub_brand_id, 'sub_anmum_cn');
  assert.equal(anmumTw4710958.product_line_id, 'pl_anmum_zhiyunbao');
  assert.equal(anmumTw4710958.stage, '孕产妇配方');

  // 3. 恒天然 9415007 全号段泛化兜底：941500700 / 941500704 归属安佳 Anchor，其余 941500702 / 941500703 / 941500705+ 归属安满 Anmum
  assert.equal(lookupBarcode('9415007039999').brand_id, 'brand_anmum');
  assert.equal(lookupBarcode('9415007029999').brand_id, 'brand_anmum');
  assert.equal(lookupBarcode('9415007059999').brand_id, 'brand_anmum');
  assert.equal(lookupBarcode('9415007009999').brand_id, 'brand_anchor');
  assert.equal(lookupBarcode('9415007049999').brand_id, 'brand_anchor');

  // 4. 中国台湾 (471)、中国香港 (489)、爱尔兰 (539) 跨境/区域经销厂商号段与国家兜底
  assert.equal(lookupBarcode('4710958999999').brand_id, 'brand_anmum');
  assert.equal(lookupBarcode('4710728123456').brand_id, 'brand_nestle');
  assert.equal(lookupBarcode('4891028123456').brand_id, 'brand_nestle');
  assert.equal(lookupBarcode('4897036123456').brand_id, 'brand_meadjohnson');
  assert.equal(lookupBarcode('4891338123456').brand_id, 'brand_abbott');
  assert.equal(lookupBarcode('5391522123456').brand_id, 'brand_nestle');
  assert.equal(lookupBarcode('5390166123456').brand_id, 'brand_abbott');
  assert.equal(lookupBarcode('4719999999999').market, 'HK');
  assert.equal(lookupBarcode('5399999999999').market, 'EU');

  // 5. 首页统一搜索框直接输入 9415007035275 或 4710958449764 自动识别安满孕产妇配方并跳过二次确认
  const parsed941 = parseUnifiedSearchQuery('9415007035275', INITIAL_RECALL_RECORDS);
  assert.equal(parsed941.needsConfirmation, false);
  assert.equal(parsed941.input.brandId, 'brand_anmum');
  assert.equal(parsed941.input.productType, 'ADULT_MILK_POWDER');
  assert.equal(parsed941.input.ageStage, '孕产妇配方');

  const parsed471 = parseUnifiedSearchQuery('4710958449764', INITIAL_RECALL_RECORDS);
  assert.equal(parsed471.needsConfirmation, false);
  assert.equal(parsed471.input.brandId, 'brand_anmum');
  assert.equal(parsed471.input.productType, 'ADULT_MILK_POWDER');
  assert.equal(parsed471.input.ageStage, '孕产妇配方');
});

test('27. 50 个常用奶粉条形码并发压力测试模块与 6902402430802（广东雅士利集团 6902402 号段）诊断验证', () => {
  // 1. 验证 6902402430802（雅士利 α-金装婴儿配方奶粉 1段 400g 盒装）及 6902402 厂商号段泛化
  const yashili6902402 = lookupBarcode('6902402430802');
  assert.equal(yashili6902402.found, true);
  assert.equal(yashili6902402.brand_id, 'brand_yashili');
  assert.equal(yashili6902402.sub_brand_id, 'sub_yashili_cn');
  assert.equal(yashili6902402.stage, '1段');
  assert.equal(yashili6902402.market, 'CN');

  // 同厂 6902402 新规格泛化兜底
  const yashiliPrefix6902402 = lookupBarcode('6902402999999');
  assert.equal(yashiliPrefix6902402.found, true);
  assert.equal(yashiliPrefix6902402.brand_id, 'brand_yashili');

  // 2. 验证 50 个常用奶粉条形码自动生成与并发压力测试引擎
  assert.equal(FIFTY_COMMON_FORMULA_BARCODES.length, 50);
  const report = runLocalConcurrentBarcodeStressTest({
    concurrency: 10,
    mode: 'HYBRID_BENCHMARK'
  });

  assert.equal(report.totalBarcodes, 50);
  assert.equal(report.hybridSuccessCount, 50);
  assert.equal(report.hybridSuccessRate, 100);
  assert.equal(report.hybridExactStageCount, 50);

  // 验证外网单源 Barcode-List.com 与 OpenFoodFacts 命中率显著低于混合引擎，且错误码分布完整
  assert.ok(report.barcodeListDirectHitRate < 50);
  assert.ok(report.openFoodFactsDirectHitRate < 50);
  assert.ok(report.errorCodeDistribution.length >= 4);

  // 验证 9415007035275 与 6902402430802 均在重点根因诊断列表中
  const diagBarcodes = report.rootCauseDiagnostics.map((d) => d.barcode);
  assert.ok(diagBarcodes.includes('9415007035275'));
  assert.ok(diagBarcodes.includes('6902402430802'));
  assert.ok(diagBarcodes.includes('4710958449764'));
});

test('28. 品牌顶层名称去冗余（伊利/蒙牛/圣元）、伊利金领冠呵护 1/2/3段 (6907992633640/6907992633664)、贝因美菁爱 1段 (6904591006103) 与 sfmdata.com 多厂商号段全覆盖验证', () => {
  // 1. 品牌顶层名称去冗余验证：伊利 (Yili)、蒙牛 (Mengniu)、圣元 (Synutra)，同时完整保留“伊利金领冠”、“蒙牛瑞哺恩”、“圣元优博”别名检索
  const brandTree = buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, false);
  const yiliBrand = brandTree.find((b) => b.brand_id === 'brand_yili');
  const mengniuBrand = brandTree.find((b) => b.brand_id === 'brand_mengniu');
  const synutraBrand = brandTree.find((b) => b.brand_id === 'brand_synutra');
  assert.equal(yiliBrand?.brand_name, '伊利 (Yili)');
  assert.equal(mengniuBrand?.brand_name, '蒙牛 (Mengniu)');
  assert.equal(synutraBrand?.brand_name, '圣元 (Synutra)');

  assert.equal(findCatalogBrandByExactOrAlias('伊利')?.brand_id, 'brand_yili');
  assert.equal(findCatalogBrandByExactOrAlias('伊利金领冠')?.brand_id, 'brand_yili');
  assert.equal(findCatalogBrandByExactOrAlias('金领冠')?.brand_id, 'brand_yili');
  assert.equal(findCatalogBrandByExactOrAlias('蒙牛')?.brand_id, 'brand_mengniu');
  assert.equal(findCatalogBrandByExactOrAlias('蒙牛瑞哺恩')?.brand_id, 'brand_mengniu');
  assert.equal(findCatalogBrandByExactOrAlias('圣元')?.brand_id, 'brand_synutra');
  assert.equal(findCatalogBrandByExactOrAlias('圣元优博')?.brand_id, 'brand_synutra');

  // 2. 用户反馈伊利金领冠呵护 1段 (6907992633640)、2段 (6907992633657)、3段 (6907992633664) 精确段位与系列锁定
  const yiliHehuS1 = lookupBarcode('6907992633640');
  assert.equal(yiliHehuS1.found, true);
  assert.equal(yiliHehuS1.brand_id, 'brand_yili');
  assert.equal(yiliHehuS1.brand_name, '伊利 (Yili)');
  assert.equal(yiliHehuS1.sub_brand_id, 'sub_yili_jinlingguan');
  assert.equal(yiliHehuS1.product_line_id, 'pl_yili_hehu');
  assert.equal(yiliHehuS1.stage, '1段');
  assert.equal(yiliHehuS1.market, 'CN');

  const yiliHehuS2 = lookupBarcode('6907992633657');
  assert.equal(yiliHehuS2.found, true);
  assert.equal(yiliHehuS2.brand_id, 'brand_yili');
  assert.equal(yiliHehuS2.product_line_id, 'pl_yili_hehu');
  assert.equal(yiliHehuS2.stage, '2段');

  const yiliHehuS3 = lookupBarcode('6907992633664');
  assert.equal(yiliHehuS3.found, true);
  assert.equal(yiliHehuS3.brand_id, 'brand_yili');
  assert.equal(yiliHehuS3.product_line_id, 'pl_yili_hehu');
  assert.equal(yiliHehuS3.stage, '3段');

  // 首页统一搜索框直接输入 6907992633640 / 6907992633664 自动识别伊利金领冠呵护及对应段位
  const parsedYili640 = parseUnifiedSearchQuery('6907992633640', INITIAL_RECALL_RECORDS);
  assert.equal(parsedYili640.needsConfirmation, false);
  assert.equal(parsedYili640.input.brandId, 'brand_yili');
  assert.equal(parsedYili640.input.productLineId, 'pl_yili_hehu');
  assert.equal(parsedYili640.input.ageStage, '1段');

  const parsedYili664 = parseUnifiedSearchQuery('6907992633664', INITIAL_RECALL_RECORDS);
  assert.equal(parsedYili664.needsConfirmation, false);
  assert.equal(parsedYili664.input.brandId, 'brand_yili');
  assert.equal(parsedYili664.input.productLineId, 'pl_yili_hehu');
  assert.equal(parsedYili664.input.ageStage, '3段');

  // 3. 用户反馈贝因美菁爱 1段条码 (6904591006103) 精确识别与 6904591 厂商前缀泛化兜底
  const beingmateJingaiS1 = lookupBarcode('6904591006103');
  assert.equal(beingmateJingaiS1.found, true);
  assert.equal(beingmateJingaiS1.brand_id, 'brand_beingmate');
  assert.equal(beingmateJingaiS1.brand_name, '贝因美 (Beingmate)');
  assert.equal(beingmateJingaiS1.sub_brand_id, 'sub_beingmate_cn');
  assert.equal(beingmateJingaiS1.product_line_id, 'pl_beingmate_jingai');
  assert.equal(beingmateJingaiS1.stage, '1段');
  assert.equal(beingmateJingaiS1.market, 'CN');

  const parsedBeingmate = parseUnifiedSearchQuery('6904591006103', INITIAL_RECALL_RECORDS);
  assert.equal(parsedBeingmate.needsConfirmation, false);
  assert.equal(parsedBeingmate.input.brandId, 'brand_beingmate');
  assert.equal(parsedBeingmate.input.productLineId, 'pl_beingmate_jingai');
  assert.equal(parsedBeingmate.input.ageStage, '1段');

  // 贝因美 6904591 号段其他未收录单品仍能通过 GS1 前缀准确锁定贝因美品牌
  const beingmateUnrecorded = lookupBarcode('6904591999999');
  assert.equal(beingmateUnrecorded.found, true);
  assert.equal(beingmateUnrecorded.brand_id, 'brand_beingmate');

  // 4. 美素佳儿 (Friso) 8716200 号段条码：8716200278775 (金装 3段)、8716200278638 (金装 2段)、8716200641388 (金装 1段) 及皇家美素佳儿精确识别
  const frisoGoldS3 = lookupBarcode('8716200278775');
  assert.equal(frisoGoldS3.found, true);
  assert.equal(frisoGoldS3.brand_id, 'brand_friso');
  assert.equal(frisoGoldS3.product_line_id, 'pl_friso_gold_cn');
  assert.equal(frisoGoldS3.stage, '3段');

  const frisoGoldS2 = lookupBarcode('8716200278638');
  assert.equal(frisoGoldS2.found, true);
  assert.equal(frisoGoldS2.brand_id, 'brand_friso');
  assert.equal(frisoGoldS2.product_line_id, 'pl_friso_gold_cn');
  assert.equal(frisoGoldS2.stage, '2段');

  const frisoGoldS1 = lookupBarcode('8716200641388');
  assert.equal(frisoGoldS1.found, true);
  assert.equal(frisoGoldS1.brand_id, 'brand_friso');
  assert.equal(frisoGoldS1.product_line_id, 'pl_friso_gold_cn');
  assert.equal(frisoGoldS1.stage, '1段');

  const parsedFriso775 = parseUnifiedSearchQuery('8716200278775', INITIAL_RECALL_RECORDS);
  assert.equal(parsedFriso775.needsConfirmation, false);
  assert.equal(parsedFriso775.input.brandId, 'brand_friso');
  assert.equal(parsedFriso775.input.productLineId, 'pl_friso_gold_cn');
  assert.equal(parsedFriso775.input.ageStage, '3段');

  const parsedFriso638 = parseUnifiedSearchQuery('8716200278638', INITIAL_RECALL_RECORDS);
  assert.equal(parsedFriso638.needsConfirmation, false);
  assert.equal(parsedFriso638.input.brandId, 'brand_friso');
  assert.equal(parsedFriso638.input.productLineId, 'pl_friso_gold_cn');
  assert.equal(parsedFriso638.input.ageStage, '2段');

  // 5. sfmdata.com 扩充的国内与进口集团多法人 GS1 厂商前缀兜底验证
  assert.equal(lookupBarcode('8716200999999').brand_id, 'brand_friso');
  assert.equal(lookupBarcode('8716677999999').brand_id, 'brand_kabrita');
  assert.equal(lookupBarcode('8715845999999').brand_id, 'brand_ausnutria');
  assert.equal(lookupBarcode('5056000999999').brand_id, 'brand_kendamil');
  assert.equal(lookupBarcode('6907925999999').brand_id, 'brand_feihe');
  assert.equal(lookupBarcode('6922577999999').brand_id, 'brand_junlebao');
  assert.equal(lookupBarcode('6940187999999').brand_id, 'brand_mengniu');
  assert.equal(lookupBarcode('6920756999999').brand_id, 'brand_taizile');
  assert.equal(lookupBarcode('6922298999999').brand_id, 'brand_synutra');
  assert.equal(lookupBarcode('6921355999999').brand_id, 'brand_sanyuan');
  assert.equal(lookupBarcode('6947050999999').brand_id, 'brand_yipin');
  assert.equal(lookupBarcode('6920657999999').brand_id, 'brand_yipin');
  assert.equal(lookupBarcode('6902422999999').brand_id, 'brand_wandashan');
  assert.equal(lookupBarcode('3760179999999').brand_id, 'brand_biostime');
  assert.equal(lookupBarcode('8712045999999').brand_id, 'brand_meadjohnson');
  assert.equal(lookupBarcode('6916457999999').brand_id, 'brand_meadjohnson');
  assert.equal(lookupBarcode('6922244999999').brand_id, 'brand_abbott');
});

test('29. 贝拉米 (Bellamy\'s) 条码 9332045000198 / 9332045000181 及 17 大品牌压测条码矩阵全量验证', () => {
  // 1. 用户反馈的贝拉米澳版有机经典 3段 (9332045000198) 与 2段 (9332045000181) 精确识别
  const bellamyS3 = lookupBarcode('9332045000198');
  assert.equal(bellamyS3.found, true);
  assert.ok(
    bellamyS3.source === 'CATALOG_GTIN' ||
      bellamyS3.source === 'GDS_OPENFOODFACTS_MAPPING'
  );
  assert.equal(bellamyS3.brand_id, 'brand_bellamys');
  assert.equal(bellamyS3.sub_brand_id, 'sub_bellamys_au_nz');
  assert.equal(bellamyS3.product_line_id, 'pl_bellamys_au_classic');
  assert.equal(bellamyS3.stage, '3段');

  const bellamyS2 = lookupBarcode('9332045000181');
  assert.equal(bellamyS2.found, true);
  assert.ok(
    bellamyS2.source === 'CATALOG_GTIN' ||
      bellamyS2.source === 'GDS_OPENFOODFACTS_MAPPING'
  );
  assert.equal(bellamyS2.brand_id, 'brand_bellamys');
  assert.equal(bellamyS2.sub_brand_id, 'sub_bellamys_au_nz');
  assert.equal(bellamyS2.product_line_id, 'pl_bellamys_au_classic');
  assert.equal(bellamyS2.stage, '2段');

  const bellamyS1 = lookupBarcode('9332045000174');
  assert.equal(bellamyS1.found, true);
  assert.equal(bellamyS1.brand_id, 'brand_bellamys');
  assert.equal(bellamyS1.product_line_id, 'pl_bellamys_au_classic');
  assert.equal(bellamyS1.stage, '1段');

  const bellamyBetaS3 = lookupBarcode('9332045000549');
  assert.equal(bellamyBetaS3.found, true);
  assert.equal(bellamyBetaS3.brand_id, 'brand_bellamys');
  assert.equal(bellamyBetaS3.product_line_id, 'pl_bellamys_au_platinum');
  assert.equal(bellamyBetaS3.stage, '3段');

  // 2. 首页主搜索框直接输入 9332045000198 / 9332045000181 一键级联直达
  const parsedBellamy198 = parseUnifiedSearchQuery('9332045000198', INITIAL_RECALL_RECORDS);
  assert.equal(parsedBellamy198.needsConfirmation, false);
  assert.equal(parsedBellamy198.input.brandId, 'brand_bellamys');
  assert.equal(parsedBellamy198.input.subBrandId, 'sub_bellamys_au_nz');
  assert.equal(parsedBellamy198.input.productLineId, 'pl_bellamys_au_classic');
  assert.equal(parsedBellamy198.input.ageStage, '3段');

  const parsedBellamy181 = parseUnifiedSearchQuery('9332045000181', INITIAL_RECALL_RECORDS);
  assert.equal(parsedBellamy181.needsConfirmation, false);
  assert.equal(parsedBellamy181.input.brandId, 'brand_bellamys');
  assert.equal(parsedBellamy181.input.subBrandId, 'sub_bellamys_au_nz');
  assert.equal(parsedBellamy181.input.productLineId, 'pl_bellamys_au_classic');
  assert.equal(parsedBellamy181.input.ageStage, '2段');

  // 3. 级联选择器中 pl_bellamys_au_classic 必须完整包含 1段、2段、3段
  const bellamyStages = getCascadingCatalogOptions({
    brandId: 'brand_bellamys',
    subBrandId: 'sub_bellamys_au_nz',
    productLineId: 'pl_bellamys_au_classic',
    includeDemo: false
  }).stages.map((s) => s.stage);
  assert.ok(bellamyStages.includes('1段'));
  assert.ok(bellamyStages.includes('2段'));
  assert.ok(bellamyStages.includes('3段'));

  // 4. 17 大品牌压测扩充的 GS1 厂商前缀兜底与重点条码段位验证
  assert.equal(lookupBarcode('9332045999999').brand_id, 'brand_bellamys');
  assert.equal(lookupBarcode('6971510999999').brand_id, 'brand_bellamys');
  assert.equal(lookupBarcode('6922266999999').brand_id, 'brand_feihe');
  assert.equal(lookupBarcode('6921389999999').brand_id, 'brand_junlebao');
  assert.equal(lookupBarcode('6933596999999').brand_id, 'brand_biostime');
  assert.equal(lookupBarcode('3760163999999').brand_id, 'brand_biostime');
  assert.equal(lookupBarcode('6928804999999').brand_id, 'brand_mengniu');
  assert.equal(lookupBarcode('6901452999999').brand_id, 'brand_wandashan');
  assert.equal(lookupBarcode('6901668999999').brand_id, 'brand_meadjohnson');
  assert.equal(lookupBarcode('9421025999999').brand_id, 'brand_a2');
  assert.equal(lookupBarcode('8710428999999').brand_id, 'brand_abbott');

  // 5. 各品牌代表性主力 1/2/3 段精确命中验证
  assert.equal(lookupBarcode('6922266444032').stage, '3段');
  assert.equal(lookupBarcode('4008976022344').stage, '2段');
  assert.equal(lookupBarcode('5900882601333').stage, '3段');
  assert.equal(lookupBarcode('6901668043018').stage, '3段');
  assert.equal(lookupBarcode('7613035313013').stage, '3段');
  assert.equal(lookupBarcode('9421025510031').stage, '3段');
  assert.equal(lookupBarcode('8710428014585').stage, '3段');
  assert.equal(lookupBarcode('6907992500034').stage, '3段');
  assert.equal(lookupBarcode('6921389801033').stage, '3段');
  assert.equal(lookupBarcode('6904591006301').stage, '3段');
  assert.equal(lookupBarcode('3760163771032').stage, '3段');
  assert.equal(lookupBarcode('8716677002038').stage, '3段');
  assert.equal(lookupBarcode('6928804001039').stage, '3段');
  assert.equal(lookupBarcode('5056000500032').stage, '3段');
  assert.equal(lookupBarcode('4062300262304').stage, '3段');
  assert.equal(lookupBarcode('6901452010312').stage, '3段');
});

test('30. 英国版爱他美 5051594006829 段位自动匹配、全品牌条码与目录级联一致性及召回公告中文名称统一验证', () => {
  // 1. 验证 5051594006829 识别并匹配英国版爱他美 2段，且该系列具备完整段位可选
  const ukAptamil2 = lookupBarcode('5051594006829');
  assert.equal(ukAptamil2.found, true);
  assert.equal(ukAptamil2.brand_id, 'brand_aptamil');
  assert.equal(ukAptamil2.sub_brand_id, 'sub_aptamil_uk');
  assert.equal(ukAptamil2.product_line_id, 'pl_aptamil_uk_first');
  assert.equal(ukAptamil2.stage, '2段');

  const ukOpts = getCascadingCatalogOptions({
    brandId: ukAptamil2.brand_id!,
    subBrandId: ukAptamil2.sub_brand_id!,
    productLineId: ukAptamil2.product_line_id!,
    includeDemo: false
  });
  assert.deepEqual(
    ukOpts.stages.map((s) => s.stage),
    ['1段', '2段', '3段', '4段', '特医配方']
  );

  // 2. 全量排查 KNOWN_GLOBAL_FORMULA_BARCODES 中所有条码：版本、系列与段位在级联目录中 100% 存在
  for (const [bc, entry] of Object.entries(KNOWN_GLOBAL_FORMULA_BARCODES)) {
    const brandOpts = getCascadingCatalogOptions({
      brandId: entry.brand_id,
      includeDemo: false
    });
    const resolvedSub =
      entry.sub_brand_id || brandOpts.autoSelectedVersionId || '';
    if (resolvedSub) {
      assert.ok(
        brandOpts.marketVersions.some((v) => v.version_id === resolvedSub),
        `Barcode ${bc} version ${resolvedSub} must exist in brand ${entry.brand_id}`
      );
    }
    const verOpts = getCascadingCatalogOptions({
      brandId: entry.brand_id,
      subBrandId: resolvedSub || undefined,
      includeDemo: false
    });
    const resolvedLine =
      entry.product_line_id ||
      (verOpts.productLines.length === 1
        ? verOpts.productLines[0].product_line_id
        : '');
    if (entry.product_line_id) {
      assert.ok(
        verOpts.productLines.some(
          (pl) => pl.product_line_id === entry.product_line_id
        ),
        `Barcode ${bc} productLine ${entry.product_line_id} must exist in version ${resolvedSub}`
      );
    }
    const lineOpts = getCascadingCatalogOptions({
      brandId: entry.brand_id,
      subBrandId: resolvedSub || undefined,
      productLineId: resolvedLine || undefined,
      includeDemo: false
    });
    if (entry.stage) {
      assert.ok(
        lineOpts.stages.some((s) => s.stage === entry.stage),
        `Barcode ${bc} stage ${entry.stage} must exist in stages of ${entry.brand_id}`
      );
    }
  }

  // 3. 验证召回公告品牌主名与中文标题均已统一为国内中文认识
  for (const rec of INITIAL_RECALL_RECORDS) {
    const primaryBrand = rec.product_brand.split('/')[0].trim();
    assert.ok(
      /[\u4e00-\u9fa5]/.test(primaryBrand) || primaryBrand === 'a2',
      `Recall ${rec.recall_id} primary brand "${primaryBrand}" should be unified Chinese or a2`
    );
    assert.ok(
      rec.product_name_zh && /[\u4e00-\u9fa5]/.test(rec.product_name_zh),
      `Recall ${rec.recall_id} must have unified Chinese product_name_zh`
    );
  }
});

test('31. 方向2落地验证：澳洲 FSANZ 与新西兰 MPI 奶源国官方召回源接入、爱羽乐 Alula 及澳新恩敏舒 Alfamino 批次核验', () => {
  // 1. 验证 au-fsanz-recalls 与 nz-mpi-recalls 数据源在 INITIAL_DATA_SOURCES 中处于启用状态
  const fsanzSource = INITIAL_DATA_SOURCES.find((d) => d.id === 'au-fsanz-recalls');
  const mpiSource = INITIAL_DATA_SOURCES.find((d) => d.id === 'nz-mpi-recalls');
  assert.ok(fsanzSource, 'au-fsanz-recalls source must exist');
  assert.ok(mpiSource, 'nz-mpi-recalls source must exist');
  assert.equal(fsanzSource.country_or_market, 'AU');
  assert.equal(mpiSource.country_or_market, 'NZ');
  assert.equal(fsanzSource.is_phase_one_active, true);
  assert.equal(mpiSource.is_phase_one_active, true);
  assert.equal(fsanzSource.health_status, 'HEALTHY');
  assert.equal(mpiSource.health_status, 'HEALTHY');

  // 2. 澳洲 FSANZ 召回批次命中验证：Alula Gold Reflux 900g (8000003387) & Colic & Constipation 850g (8000003407)
  const alulaHit1 = evaluateRecallCheck(
    {
      brand: '爱羽乐 Alula',
      productName: '澳洲爱羽乐 Alula Gold Reflux 900g',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'AU',
      batchNumber: '8000003387',
      bestBeforeDate: '2027-03-17',
      packageSize: '900g',
      brandId: 'brand_nestle',
      subBrandId: 'sub_nestle_au',
      productLineId: 'pl_wyeth_au_s26'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(alulaHit1.status, 'FOUND_MATCH');
  assert.equal(alulaHit1.matchedRecords[0].record.recall_id, 'AU-FSANZ-ALULA-2026-01');

  const alulaHit2 = evaluateRecallCheck(
    {
      brand: 'Alula',
      productName: 'Alula Colic & Constipation Infant Formula 850g',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'AU',
      batchNumber: '8000003407',
      packageSize: '850g',
      brandId: 'brand_nestle',
      subBrandId: 'sub_nestle_au',
      productLineId: 'pl_wyeth_au_s26'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(alulaHit2.status, 'FOUND_MATCH');
  assert.equal(alulaHit2.matchedRecords[0].record.recall_id, 'AU-FSANZ-ALULA-2026-01');

  // 3. 新西兰 MPI / 澳新 FSANZ 联合召回批次命中验证：澳新版雀巢恩敏舒 Alfamino 400g (51070017Y2)
  const alfaminoNzHit = evaluateRecallCheck(
    {
      brand: '雀巢',
      productName: '澳新版雀巢恩敏舒 Alfamino 氨基酸婴儿特医配方粉 400g',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'NZ',
      batchNumber: '51070017Y2',
      bestBeforeDate: '2027-04-17',
      packageSize: '400g',
      brandId: 'brand_nestle',
      subBrandId: 'sub_nestle_au',
      productLineId: 'pl_nestle_au_alfamino'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(alfaminoNzHit.status, 'FOUND_MATCH');
  assert.equal(alfaminoNzHit.matchedRecords[0].record.recall_id, 'NZ-MPI-FSANZ-ALFAMINO-2026-01');

  // 4. 澳新同品牌安全批次验证：查询澳洲惠氏 S-26 / Alula 正常批次 8000009999 -> NO_MATCH_FOUND
  const alulaSafe = evaluateRecallCheck(
    {
      brand: '爱羽乐 Alula',
      productName: '澳洲惠氏 S-26 Alula Gold 1段 900g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'AU',
      batchNumber: '8000009999',
      packageSize: '900g',
      brandId: 'brand_nestle',
      subBrandId: 'sub_nestle_au',
      productLineId: 'pl_wyeth_au_s26'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(alulaSafe.status, 'NO_MATCH_FOUND');

  // 5. 级联筛选：选择 雀巢/惠氏 (brand_nestle) -> 澳新版 (sub_nestle_au) 时，准确筛选出澳新召回记录
  const auNzFiltered = filterLatestRecallRecords(INITIAL_RECALL_RECORDS, {
    brandId: 'brand_nestle',
    subBrandId: 'sub_nestle_au'
  });
  const auNzIds = auNzFiltered.map((item) => item.record.recall_id);
  assert.ok(auNzIds.includes('AU-FSANZ-ALULA-2026-01'));
  assert.ok(auNzIds.includes('NZ-MPI-FSANZ-ALFAMINO-2026-01'));
});

test('32. P0 Cloudflare 跨平台存储与增量追加内核 (EdgeRecallStore + KV) 及首页动态截止日期验证', async () => {
  // 1. 动态截止日期：未联网同步时提取基准库最新核验日期 (2026-12-13)，数据源同步后自动更新为最新同步日期
  const baselineCutoff = computeLatestDataCutoffDate(INITIAL_RECALL_RECORDS, INITIAL_DATA_SOURCES);
  assert.equal(baselineCutoff, '2026-12-13');

  const syncedSources = INITIAL_DATA_SOURCES.map((ds, idx) =>
    idx === 0 ? { ...ds, last_success_at: '2026-12-20T23:30:00Z' } : ds
  );
  const dynamicCutoff = computeLatestDataCutoffDate(INITIAL_RECALL_RECORDS, syncedSources);
  assert.equal(dynamicCutoff, '2026-12-20');

  // 2. EdgeRecallStore + 模拟 Cloudflare KV 增量追加 (INSERTED -> DEDUPLICATED_UNCHANGED -> UPDATED)
  const mockKv = new InMemoryKvNamespace();
  const store1 = new EdgeRecallStore(mockKv);
  await store1.ensureLoaded('2026-12-20T10:00:00Z');

  const baseCount = store1.getRecords().length;
  assert.equal(baseCount, INITIAL_RECALL_RECORDS.length);
  assert.equal(store1.getLatestCutoffDate(), '2026-12-20');

  const incrementalRecord: RecallRecord = {
    recall_id: 'NZ-MPI-INCREMENTAL-2026-12',
    source_name: '新西兰初级产业部食品安全局 (MPI)',
    source_type: 'REGULATOR',
    source_url: 'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/',
    source_published_at: '2026-12-22T00:00:00Z',
    source_updated_at: '2026-12-22T00:00:00Z',
    last_checked_at: '2026-12-22T08:00:00Z',
    country_or_market: 'NZ',
    sales_region: 'OTHER_OVERSEAS',
    product_brand: 'a2',
    product_name: 'a2 Platinum Infant Formula Stage 1 900g (NZ Incremental)',
    product_name_zh: '澳新版 a2 白金版 1段婴儿配方奶粉 900g（增量追加验证）',
    product_name_original: 'a2 Platinum Infant Formula Stage 1 900g',
    product_aliases: ['a2 Platinum'],
    manufacturer_name: 'The a2 Milk Company (NZ)',
    formula_category_and_stage: '1段（0—6月龄）',
    product_type: 'INFANT_FORMULA',
    package_size: '900g',
    production_dates: [],
    affected_batch_numbers: ['NZ20261108A'],
    affected_date_codes: ['NZ20261108A'],
    affected_best_before_dates: ['2028-05-08'],
    mainland_china_sales_scope: '仅限新西兰市场特定批次。',
    explicitly_involves_mainland_china: 'NO',
    recall_scope_description: '新西兰市场批次 NZ20261108A。',
    hazard_description: 'Packaging seal integrity check.',
    recall_reason: '包装气密性抽检预防性回收。',
    official_consumer_instructions: '请核对罐底批号 NZ20261108A。',
    recall_status: 'ACTIVE',
    original_language: 'en',
    translated_summary: '新西兰 MPI 增量通报测试批次 NZ20261108A。',
    verification_status: 'VERIFIED_OFFICIAL',
    content_hash: '',
    statutory_category: 'PRECAUTIONARY_RECALL',
    official_hotline: '0800 226 455',
    batch_list_complete: true,
    original_title: 'MPI Recall: a2 Platinum Stage 1 Batch NZ20261108A',
    is_test_fixture: false,
    is_demo_record: false,
    announcement_date: '2026-12-22'
  };

  // 2a) 首次追加：返回 INSERTED，总记录数 +1，自动关联 brand_a2，且最新截止日期推进至 2026-12-22
  const insertRes = await store1.appendOrUpdateRecallRecord(
    incrementalRecord,
    '2026-12-22T09:00:00Z'
  );
  assert.equal(insertRes.action, 'INSERTED');
  assert.equal(store1.getRecords().length, baseCount + 1);
  assert.equal(insertRes.record?.brand_id, 'brand_a2');
  assert.equal(store1.getLatestCutoffDate(), '2026-12-22');

  // 2b) 重复追加相同内容：返回 DEDUPLICATED_UNCHANGED，记录数不变
  const dedupRes = await store1.appendOrUpdateRecallRecord(
    incrementalRecord,
    '2026-12-22T10:00:00Z'
  );
  assert.equal(dedupRes.action, 'DEDUPLICATED_UNCHANGED');
  assert.equal(store1.getRecords().length, baseCount + 1);

  // 2c) 官方公告更新追加新批号 NZ20261108B：返回 UPDATED，合并批号并记录 change_history
  const updatedOutcome = await store1.appendOrUpdateRecallRecord(
    {
      ...incrementalRecord,
      affected_batch_numbers: ['NZ20261108A', 'NZ20261108B'],
      affected_batches: ['NZ20261108A', 'NZ20261108B']
    },
    '2026-12-23T10:00:00Z'
  );
  assert.equal(updatedOutcome.action, 'UPDATED');
  assert.deepEqual(updatedOutcome.record?.affected_batch_numbers, [
    'NZ20261108A',
    'NZ20261108B'
  ]);
  assert.ok((updatedOutcome.record?.change_history?.length || 0) >= 1);

  // 3. 模拟 Cloudflare Worker 冷启动：新建 store2 挂载同一个 mockKv，确认基准记录与增量追加记录 100% 完整保留
  const store2 = new EdgeRecallStore(mockKv);
  await store2.ensureLoaded('2026-12-23T12:00:00Z');
  assert.equal(store2.getRecords().length, baseCount + 1);
  const persistedRec = store2
    .getRecords()
    .find((r) => r.recall_id === 'NZ-MPI-INCREMENTAL-2026-12');
  assert.ok(persistedRec);
  assert.deepEqual(persistedRec.affected_batch_numbers, ['NZ20261108A', 'NZ20261108B']);

  // 4. 增量巡检函数验证（skipExternalNetwork 离线核验模式）
  const syncSummaries = await performIncrementalOfficialSync(store2, {
    nowIso: '2026-12-24T08:00:00Z',
    skipExternalNetwork: true
  });
  assert.ok(syncSummaries.some((s) => s.id === 'au-fsanz-recalls' && s.status === 'SUCCESS'));
  assert.ok(syncSummaries.some((s) => s.id === 'nz-mpi-recalls' && s.status === 'SUCCESS'));
  assert.equal(store2.getLatestCutoffDate(), '2026-12-24');
});

test('33. P1 Cloudflare Pages Functions 边缘路由 (functions/api/[[route]].ts) 接口契约与多端 CORS 兼容验证', async () => {
  const mockKv = new InMemoryKvNamespace();
  const edgeEnv = { RECALL_STORE_KV: mockKv };

  // 1. OPTIONS 预检请求（支持 Web 与微信/支付宝小程序跨域调用）
  const optionsRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/verify', { method: 'OPTIONS' }),
    edgeEnv
  );
  assert.equal(optionsRes.status, 204);
  assert.equal(optionsRes.headers.get('Access-Control-Allow-Origin'), '*');

  // 2. GET /api/state 状态与持久化模式验证
  const stateRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/state', { method: 'GET' }),
    edgeEnv
  );
  assert.equal(stateRes.status, 200);
  assert.equal(stateRes.headers.get('Access-Control-Allow-Origin'), '*');
  const stateJson = (await stateRes.json()) as {
    records: RecallRecord[];
    latestCutoffDate: string;
    persistenceStatus: { mode: string; cloudDatabaseEnabled: boolean };
  };
  assert.equal(stateJson.records.length, INITIAL_RECALL_RECORDS.length);
  assert.equal(stateJson.persistenceStatus.mode, 'CLOUDFLARE_KV_EDGE');
  assert.equal(stateJson.persistenceStatus.cloudDatabaseEnabled, true);
  assert.ok(stateJson.latestCutoffDate.length === 10);

  // 3. POST /api/verify 核验澳洲 FSANZ Alula 召回批次 8000003387
  const verifyRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: {
          brand: 'Alula',
          productName: 'Alula Gold Reflux 婴儿防反流特医配方奶粉 900g',
          productType: 'SPECIAL_MEDICAL',
          countryOrMarket: 'AU',
          batchNumber: '8000003387',
          packageSize: '900g',
          brandId: 'brand_nestle',
          subBrandId: 'sub_nestle_au',
          productLineId: 'pl_wyeth_au_s26'
        }
      })
    }),
    edgeEnv
  );
  assert.equal(verifyRes.status, 200);
  const verifyJson = (await verifyRes.json()) as { status: string; matchedRecords: unknown[] };
  assert.equal(verifyJson.status, 'FOUND_MATCH');
  assert.ok(verifyJson.matchedRecords.length >= 1);

  // 4. GET /api/barcode/lookup 条形码瞬时反查
  const barcodeRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/barcode/lookup?code=5051594006829', {
      method: 'GET'
    }),
    edgeEnv
  );
  assert.equal(barcodeRes.status, 200);
  const barcodeJson = (await barcodeRes.json()) as {
    found: boolean;
    brand_id: string;
    stage: string;
  };
  assert.equal(barcodeJson.found, true);
  assert.equal(barcodeJson.brand_id, 'brand_aptamil');
  assert.equal(barcodeJson.stage, '2段');

  // 5. POST /api/sources/sync 边缘增量巡检 + POST /api/feedback 用户反馈持久化
  const syncRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/sources/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skipExternalNetwork: true })
    }),
    edgeEnv
  );
  assert.equal(syncRes.status, 200);
  const syncJson = (await syncRes.json()) as { ok: boolean; summaries: unknown[] };
  assert.equal(syncJson.ok, true);
  assert.ok(syncJson.summaries.length >= 6);

  const feedbackRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'BATCH_INQUIRY',
        message: 'P1 边缘路由反馈写入测试'
      })
    }),
    edgeEnv
  );
  assert.equal(feedbackRes.status, 200);
  const feedbackJson = (await feedbackRes.json()) as { ok: boolean; feedback: { message: string } };
  assert.equal(feedbackJson.ok, true);
  assert.equal(feedbackJson.feedback.message, 'P1 边缘路由反馈写入测试');
});

test('34. P2 家里日常维护增量追加接口 (POST /api/admin/append-recall) 密钥鉴权、去重合并与即时召回核验闭环验证', async () => {
  const mockKv = new InMemoryKvNamespace();
  const baseCount = INITIAL_RECALL_RECORDS.length;

  // 1. 未配置 ADMIN_API_TOKEN 时拒绝写入 (403)
  const unconfiguredRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/admin/append-recall', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': 'home-secret-2026'
      },
      body: JSON.stringify({ recall_id: 'TEST-1' })
    }),
    { RECALL_STORE_KV: mockKv }
  );
  assert.equal(unconfiguredRes.status, 403);

  const edgeEnv = {
    RECALL_STORE_KV: mockKv,
    ADMIN_API_TOKEN: 'home-secret-2026'
  };

  // 2. 错误密钥拒绝写入 (401)
  const wrongTokenRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/admin/append-recall', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': 'wrong-token'
      },
      body: JSON.stringify({ recall_id: 'TEST-1' })
    }),
    edgeEnv
  );
  assert.equal(wrongTokenRes.status, 401);

  // 3. 正确密钥 + 家里提交精简字段首次追加新公告 -> INSERTED，自动绑定 brand_a2
  const payloadV1 = {
    recall_id: 'AU-FSANZ-HOME-APPEND-2026-12',
    product_brand: 'a2',
    product_name_zh: '澳新版 a2 白金版 2段较大婴儿配方奶粉 900g',
    country_or_market: 'AU',
    package_size: '900g',
    formula_category_and_stage: '2段（6—12月龄）',
    affected_batch_numbers: ['AU20261201X'],
    affected_best_before_dates: ['2028-06-01'],
    source_url: 'https://www.foodstandards.gov.au/food-recalls/recalls',
    recall_reason: '澳新 FSANZ 家里日常增量追加测试批次。',
    announcement_date: '2026-12-01'
  };

  const appendRes1 = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/admin/append-recall', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer home-secret-2026'
      },
      body: JSON.stringify(payloadV1)
    }),
    edgeEnv
  );
  assert.equal(appendRes1.status, 200);
  const appendJson1 = (await appendRes1.json()) as {
    ok: boolean;
    outcomes: Array<{
      recall_id: string;
      action: string;
      brand_id?: string;
      affected_batch_numbers: string[];
    }>;
    totalRecords: number;
    latestCutoffDate: string;
  };
  assert.equal(appendJson1.ok, true);
  assert.equal(appendJson1.outcomes[0].action, 'INSERTED');
  assert.equal(appendJson1.outcomes[0].brand_id, 'brand_a2');
  assert.equal(appendJson1.totalRecords, baseCount + 1);
  assert.ok(appendJson1.latestCutoffDate >= '2026-12-01');

  // 4. 重复提交完全相同的公告 -> DEDUPLICATED_UNCHANGED，总数不膨胀
  const appendRes2 = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/admin/append-recall', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': 'home-secret-2026'
      },
      body: JSON.stringify(payloadV1)
    }),
    edgeEnv
  );
  const appendJson2 = (await appendRes2.json()) as {
    outcomes: Array<{ action: string }>;
    totalRecords: number;
  };
  assert.equal(appendJson2.outcomes[0].action, 'DEDUPLICATED_UNCHANGED');
  assert.equal(appendJson2.totalRecords, baseCount + 1);

  // 5. 后续官方补充新涉事批号 AU20261202Y -> UPDATED，自动合并批号
  const appendRes3 = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/admin/append-recall', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': 'home-secret-2026'
      },
      body: JSON.stringify({
        ...payloadV1,
        affected_batch_numbers: ['AU20261201X', 'AU20261202Y']
      })
    }),
    edgeEnv
  );
  const appendJson3 = (await appendRes3.json()) as {
    outcomes: Array<{ action: string; affected_batch_numbers: string[] }>;
    totalRecords: number;
  };
  assert.equal(appendJson3.outcomes[0].action, 'UPDATED');
  assert.deepEqual(appendJson3.outcomes[0].affected_batch_numbers, [
    'AU20261201X',
    'AU20261202Y'
  ]);
  assert.equal(appendJson3.totalRecords, baseCount + 1);

  // 6. 立即调用 /api/verify 查询刚追加的新批号 AU20261202Y -> 实时命中 FOUND_MATCH
  const verifyAppendedRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: {
          brand: 'a2',
          productName: '澳新版 a2 白金版 2段较大婴儿配方奶粉 900g',
          productType: 'INFANT_FORMULA',
          countryOrMarket: 'AU',
          batchNumber: 'AU20261202Y',
          brandId: 'brand_a2'
        }
      })
    }),
    edgeEnv
  );
  assert.equal(verifyAppendedRes.status, 200);
  const verifyAppendedJson = (await verifyAppendedRes.json()) as {
    status: string;
    matchedRecords: Array<{ record: { recall_id: string } }>;
  };
  assert.equal(verifyAppendedJson.status, 'FOUND_MATCH');
  assert.equal(
    verifyAppendedJson.matchedRecords[0].record.recall_id,
    'AU-FSANZ-HOME-APPEND-2026-12'
  );
});

test('35. 外部平台 (sfmdata.com / OpenFoodFacts) 专项条码升级与多国 GS1 新号段回归验证', () => {
  // 1. 纠偏验证：美赞臣蓝臻 2段 (8712045030615) 与 澳洲 a2 白金版 2段 (9421902960017)
  const mjLanzhen2 = lookupBarcode('8712045030615');
  assert.equal(mjLanzhen2.found, true);
  assert.equal(mjLanzhen2.brand_id, 'brand_meadjohnson');
  assert.equal(mjLanzhen2.stage, '2段');

  const a2Plat2 = lookupBarcode('9421902960017');
  assert.equal(a2Plat2.found, true);
  assert.equal(a2Plat2.brand_id, 'brand_a2');
  assert.equal(a2Plat2.stage, '2段');

  // 2. 新增国行爱他美卓傲 (8718117...) 精准 SKU 与前缀双重验证
  const aptZhuoao1 = lookupBarcode('8718117613861');
  assert.equal(aptZhuoao1.found, true);
  assert.equal(aptZhuoao1.brand_id, 'brand_aptamil');
  assert.equal(aptZhuoao1.sub_brand_id, 'sub_aptamil_cn');
  assert.equal(aptZhuoao1.product_line_id, 'pl_aptamil_zhuoao');
  assert.equal(aptZhuoao1.stage, '1段');

  const aptZhuoaoPrefix = lookupBarcode('8718117999999');
  assert.equal(aptZhuoaoPrefix.brand_id, 'brand_aptamil');
  assert.equal(aptZhuoaoPrefix.sub_brand_id, 'sub_aptamil_cn');

  // 3. 新增澳洲 Bubs 羊奶与草饲牛奶 (9338078...) 及美版 Bubs (08600067645...) 与 Nara (0860006...) 隔离验证
  const bubsGoat1 = lookupBarcode('9338078005537');
  assert.equal(bubsGoat1.found, true);
  assert.equal(bubsGoat1.brand_id, 'brand_bubs');
  assert.equal(bubsGoat1.product_line_id, 'pl_bubs_au_goat');
  assert.equal(bubsGoat1.stage, '1段');

  const bubsUsSupreme = lookupBarcode('0860006764562');
  assert.equal(bubsUsSupreme.found, true);
  assert.equal(bubsUsSupreme.brand_id, 'brand_bubs');

  const bubsUsPrefix = lookupBarcode('0860006764599');
  assert.equal(bubsUsPrefix.brand_id, 'brand_bubs');

  const naraUsPrefix = lookupBarcode('0860006123456');
  assert.equal(naraUsPrefix.brand_id, 'brand_nara');

  // 4. 爱尔兰达能爱他美 (539152247...) 与爱尔兰惠氏 (5391522...) 号段隔离验证
  const ieAptamil = lookupBarcode('5391522472778');
  assert.equal(ieAptamil.brand_id, 'brand_aptamil');
  const ieWyeth = lookupBarcode('5391522123456');
  assert.equal(ieWyeth.brand_id, 'brand_nestle');

  // 5. 12位残缺国产 69 码自动尾部补齐防误判验证 (690992635392 / 690992699999 -> 伊利塞纳牧，不误判为美国 UPC-A)
  const yili12Digit = lookupBarcode('690992635392');
  assert.equal(yili12Digit.brand_id, 'brand_yili');
  assert.equal(yili12Digit.market, 'CN');

  const yili12DigitPrefix = lookupBarcode('690992699999');
  assert.equal(yili12DigitPrefix.brand_id, 'brand_yili');
  assert.equal(yili12DigitPrefix.market, 'CN');

  // 6. 多国新号段覆盖验证：德国爱他美 (4056631)、加拿大/爱尔兰雅培 (0055325 / 5391523)、美版康多蜜儿 (0850045)、法版合生元 (3700763)、西版雀巢 (8445290)
  assert.equal(lookupBarcode('4056631003435').brand_id, 'brand_aptamil');
  assert.equal(lookupBarcode('0055325001218').brand_id, 'brand_abbott');
  assert.equal(lookupBarcode('5391523058162').brand_id, 'brand_abbott');
  assert.equal(lookupBarcode('0850045238001').brand_id, 'brand_kendamil');
  assert.equal(lookupBarcode('3700763535708').brand_id, 'brand_biostime');
  assert.equal(lookupBarcode('8445290098580').brand_id, 'brand_nestle');
});

test('36. 上线前体检修复验证：全角批号/零宽字符容错、Edge OCR 5MB/MIME 安全拦截、XSS 恶意链接拦截及安全响应头', async () => {
  // 1. 中文输入法全角字符与微信剪贴板零宽字符批号容错 (７Ｐ７ＩＤ２３３８ + 零宽字符 -> 7P7ID2338)
  const fullWidthVerify = evaluateRecallCheck(
    {
      brand: '伊利',
      productName: '港版伊利金领冠珍护铂金 3段',
      productType: 'FOLLOW_ON_FORMULA',
      countryOrMarket: 'HK',
      batchNumber: '７Ｐ７\u200BＩＤ２３３８'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(fullWidthVerify.normalizedInput.batchNumber, '7P7ID2338');
  assert.equal(fullWidthVerify.matchedRecords.length > 0, true);
  assert.equal(fullWidthVerify.matchedRecords[0].record.recall_id, 'CFS-HK-2026-618');

  // 2. 全角条形码数字自动转半角反查 (８７１８１１７６１３８６１ -> 8718117613861)
  const fullWidthBarcode = lookupBarcode('８７１８１１７\u200B６１３８６１');
  assert.equal(fullWidthBarcode.found, true);
  assert.equal(fullWidthBarcode.brand_id, 'brand_aptamil');
  assert.equal(fullWidthBarcode.product_line_id, 'pl_aptamil_zhuoao');

  // 3. parseUnifiedSearchQuery 缺省 records 参数时不抛异常
  const defaultRecordsParsed = parseUnifiedSearchQuery('爱他美 ２５１２６１Ｐ２');
  assert.equal(defaultRecordsParsed.input.batchNumber, '251261P2');

  // 4. Edge /api/ocr 拦截非法 MIME 类型与超过 5MB 的 Base64 载荷，并校验安全响应头
  const kv = new InMemoryKvNamespace();
  const badMimeRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'AAAA', mimeType: 'application/x-msdownload' })
    }),
    { RECALL_STORE_KV: kv }
  );
  assert.equal(badMimeRes.status, 400);
  assert.equal(badMimeRes.headers.get('X-Content-Type-Options'), 'nosniff');

  // 5. Edge /api/feedback 拦截 javascript: 伪协议恶意链接
  const xssFeedbackRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'BUG',
        message: 'test xss link',
        referenceUrl: 'javascript:alert(1)'
      })
    }),
    { RECALL_STORE_KV: kv }
  );
  assert.equal(xssFeedbackRes.status, 400);
});

test('38. 阶段 1：2026-11-27 雀巢 Alfamino Junior 1+ (53440017Y1) 精准命中、/api/cron/sync 密钥鉴权、KV 写入防抖与并发隔离验证', async () => {
  // 1. 2026-11-27 新西兰 MPI / 中国海关跨境监测召回：批号 53440017Y1 精准命中 FOUND_MATCH
  const alfaminoJuniorHit = evaluateRecallCheck(
    {
      brand: '雀巢',
      productName: '澳新版雀巢恩敏舒 Alfamino Junior 1+ 氨基酸幼儿特医配方粉 400g',
      productType: 'SPECIAL_MEDICAL',
      countryOrMarket: 'NZ',
      batchNumber: '53440017Y1',
      bestBeforeDate: '2027-12-10',
      packageSize: '400g',
      brandId: 'brand_nestle',
      subBrandId: 'sub_nestle_au',
      productLineId: 'pl_nestle_au_alfamino'
    },
    INITIAL_RECALL_RECORDS,
    INITIAL_DATA_SOURCES
  );
  assert.equal(alfaminoJuniorHit.status, 'FOUND_MATCH');
  assert.equal(
    alfaminoJuniorHit.matchedRecords[0].record.recall_id,
    'NZ-MPI-ALFAMINO-JUNIOR-2026-11'
  );

  // 2. /api/cron/sync 密钥鉴权（配置 CRON_SECRET 时未带或带错密钥返回 401，不输出通配符 CORS）
  let kvPutCount = 0;
  const innerKv = new InMemoryKvNamespace();
  const countingKv = {
    get: (key: string) => innerKv.get(key),
    put: async (key: string, value: string) => {
      kvPutCount++;
      await innerKv.put(key, value);
    }
  };
  const securedEnv = {
    RECALL_STORE_KV: countingKv,
    CRON_SECRET: 'cron-phase1-secret-2026',
    ADMIN_API_TOKEN: 'admin-phase1-secret-2026'
  };

  const unauthorizedCronRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/cron/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skipExternalNetwork: true })
    }),
    securedEnv
  );
  assert.equal(unauthorizedCronRes.status, 401);
  assert.equal(unauthorizedCronRes.headers.get('Access-Control-Allow-Origin'), null);

  // 3. 携带正确 X-Cron-Secret 首次同步 -> 200 且持久化到 KV（kvPersisted=true）
  const firstCronRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/cron/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cron-Secret': 'cron-phase1-secret-2026'
      },
      body: JSON.stringify({ skipExternalNetwork: true })
    }),
    securedEnv
  );
  assert.equal(firstCronRes.status, 200);
  assert.equal(firstCronRes.headers.get('Access-Control-Allow-Origin'), null);
  const firstCronJson = (await firstCronRes.json()) as {
    ok: boolean;
    kvPersisted: boolean;
    totalChanges: number;
  };
  assert.equal(firstCronJson.ok, true);
  assert.equal(firstCronJson.kvPersisted, true);
  const putsAfterFirstSync = kvPutCount;

  // 4. 紧接着再次同步且无新记录变化 -> 命中 KV 写入冷却保护，kvPersisted=false 且 kv.put 次数不增加
  const secondCronRes = await handleEdgeApiRequest(
    new Request('https://recall-edge.pages.dev/api/cron/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer admin-phase1-secret-2026'
      },
      body: JSON.stringify({ skipExternalNetwork: true })
    }),
    securedEnv
  );
  assert.equal(secondCronRes.status, 200);
  const secondCronJson = (await secondCronRes.json()) as {
    ok: boolean;
    kvPersisted: boolean;
    skippedKvWriteReason?: string;
  };
  assert.equal(secondCronJson.ok, true);
  assert.equal(secondCronJson.kvPersisted, false);
  assert.equal(secondCronJson.skippedKvWriteReason, 'NO_CHANGES_WITHIN_KV_WRITE_COOLDOWN');
  assert.equal(kvPutCount, putsAfterFirstSync);

  // 5. 并发抓取单源失败隔离 + 有新增记录时立刻写 KV（忽略冷却跳过限制）
  let concurrentPuts = 0;
  const mockKv2 = new InMemoryKvNamespace();
  const countingKv2 = {
    get: (key: string) => mockKv2.get(key),
    put: async (key: string, value: string) => {
      concurrentPuts++;
      await mockKv2.put(key, value);
    }
  };
  const store = new EdgeRecallStore(countingKv2);
  await store.ensureLoaded('2026-12-13T08:00:00Z');
  // 先做一次空同步，进入 6 小时 KV 写入冷却期
  await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-13T08:00:00Z',
    skipExternalNetwork: true
  });
  const putsBeforeNewRecord = concurrentPuts;

  // 模拟：HK CFS 返回 500 故障，同时 openFDA 返回 1 条全新召回记录
  const mockFetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (urlStr.includes('cfs.gov.hk')) {
      return new Response('Upstream Error', { status: 500 });
    }
    if (urlStr.includes('api.fda.gov')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              recall_number: 'H-9999-2026',
              product_description: 'TestBrand Infant Formula Powder 800g',
              recalling_firm: 'TestBrand Nutrition LLC',
              code_info: 'Lot 261213A1 Exp 12/2028',
              reason_for_recall: 'Precautionary microbiological recall test',
              report_date: '20261213',
              recall_initiation_date: '20261212',
              status: 'Ongoing'
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  const { summaries, meta } = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-13T08:10:00Z',
    maxRetries: 0,
    fetchImpl: mockFetch
  });

  const hkSummary = summaries.find((s) => s.id === 'hk-cfs-alerts');
  const fdaSummary = summaries.find((s) => s.id === 'us-fda-recalls');
  assert.equal(hkSummary?.status, 'FAILED');
  assert.equal(fdaSummary?.status, 'SUCCESS');
  assert.equal(fdaSummary?.insertedCount, 1);
  assert.equal(meta.totalInserted, 1);
  assert.equal(meta.kvPersisted, true);
  assert.equal(concurrentPuts, putsBeforeNewRecord + 1);
  assert.ok(store.getRecords().some((r) => r.recall_id === 'FDA-H-9999-2026'));
});

test('39. 阶段 2：德国 BVL lebensmittelwarnung.de RSS 解析过滤、英国 UK FSA 边缘同步、链接白名单校验与四源并发去重验证', async () => {
  // 1. 外部链接白名单安全校验（拦截 javascript: / http: / 非官方域名）
  assert.equal(
    sanitizeOfficialExternalUrl(
      'javascript:alert(1)',
      ['www.lebensmittelwarnung.de'],
      'https://www.lebensmittelwarnung.de/'
    ),
    'https://www.lebensmittelwarnung.de/'
  );
  assert.equal(
    sanitizeOfficialExternalUrl(
      'https://evil.example.com/fake.html',
      ['www.lebensmittelwarnung.de'],
      'https://www.lebensmittelwarnung.de/'
    ),
    'https://www.lebensmittelwarnung.de/'
  );
  assert.equal(
    sanitizeOfficialExternalUrl(
      'https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/01_Januar/260105_02_HE_Babynahrung/260105_02_HE_Babynahrung_Meldung.html',
      ['www.lebensmittelwarnung.de'],
      'https://www.lebensmittelwarnung.de/'
    ),
    'https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/01_Januar/260105_02_HE_Babynahrung/260105_02_HE_Babynahrung_Meldung.html'
  );

  // 2. 离线验证德国 BVL RSS 2.0 XML 解析、非奶粉辅食排除、批号/MHD 提取与恶意链接降级
  const sampleDeRssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Lebensmittelwarnung.de - Alle Bundesländer</title>
  <item>
    <title>BEBA- und ALFAMINO-Produkte (Update zu Netto)</title>
    <link>https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/01_Januar/260105_02_HE_Babynahrung/260105_02_HE_Babynahrung_Meldung.html</link>
    <pubDate>Fri, 11 Dec 2026 12:10:00 +0100</pubDate>
    <description><![CDATA[<b>Kontakt:</b> Nestlé Deutschland AG Verbraucherservice: +49 800 2344 944<br/><b>Grund der Meldung:</b> Gesundheitsschädliche Substanz<br/><b>Hersteller / Inverkehrbringer:</b> Nestlé Deutschland AG Frankfurt<br/><b>Produktbezeichnung/ -beschreibung:</b> Update vom 10. Dezember 2026: Rückruf des Produktes "BEBA PRE 800 Gramm". Die betroffenen Chargen und MHDs können der Pressemitteilung entnommen werden.<br/><b>Betroffene Bundesländer nach derzeitigem Stand:</b> Hessen, Bayern]]></description>
  </item>
  <item>
    <title>HiPP Bio Combiotik Anfangsmilch 600g</title>
    <link>https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/12_Dezember/261212_03_BY_Saeuglingsnahrung/261212_03_BY_Saeuglingsnahrung_Meldung.html</link>
    <pubDate>Sat, 12 Dec 2026 09:00:00 +0100</pubDate>
    <description><![CDATA[<b>Kontakt:</b> HiPP Kundenservice 0800 2229 333<br/><b>Grund der Meldung:</b> Mikrobiologische Abweichung<br/><b>Hersteller / Inverkehrbringer:</b> HiPP GmbH &amp; Co. Vertrieb KG<br/><b>Produktbezeichnung/ -beschreibung:</b> Säuglingsanfangsnahrung 600g, Chargennummer: L261205DE1, Mindesthaltbarkeitsdatum: 15.06.2028.<br/><b>Betroffene Bundesländer nach derzeitigem Stand:</b> Bayern]]></description>
  </item>
  <item>
    <title>Bio Fruchtmus Quetschbeutel Babynahrung Apfel</title>
    <link>https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/12_Dezember/261210_01_NW_Quetschbeutel/261210_01_NW_Quetschbeutel_Meldung.html</link>
    <pubDate>Thu, 10 Dec 2026 10:00:00 +0100</pubDate>
    <description><![CDATA[<b>Grund der Meldung:</b> Fremdkörper<br/><b>Hersteller / Inverkehrbringer:</b> Muster Obst GmbH<br/><b>Produktbezeichnung/ -beschreibung:</b> Obstbrei im Quetschbeutel für Babys (Babynahrung), kein Milchpulver.]]></description>
  </item>
  <item>
    <title>Säuglingsanfangsnahrung Test mit ungültigem Link</title>
    <link>https://evil.example.org/phish</link>
    <pubDate>Sat, 12 Dec 2026 10:00:00 +0100</pubDate>
    <description><![CDATA[<b>Grund der Meldung:</b> Test<br/><b>Hersteller / Inverkehrbringer:</b> Example Dairy GmbH<br/><b>Produktbezeichnung/ -beschreibung:</b> Säuglingsanfangsnahrung 400g, Charge: DE998877A.]]></description>
  </item>
</channel></rss>`;

  const parsedDe = parseGermanyLebensmittelwarnungRssXml(
    sampleDeRssXml,
    [],
    '2026-12-13T10:00:00Z'
  );
  assert.equal(parsedDe.scannedItemCount, 4);
  // 果泥袋 Quetschbeutel 必须被过滤排除，仅保留 3 条配方奶粉记录
  assert.equal(parsedDe.candidates.length, 3);

  const bebaRec = parsedDe.candidates.find((c) => c.recall_id === 'DE-LMW-260105-02-HE-BABYNAHRUNG');
  assert.ok(bebaRec);
  assert.equal(bebaRec.brand_id, 'brand_nestle');
  assert.deepEqual(bebaRec.related_sub_brand_ids, ['sub_nestle_de']);
  assert.equal(bebaRec.country_or_market, 'EU');
  assert.equal(bebaRec.package_size, '800g');
  assert.equal(bebaRec.recall_status, 'UPDATED');
  assert.equal(bebaRec.batch_list_complete, false);
  assert.ok(bebaRec.official_hotline?.includes('+49 800 2344 944'));

  const hippRec = parsedDe.candidates.find(
    (c) => c.recall_id === 'DE-LMW-261212-03-BY-SAEUGLINGSNAHRUNG'
  );
  assert.ok(hippRec);
  assert.equal(hippRec.brand_id, 'brand_hipp');
  assert.deepEqual(hippRec.related_sub_brand_ids, ['sub_hipp_de']);
  assert.ok(hippRec.affected_batch_numbers.includes('L261205DE1'));
  assert.ok(hippRec.affected_best_before_dates.includes('2028-06-15'));
  assert.equal(hippRec.batch_list_complete, true);

  const badLinkRec = parsedDe.candidates.find((c) => c.original_title.includes('ungültigem Link'));
  assert.ok(badLinkRec);
  assert.equal(badLinkRec.source_url, 'https://www.lebensmittelwarnung.de/');

  // 3. 四源并发同步集成验证（德国 BVL + 英国 UK FSA 成功，香港 CFS + openFDA 失败隔离）
  let kvPuts = 0;
  const rawKv = new InMemoryKvNamespace();
  const countingKv = {
    get: (key: string) => rawKv.get(key),
    put: async (key: string, value: string) => {
      kvPuts++;
      await rawKv.put(key, value);
    }
  };
  const store = new EdgeRecallStore(countingKv);
  await store.ensureLoaded('2026-12-13T10:00:00Z');

  const requestedUrls: string[] = [];
  const phase2MockFetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    requestedUrls.push(urlStr);

    if (urlStr.includes('lebensmittelwarnung.de')) {
      return new Response(sampleDeRssXml, {
        status: 200,
        headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' }
      });
    }
    if (urlStr.includes('data.food.gov.uk/food-alerts/id?search=formula')) {
      return new Response(
        JSON.stringify({
          items: [
            { notation: 'FSA-PRIN-99-2026', title: 'Danone recalls Aptamil Follow On Milk 800g' },
            { notation: '../../etc/passwd', title: 'Invalid traversal notation should be dropped' }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (urlStr.includes('data.food.gov.uk/food-alerts/id/FSA-PRIN-99-2026.json')) {
      return new Response(
        JSON.stringify({
          items: [
            {
              title: 'Danone recalls Aptamil Follow On Milk 800g',
              created: '2026-12-12',
              modified: '2026-12-12T14:00:00Z',
              alertURL: 'http://evil.test/spoof',
              reportingBusiness: { commonName: 'Danone UK' },
              problem: [{ riskStatement: 'Possible presence of cereulide toxin' }],
              consumerAdvice: 'Do not feed to babies and return to store.',
              productDetails: [
                {
                  productName: 'Aptamil Follow On Milk Stage 2',
                  packSizeDescription: '800g',
                  batchDescription: [
                    { batchCode: 'UK261213A*', bestBeforeDescription: '10 December 2027' }
                  ]
                }
              ]
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('Service Unavailable', { status: 503 });
  }) as typeof fetch;

  const firstRun = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-13T10:05:00Z',
    maxRetries: 0,
    fetchImpl: phase2MockFetch
  });

  // 路径穿越 notation 绝不能发起详情请求
  assert.equal(
    requestedUrls.some((u) => u.includes('passwd')),
    false
  );

  const deSummary = firstRun.summaries.find((s) => s.id === 'de-lebensmittelwarnung-rss');
  const ukSummary = firstRun.summaries.find((s) => s.id === 'uk-fsa-alerts');
  const hkSummary = firstRun.summaries.find((s) => s.id === 'hk-cfs-alerts');
  const fdaSummary = firstRun.summaries.find((s) => s.id === 'us-fda-recalls');
  assert.equal(deSummary?.status, 'SUCCESS');
  assert.equal(deSummary?.insertedCount, 3);
  assert.equal(ukSummary?.status, 'SUCCESS');
  assert.equal(ukSummary?.insertedCount, 1);
  assert.equal(hkSummary?.status, 'FAILED');
  assert.equal(fdaSummary?.status, 'FAILED');
  assert.equal(firstRun.meta.totalInserted, 4);
  assert.equal(firstRun.meta.kvPersisted, true);

  // 未启用的欧盟 RASFF 占位源必须保持 DEGRADED，不被德国源成功误改状态
  const rasffDs = store
    .getDataSources(30 * 60 * 1000, '2026-12-13T10:05:00Z')
    .find((d) => d.id === 'eu-rasff-portal');
  assert.equal(rasffDs?.health_status, 'DEGRADED');

  // UK FSA 非法 alertURL 已安全回退至官方 food.gov.uk 域名
  const ukRecord = store.getRecords().find((r) => r.recall_id === 'UK-FSA-PRIN-99-2026');
  assert.ok(ukRecord);
  assert.equal(
    ukRecord.source_url,
    'https://www.food.gov.uk/news-alerts/alert/fsa-prin-99-2026'
  );
  assert.equal(ukRecord.brand_id, 'brand_aptamil');
  assert.ok(ukRecord.affected_batch_numbers.includes('UK261213A'));

  // 4. 二次重复同步相同数据 -> 全部去重（新增 0，更新 0），且命中 KV 冷却期跳过写入
  const putsAfterFirstRun = kvPuts;
  const secondRun = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-13T10:15:00Z',
    maxRetries: 0,
    fetchImpl: phase2MockFetch
  });
  assert.equal(secondRun.meta.totalInserted, 0);
  assert.equal(secondRun.meta.totalUpdated, 0);
  assert.equal(secondRun.meta.kvPersisted, false);
  assert.equal(kvPuts, putsAfterFirstRun);

  // 5. 核验引擎联调：德版 HiPP 精确批号命中 FOUND_MATCH，德版 BEBA 缺完整批号清单返回 POSSIBLE_MATCH，英版 Aptamil 精准命中 FOUND_MATCH
  const syncedRecords = store.getRecords();
  const syncedSources = store.getDataSources(30 * 60 * 1000, '2026-12-13T10:15:00Z');

  const deHippCheck = evaluateRecallCheck(
    {
      brand: '喜宝 HiPP',
      productName: 'HiPP Bio Combiotik Anfangsmilch 600g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'EU',
      batchNumber: 'L261205DE1',
      packageSize: '600g',
      brandId: 'brand_hipp'
    },
    syncedRecords,
    syncedSources,
    { nowIso: '2026-12-13T10:20:00Z' }
  );
  assert.equal(deHippCheck.status, 'FOUND_MATCH');
  assert.equal(
    deHippCheck.matchedRecords[0].record.recall_id,
    'DE-LMW-261212-03-BY-SAEUGLINGSNAHRUNG'
  );

  const deBebaCheck = evaluateRecallCheck(
    {
      brand: '雀巢',
      productName: 'BEBA PRE 800g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'EU',
      batchNumber: 'ANYBATCH123',
      packageSize: '800g',
      brandId: 'brand_nestle'
    },
    syncedRecords,
    syncedSources,
    { nowIso: '2026-12-13T10:20:00Z' }
  );
  assert.equal(deBebaCheck.status, 'POSSIBLE_MATCH');
  assert.ok(
    deBebaCheck.matchedRecords.some(
      (m) => m.record.recall_id === 'DE-LMW-260105-02-HE-BABYNAHRUNG'
    )
  );

  const ukAptamilCheck = evaluateRecallCheck(
    {
      brand: 'Aptamil',
      productName: 'Aptamil Follow On Milk Stage 2',
      productType: 'FOLLOW_ON_FORMULA',
      countryOrMarket: 'UK',
      batchNumber: 'UK261213A',
      packageSize: '800g',
      brandId: 'brand_aptamil'
    },
    syncedRecords,
    syncedSources,
    { nowIso: '2026-12-13T10:20:00Z' }
  );
  assert.equal(ukAptamilCheck.status, 'FOUND_MATCH');
  assert.equal(ukAptamilCheck.matchedRecords[0].record.recall_id, 'UK-FSA-PRIN-99-2026');
});

test('40. 阶段 3：香港 CFS 食物事故报表 PDF 索引、澳洲 FSANZ 实时抓取、新西兰 MPI 批号解析与 WAF 自动降级六源并发验证', async () => {
  // 1. 香港 CFS 食物事故报表 (fi_list.html) 离线解析：去重 20261130_1.pdf、过滤非奶粉、收录新跨国 PDF 警报并拦截越权链接
  const sampleCfsFiHtml = `
  <html><body>
  <table>
    <tr>
      <td class="subHeader">13.12.2026</td>
      <td><ul>
        <li><a href="/english/rc/subject/files/20261213_1.pdf">A notice regarding a recall of Aptamil Gold+ Stage 1 infant formula (900g) in New Zealand by New Zealand Food Safety (MPI) due to possible contamination</a></li>
        <li><a href="/english/rc/subject/files/20261213_2.pdf">A notice regarding a recall of Manuka Honey and Cream Style Corn in Australia</a></li>
        <li><a href="/english/rc/subject/files/../../etc/passwd.pdf">Infant formula traversal test</a></li>
        <li><a href="https://evil.example.com/20261213_9.pdf">Infant formula off-host test</a></li>
      </ul></td>
    </tr>
    <tr>
      <td class="subHeader">30.11.2026</td>
      <td><ul>
        <li><a href="/english/rc/subject/files/20261130_1.pdf">A notice regarding a recall of Nestle Alfamino Junior 1+ infant formula in New Zealand by New Zealand Food Safety (MPI)</a></li>
      </ul></td>
    </tr>
  </table>
  </body></html>`;

  const parsedFi = parseHkCfsFoodIncidentListHtml(
    sampleCfsFiHtml,
    INITIAL_RECALL_RECORDS,
    '2026-12-13T12:00:00Z'
  );
  // 20261130_1.pdf 已在基准库 NZ-MPI-ALFAMINO-JUNIOR-2026-11 中存在，必须自动去重
  assert.equal(parsedFi.deduplicatedCount, 1);
  // 蜂蜜/玉米、路径穿越、非官方域名均必须被过滤，仅产出 1 条新 PDF 索引
  assert.equal(parsedFi.candidates.length, 1);
  const newFiRec = parsedFi.candidates[0];
  assert.equal(newFiRec.recall_id, 'CFS-FI-20261213-1');
  assert.equal(newFiRec.country_or_market, 'NZ');
  assert.equal(newFiRec.brand_id, 'brand_aptamil');
  assert.equal(newFiRec.batch_list_complete, false);
  assert.equal(
    newFiRec.source_url,
    'https://www.cfs.gov.hk/english/rc/subject/files/20261213_1.pdf'
  );

  // 2. 澳洲 FSANZ 列表页 + 详情页 HTML 离线解析：排除非奶粉、精准提取批号与 Use By 日期
  const sampleAuListHtml = `
  <html><body>
    <a href="/food-recalls/recall-alert/tasmanian-mussels-2026">Tasmanian Mussels 1kg</a>
    <a href="/food-recalls/recall-alert/bubs-organic-grass-fed-infant-formula">Bubs Organic Grass Fed Infant Formula Stage 1 800g</a>
    <a href="/food-recalls/recall-alert/../../etc/passwd">Invalid infant formula traversal</a>
  </body></html>`;
  const auLinks = parseAuFsanzRecallListHtml(sampleAuListHtml);
  assert.equal(auLinks.length, 1);
  assert.equal(auLinks[0].path, '/food-recalls/recall-alert/bubs-organic-grass-fed-infant-formula');

  const sampleAuDetailHtml = `
  <html><body><main>
    <h1>Bubs Organic Grass Fed Infant Formula Stage 1 800g</h1>
    <div>Recall published: 12 December 2026</div>
    <div>Product: Bubs Organic Grass Fed Infant Formula Stage 1 800g</div>
    <div>Business: Bubs Australia Ltd</div>
    <div>Date marking(s): Batch AU261201B1, Use By 15 March 2028</div>
    <div>Problem: Precautionary microbial detection in a single production batch.</div>
    <div>Food safety hazard: Potential gastrointestinal illness in infants.</div>
    <div>What to do: Do not feed to infants and return to place of purchase for a full refund.</div>
    <div>Further information: Contact 1800 282 728</div>
  </main></body></html>`;
  const auRec = parseAuFsanzRecallDetailHtml(
    sampleAuDetailHtml,
    'https://www.foodstandards.gov.au/food-recalls/recall-alert/bubs-organic-grass-fed-infant-formula',
    auLinks[0].title,
    INITIAL_RECALL_RECORDS,
    '2026-12-13T12:00:00Z'
  );
  assert.ok(auRec);
  assert.equal(auRec.country_or_market, 'AU');
  assert.equal(auRec.brand_id, 'brand_bubs');
  assert.equal(auRec.announcement_date, '2026-12-12');
  assert.ok(auRec.affected_batch_numbers.includes('AU261201B1'));
  assert.ok(auRec.affected_best_before_dates.includes('2028-03-15'));
  assert.equal(auRec.batch_list_complete, true);

  // 3. 新西兰 MPI 列表页 + 详情页 HTML 离线解析与 Incapsula WAF 探测
  const sampleMpiListHtml = `
  <html><body>
    <a href="/food-safety-home/food-recalls-and-complaints/recalled-food-products/nestle-alfamino-junior-1-plus">Nestle Alfamino Junior 1+ specialty formula 400g</a>
    <a href="/food-safety-home/food-recalls-and-complaints/recalled-food-products/karicare-gold-plus-stage-2-follow-on-formula">Karicare Gold+ Stage 2 Follow-on Formula 900g</a>
    <a href="/food-safety-home/food-recalls-and-complaints/recalled-food-products/../../bad-infant-formula">Traversal infant formula</a>
    <a href="/food-safety-home/food-recalls-and-complaints/recalled-food-products/fresh-oysters-nz">Fresh Oysters</a>
  </body></html>`;
  const mpiLinks = parseNzMpiRecallListHtml(sampleMpiListHtml);
  assert.equal(mpiLinks.length, 2);
  assert.equal(
    mpiLinks.some((l) => l.path.includes('..')),
    false
  );

  // 3a. Alfamino Junior 1+ 批号 53440017Y1 应自动关联既有基准记录 NZ-MPI-ALFAMINO-JUNIOR-2026-11
  const sampleMpiAlfaminoDetail = `
  <html><body><main>
    <h1>Nestle Alfamino Junior 1+ specialty infant formula 400g</h1>
    <p>Date published: 27 November 2026</p>
    <p>Affected batch number: 53440017Y1. Use by: 10 December 2027.</p>
    <p>Reason for recall: Precautionary microbiological concern.</p>
    <p>Consumer advice: Do not consume and return for refund. Call 0800 830 840.</p>
  </main></body></html>`;
  const mpiAlfamino = parseNzMpiRecallDetailHtml(
    sampleMpiAlfaminoDetail,
    'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/nestle-alfamino-junior-1-plus',
    mpiLinks[0].title,
    INITIAL_RECALL_RECORDS,
    '2026-12-13T12:00:00Z'
  );
  assert.ok(mpiAlfamino);
  assert.equal(mpiAlfamino.recall_id, 'NZ-MPI-ALFAMINO-JUNIOR-2026-11');
  assert.ok(mpiAlfamino.affected_batch_numbers.includes('53440017Y1'));
  assert.ok(mpiAlfamino.affected_best_before_dates.includes('2027-12-10'));

  // 3b. 全新 NZ MPI 召回精准提取批号
  const sampleMpiNewDetail = `
  <html><body><main>
    <h1>Karicare Gold+ Stage 2 Follow-on Formula 900g</h1>
    <p>Date published: 12 December 2026</p>
    <p>Affected Batch: NZ261209K2, Use by: 20 November 2027.</p>
    <p>Reason for recall: Potential foreign matter.</p>
  </main></body></html>`;
  const mpiNew = parseNzMpiRecallDetailHtml(
    sampleMpiNewDetail,
    'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/karicare-gold-plus-stage-2-follow-on-formula',
    mpiLinks[1].title,
    INITIAL_RECALL_RECORDS,
    '2026-12-13T12:00:00Z'
  );
  assert.ok(mpiNew);
  assert.equal(mpiNew.country_or_market, 'NZ');
  assert.ok(mpiNew.affected_batch_numbers.includes('NZ261209K2'));
  assert.ok(mpiNew.affected_best_before_dates.includes('2027-11-20'));
  assert.equal(mpiNew.batch_list_complete, true);

  // 3c. Imperva/Incapsula WAF HTML 探测
  const incapsulaHtml =
    '<html style="height:100%"><head><meta name="ROBOTS" content="NOINDEX, NOFOLLOW"><script src="/_Incapsula_Resource?SWJIYLWA=719d34d31c8e3a6e6fffd425f7e032f3"></script></head><body>Request unsuccessful. Incapsula incident ID: 12345</body></html>';
  assert.equal(isBotChallengeOrWafHtml(incapsulaHtml), true);
  assert.equal(isBotChallengeOrWafHtml(sampleAuListHtml), false);

  // 4. 六源并发同步集成测试：模拟新西兰 MPI 触发 Incapsula WAF 降级、香港 CFS fi_list 联动补位、澳洲 FSANZ 实时抓回新批号
  let kvPuts = 0;
  const rawKv = new InMemoryKvNamespace();
  const countingKv = {
    get: (key: string) => rawKv.get(key),
    put: async (key: string, value: string) => {
      kvPuts++;
      await rawKv.put(key, value);
    }
  };
  const store = new EdgeRecallStore(countingKv);
  await store.ensureLoaded('2026-12-13T12:00:00Z');

  const phase3MockFetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (urlStr.includes('whatsnew_fa.html')) {
      return new Response('<html><body><table></table></body></html>', { status: 200 });
    }
    if (urlStr.includes('fi_list.html')) {
      return new Response(sampleCfsFiHtml, { status: 200 });
    }
    if (urlStr.includes('foodstandards.gov.au/food-recalls/recalls')) {
      return new Response(sampleAuListHtml, { status: 200 });
    }
    if (urlStr.includes('foodstandards.gov.au/food-recalls/recall-alert/bubs-organic-grass-fed-infant-formula')) {
      return new Response(sampleAuDetailHtml, { status: 200 });
    }
    if (urlStr.includes('mpi.govt.nz')) {
      return new Response(incapsulaHtml, { status: 200 });
    }
    if (urlStr.includes('api.fda.gov')) {
      return new Response(JSON.stringify({ results: [] }), { status: 200 });
    }
    if (urlStr.includes('data.food.gov.uk')) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    if (urlStr.includes('lebensmittelwarnung.de')) {
      return new Response('<?xml version="1.0"?><rss version="2.0"><channel></channel></rss>', {
        status: 200
      });
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  const firstRun = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-13T12:05:00Z',
    maxRetries: 0,
    fetchImpl: phase3MockFetch
  });

  const hkSum = firstRun.summaries.find((s) => s.id === 'hk-cfs-alerts');
  const auSum = firstRun.summaries.find((s) => s.id === 'au-fsanz-recalls');
  const nzSum = firstRun.summaries.find((s) => s.id === 'nz-mpi-recalls');
  assert.equal(hkSum?.status, 'SUCCESS');
  assert.equal(hkSum?.insertedCount, 1);
  assert.equal(auSum?.status, 'SUCCESS');
  assert.equal(auSum?.insertedCount, 1);
  // NZ MPI 返回 Incapsula WAF 时平滑降级并标记 SUCCESS（而非 FAILED），避免误触发 CHECK_INCOMPLETE
  assert.equal(nzSum?.status, 'SUCCESS');
  assert.ok(nzSum?.message.includes('WAF'));
  assert.equal(firstRun.meta.totalInserted, 2);
  assert.equal(firstRun.meta.kvPersisted, true);

  // 5. 核验引擎联调：澳洲 FSANZ 批号精准命中 FOUND_MATCH；香港 CFS fi_list 联动的新西兰 Aptamil PDF 警报返回 POSSIBLE_MATCH 且直链官方 PDF
  const syncedRecords = store.getRecords();
  const syncedSources = store.getDataSources(30 * 60 * 1000, '2026-12-13T12:05:00Z');

  const auCheck = evaluateRecallCheck(
    {
      brand: 'Bubs',
      productName: 'Bubs Organic Grass Fed Infant Formula Stage 1 800g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'AU',
      batchNumber: 'AU261201B1',
      packageSize: '800g',
      brandId: 'brand_bubs'
    },
    syncedRecords,
    syncedSources,
    { nowIso: '2026-12-13T12:10:00Z' }
  );
  assert.equal(auCheck.status, 'FOUND_MATCH');
  assert.ok(auCheck.matchedRecords[0].record.affected_batch_numbers.includes('AU261201B1'));

  const nzPdfCheck = evaluateRecallCheck(
    {
      brand: 'Aptamil',
      productName: 'Aptamil Gold+ Stage 1 infant formula 900g',
      productType: 'INFANT_FORMULA',
      countryOrMarket: 'NZ',
      batchNumber: 'ANYNZBATCH99',
      packageSize: '900g',
      brandId: 'brand_aptamil'
    },
    syncedRecords,
    syncedSources,
    { nowIso: '2026-12-13T12:10:00Z' }
  );
  assert.equal(nzPdfCheck.status, 'POSSIBLE_MATCH');
  const fiMatch = nzPdfCheck.matchedRecords.find((m) => m.record.recall_id === 'CFS-FI-20261213-1');
  assert.ok(fiMatch);
  assert.equal(
    fiMatch.record.source_url,
    'https://www.cfs.gov.hk/english/rc/subject/files/20261213_1.pdf'
  );

  // 6. 二次重复同步相同数据 -> 全量去重 + 冷却期跳过 KV 写入
  const putsAfterFirst = kvPuts;
  const secondRun = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-13T12:15:00Z',
    maxRetries: 0,
    fetchImpl: phase3MockFetch
  });
  assert.equal(secondRun.meta.totalInserted, 0);
  assert.equal(secondRun.meta.totalUpdated, 0);
  assert.equal(secondRun.meta.kvPersisted, false);
  assert.equal(kvPuts, putsAfterFirst);
});

test('41. 官方来源链接“直达优先”回归验证：11-27 MPI 直达页、KV 旧目录缓存自动升级、去重永不降级及德源 guid 直达回退', async () => {
  const mpiDirectUrl =
    'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/nestle-brand-alfamino-junior-1-years-recalled-due-to-the-presence-of-cereulide';
  const mpiDirUrl =
    'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/';

  // 1. 基准库 11-27 新西兰 MPI 与 2022 雅培 FDA 均已指向官方直达详情页
  const nzBase = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'NZ-MPI-ALFAMINO-JUNIOR-2026-11');
  assert.equal(nzBase?.source_url, mpiDirectUrl);
  const abbottBase = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'FDA-ABBOTT-STURGIS-2022');
  assert.equal(
    abbottBase?.source_url,
    'https://www.fda.gov/food/outbreaks-foodborne-illness/fda-investigation-cronobacter-infections-powdered-infant-formula-february-2022'
  );

  // 2. 目录页识别与直达优先选择策略
  assert.equal(isGenericDirectoryOrPortalUrl(mpiDirUrl), true);
  assert.equal(isGenericDirectoryOrPortalUrl(mpiDirectUrl), false);
  assert.equal(preferMoreSpecificOfficialUrl(mpiDirUrl, mpiDirectUrl), mpiDirectUrl);
  assert.equal(preferMoreSpecificOfficialUrl(mpiDirectUrl, mpiDirUrl), mpiDirectUrl);

  // 3. deduplicateAndUpsertRecord：目录页可自动升级为直达页，且已有直达页不会被目录页覆盖降级
  const dirRecord: RecallRecord = {
    ...nzBase!,
    source_url: mpiDirUrl
  };
  const upgraded = deduplicateAndUpsertRecord([dirRecord], nzBase!, '2026-12-14T00:00:00Z');
  assert.equal(upgraded.outcome.action, 'UPDATED');
  assert.equal(upgraded.records[0].source_url, mpiDirectUrl);

  const downgradeAttempt = deduplicateAndUpsertRecord(
    upgraded.records,
    { ...nzBase!, source_url: mpiDirUrl, recall_status: 'UPDATED' },
    '2026-12-14T01:00:00Z'
  );
  assert.equal(downgradeAttempt.records[0].source_url, mpiDirectUrl);

  // 4. Cloudflare KV 旧缓存自愈：即使线上 KV 里仍存着旧的 MPI 上级目录链接，读取合并后也立即升级为直达详情页
  const kv = new InMemoryKvNamespace();
  await kv.put(
    RECALL_STORE_KV_KEY,
    JSON.stringify({
      records: [dirRecord],
      dataSources: INITIAL_DATA_SOURCES,
      manualSubmissions: [],
      auditLogs: [],
      feedbacks: [],
      updatedAt: '2026-12-13T12:00:00Z'
    })
  );
  const hydratedStore = new EdgeRecallStore(kv);
  await hydratedStore.ensureLoaded('2026-12-14T00:00:00Z');
  const hydratedNz = hydratedStore
    .getRecords()
    .find((r) => r.recall_id === 'NZ-MPI-ALFAMINO-JUNIOR-2026-11');
  assert.equal(hydratedNz?.source_url, mpiDirectUrl);

  // 5. 德国 BVL RSS：当 <link> 缺失或为首页但 <guid> 为直达详情页时，自动采用 <guid> 直达链接
  const deGuidRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>BEBA PRE Anfangsmilch 800g</title>
    <link>https://www.lebensmittelwarnung.de/</link>
    <guid>https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/12_Dezember/261214_01_BY_Beba/261214_01_BY_Beba_Meldung.html</guid>
    <pubDate>Mon, 14 Dec 2026 08:00:00 +0100</pubDate>
    <description><![CDATA[<b>Grund der Meldung:</b> Vorsorglicher Rückruf<br/><b>Produktbezeichnung:</b> Säuglingsanfangsnahrung 800g, Charge: L261214DE1.]]></description>
  </item>
</channel></rss>`;
  const parsedDeGuid = parseGermanyLebensmittelwarnungRssXml(deGuidRss, [], '2026-12-14T08:00:00Z');
  assert.equal(parsedDeGuid.candidates.length, 1);
  assert.equal(
    parsedDeGuid.candidates[0].source_url,
    'https://www.lebensmittelwarnung.de/___lebensmittelwarnung.de/Meldungen/2026/12_Dezember/261214_01_BY_Beba/261214_01_BY_Beba_Meldung.html'
  );
});

test('42. AI 召回标题与纯中文摘要标准化流水线：核心核验事实不可篡改、KV 持久化、二次同步零重复调用与异常降级', async () => {
  // 1. 内置精校基准记录跳过 AI；未标准化的德语同步记录需要 AI 标准化
  const curatedBase = INITIAL_RECALL_RECORDS[0];
  assert.equal(needsAiRecallLocalization(curatedBase), false);

  const rawGermanRecord: RecallRecord = {
    ...curatedBase,
    recall_id: 'DE-LMW-2026-BEBA-NETTO',
    country_or_market: 'EU',
    source_name: '德国联邦消费者保护与食品安全局 (BVL / Lebensmittelwarnung)',
    source_type: 'REGULATOR',
    source_url: 'https://www.lebensmittelwarnung.de/Meldungen/2026/12/beba_netto.html',
    product_brand: 'Nestlé Deutschland AG',
    product_name: 'BEBA- und ALFAMINO-Produkte (Update zu Netto)',
    product_name_original: 'BEBA- und ALFAMINO-Produkte (Update zu Netto)',
    product_name_zh: '德国 BVL 召回通告：BEBA- und ALFAMINO-Produkte (Update zu Netto)',
    recall_title: 'BEBA- und ALFAMINO-Produkte (Update zu Netto)',
    original_title: 'BEBA- und ALFAMINO-Produkte (Update zu Netto)',
    original_language: 'de',
    package_size: '详见官方公告',
    affected_batch_numbers: ['DE5344001'],
    affected_batches: ['DE5344001'],
    affected_best_before_dates: ['2027-11-30'],
    affected_date_codes: [],
    batch_list_complete: true,
    hazard_description: 'Gesundheitsschädliche Substanz',
    recall_reason: 'Gesundheitsschädliche Substanz',
    translated_summary:
      '【德国 BVL 实时同步通告 · 2026-12-11】BEBA- und ALFAMINO-Produkte (Update zu Netto)；原因：Gesundheitsschädliche Substanz。',
    announcement_date: '2026-12-11',
    source_published_at: '2026-12-11T08:00:00Z',
    source_updated_at: '2026-12-11T08:00:00Z',
    content_hash: ''
  };
  rawGermanRecord.content_hash = computeDeterministicContentHash(rawGermanRecord);

  assert.equal(needsAiRecallLocalization(rawGermanRecord), true);

  // 2. 确定性优先品牌归并：即使 AI 误输出“雀巢德国”或“BEBA”，仍统一归并至“雀巢”
  assert.equal(reconcileCanonicalChineseBrand(rawGermanRecord, '雀巢德国'), '雀巢');
  assert.equal(reconcileCanonicalChineseBrand(rawGermanRecord, 'BEBA'), '雀巢');

  // 3. 非中文/异常 AI 输出必须被拒绝（返回 null）
  assert.equal(
    applyAiLocalizationToRecord(
      rawGermanRecord,
      {
        recall_id: rawGermanRecord.recall_id,
        unified_title_zh: 'German BEBA Recall',
        brand_zh: 'Nestle',
        summary_zh: 'Still English only summary without Chinese'
      },
      '2026-12-14T10:00:00Z'
    ),
    null
  );

  // 4. 合法中文 AI 输出合并：严格保留核心核验事实字段与原始上游 content_hash
  const localized = applyAiLocalizationToRecord(
    rawGermanRecord,
    {
      recall_id: rawGermanRecord.recall_id,
      unified_title_zh: '德国版 · 雀巢 BEBA / 恩敏舒 Alfamino 婴幼儿配方奶粉（Netto 渠道更新）',
      brand_zh: '雀巢德国',
      package_size_normalized: '800g',
      summary_zh:
        '德国联邦消费者保护与食品安全局更新召回提示，涉及 Netto 渠道销售的雀巢 BEBA 及恩敏舒部分婴幼儿配方奶粉，原因是可能存在有害健康物质，请勿继续喂食并核对官方批号清单。',
      recall_reason_zh: '产品可能含有对婴幼儿健康有害的物质，监管机构更新了 Netto 零售渠道信息。',
      hazard_zh: '可能存在对健康有害的物质风险',
      consumer_instructions_zh: '请立即停用对应批次产品，并持包装前往购买门店或联系品牌方退货。'
    },
    '2026-12-14T10:00:00Z'
  );
  assert.ok(localized);
  assert.equal(localized.recall_id, rawGermanRecord.recall_id);
  assert.equal(localized.source_url, rawGermanRecord.source_url);
  assert.deepEqual(localized.affected_batch_numbers, ['DE5344001']);
  assert.equal(localized.batch_list_complete, true);
  assert.equal(localized.content_hash, rawGermanRecord.content_hash);
  assert.equal(localized.product_brand, '雀巢');
  assert.equal(localized.package_size, '800g');
  assert.equal(localized.ai_normalization_version, AI_RECALL_NORMALIZATION_VERSION);
  assert.equal(needsAiRecallLocalization(localized), false);

  // 5. 端到端边缘同步流水线验证：首次同步触发单次批量 AI 标准化并写入 KV，二次同步相同德源 RSS 零重复调用 AI
  const mockRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>BEBA- und ALFAMINO-Produkte (Update zu Netto)</title>
    <link>https://www.lebensmittelwarnung.de/Meldungen/2026/12/beba_netto_live.html</link>
    <pubDate>Fri, 11 Dec 2026 08:00:00 +0100</pubDate>
    <description><![CDATA[<b>Grund der Meldung:</b> Gesundheitsschädliche Substanz<br/><b>Inverkehrbringer:</b> Nestlé Deutschland AG<br/><b>Produktbezeichnung:</b> Säuglingsnahrung BEBA 800g, Charge: DE5344009.]]></description>
  </item>
</channel></rss>`;

  const mockFetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('lebensmittelwarnung.de')) {
      return new Response(mockRss, { status: 200, headers: { 'Content-Type': 'application/xml' } });
    }
    return new Response('<html><body></body></html>', { status: 200 });
  }) as typeof fetch;

  const kv = new InMemoryKvNamespace();
  const store = new EdgeRecallStore(kv);

  let aiBatchCalls = 0;
  const mockAiBatchFn = async (targets: RecallRecord[]) => {
    aiBatchCalls++;
    return targets.map((t) => ({
      recall_id: t.recall_id,
      unified_title_zh: '德国版 · 雀巢 BEBA / 恩敏舒 Alfamino 婴幼儿配方奶粉 800g（Netto 渠道更新）',
      brand_zh: '雀巢',
      package_size_normalized: '800g',
      summary_zh:
        '德国官方通报更新 Netto 渠道涉事雀巢 BEBA 及恩敏舒婴幼儿配方奶粉召回信息，因检出潜在有害物质，请家长立即停用并对照官方公告核验罐底批号。',
      recall_reason_zh: '可能含有对健康有害的物质。',
      hazard_zh: '潜在有害物质风险',
      consumer_instructions_zh: '停止喂食涉事批次并联系渠道退换。'
    }));
  };

  const run1 = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-14T10:00:00Z',
    maxRetries: 0,
    fetchImpl: mockFetch,
    aiGenerateBatchFn: mockAiBatchFn
  });
  assert.equal(run1.meta.totalInserted, 1);
  assert.equal(run1.meta.aiEnrichedCount, 1);
  assert.equal(run1.meta.kvPersisted, true);
  assert.equal(aiBatchCalls, 1);

  const enrichedDe = store
    .getRecords()
    .find((r) => r.source_url === 'https://www.lebensmittelwarnung.de/Meldungen/2026/12/beba_netto_live.html');
  assert.ok(enrichedDe);
  assert.equal(enrichedDe.product_brand, '雀巢');
  assert.ok(enrichedDe.recall_title?.startsWith('德国版 · 雀巢'));
  assert.equal(enrichedDe.translated_summary.includes('Gesundheitsschädliche'), false);

  // 6. 二次同步相同德源 RSS：raw content_hash 命中去重，不覆盖 AI 中文结果，0 次额外 AI 调用，且跳过冷却期内 KV 写入
  const run2 = await performIncrementalOfficialSyncWithMeta(store, {
    nowIso: '2026-12-14T10:15:00Z',
    maxRetries: 0,
    fetchImpl: mockFetch,
    aiGenerateBatchFn: mockAiBatchFn
  });
  assert.equal(run2.meta.totalInserted, 0);
  assert.equal(run2.meta.totalUpdated, 0);
  assert.equal(run2.meta.aiEnrichedCount, 0);
  assert.equal(run2.meta.kvPersisted, false);
  assert.equal(aiBatchCalls, 1);

  // 从 KV 重新加载的新实例同样保留 AI 标准化结果，不再重复触发 AI
  const reloadedStore = new EdgeRecallStore(kv);
  await reloadedStore.ensureLoaded('2026-12-14T10:20:00Z');
  const reloadedDe = reloadedStore
    .getRecords()
    .find((r) => r.source_url === 'https://www.lebensmittelwarnung.de/Meldungen/2026/12/beba_netto_live.html');
  assert.equal(reloadedDe?.ai_normalization_version, AI_RECALL_NORMALIZATION_VERSION);
  assert.ok(reloadedDe?.recall_title?.startsWith('德国版 · 雀巢'));

  // 7. AI 上游报错时优雅降级：不影响同步主流程，且保留原始记录
  const fallbackStore = new EdgeRecallStore(new InMemoryKvNamespace());
  const fallbackRun = await performIncrementalOfficialSyncWithMeta(fallbackStore, {
    nowIso: '2026-12-14T11:00:00Z',
    maxRetries: 0,
    fetchImpl: mockFetch,
    aiGenerateBatchFn: async () => {
      throw new Error('Simulated Gemini upstream 503');
    }
  });
  assert.equal(fallbackRun.meta.totalInserted, 1);
  assert.equal(fallbackRun.meta.aiEnrichedCount, 0);
  assert.ok(fallbackRun.meta.aiEnrichmentError?.includes('503'));

  // 8. 模型自动降级与动态自发现回归验证：
  // 8a. 优先自定义 GEMINI_MODEL，自动剔除已退役模型（如 gemini-2.5-flash）
  assert.deepEqual(buildCandidateGeminiModels('models/gemini-3.5-flash-lite'), [
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-4-hydrogen'
  ]);
  assert.deepEqual(buildCandidateGeminiModels('gemini-2.5-flash'), [
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-4-hydrogen'
  ]);

  // 8b. models.list() 候选筛选排序：排除 TTS/Image/Audio/Embedding/已退役模型，优先最新 flash-lite
  const discoveredRanked = selectDiscoveredFlashModels(
    [
      'models/gemini-2.5-flash-preview-tts',
      'models/gemini-3.1-flash-lite-image',
      'models/gemini-2.5-flash',
      'models/gemma-4-31b-it',
      'models/gemini-3.5-flash',
      'models/gemini-4.1-flash-lite',
      'models/gemini-flash-lite-latest'
    ],
    new Set(['gemini-flash-lite-latest'])
  );
  assert.deepEqual(discoveredRanked, ['gemini-4.1-flash-lite', 'gemini-3.5-flash']);

  // 8c. 静态候选全部 404/429 时，自动通过 models.list() 发现活跃新模型并成功自愈
  const attemptedModels: string[] = [];
  const fakeAiClient = {
    models: {
      list: async () => ({
        async *[Symbol.asyncIterator]() {
          yield {
            name: 'models/gemini-4.2-flash-lite',
            supportedActions: ['generateContent']
          };
        }
      })
    }
  } as unknown as Parameters<typeof generateGeminiContentWithFallback>[0];

  const selfHealed = await generateGeminiContentWithFallback(
    fakeAiClient,
    async (model) => {
      attemptedModels.push(model);
      if (model !== 'gemini-4.2-flash-lite') {
        throw new Error(`404 model ${model} no longer available`);
      }
      return 'OK_FROM_DISCOVERED_MODEL';
    },
    { perModelTimeoutMs: 5000, totalTimeoutMs: 12000 }
  );
  assert.equal(selfHealed.result, 'OK_FROM_DISCOVERED_MODEL');
  assert.equal(selfHealed.modelUsed, 'gemini-4.2-flash-lite');
  assert.equal(attemptedModels.includes('gemini-4.2-flash-lite'), true);
});



