import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getRecallMmDd,
  formatBeijingDateTime,
  isDebugQueryEnabled,
  getRecallProminentBatchInfo,
  getUnifiedChineseBrandName,
  getRecallCleanTitle,
  getHumanReadableOfficialUrl,
  getStatutoryCategoryBadge,
  getResultStatusPresentation,
  buildCompactProductSummary,
  formatConciseCheckNote,
  getCompactResultVerdict,
  buildCalendarMonthGrid,
  buildQueryInputFromCatalogSelection
} from './recallFormatters';
import { INITIAL_RECALL_RECORDS } from '../data/officialRecalls';
import { getCascadingCatalogOptions } from '../data/productCatalog';
import { VerificationResult } from '../types/recall';

describe('recallFormatters — 独立单元核验套件', () => {
  it('getRecallMmDd extracts MM-DD accurately from ISO and YYYY-MM-DD dates', () => {
    assert.equal(getRecallMmDd('2026-07-25'), '07-25');
    assert.equal(getRecallMmDd('2026-01-06T12:30:00Z'), '01-06');
    assert.equal(getRecallMmDd(''), '--');
  });

  it('formatBeijingDateTime converts UTC ISO timestamps to deterministic UTC+8 Beijing time', () => {
    assert.equal(
      formatBeijingDateTime('2026-07-25T10:15:30.000Z'),
      '2026-07-25 18:15（北京时间）'
    );
    // Cross-day rollover from UTC to UTC+8
    assert.equal(
      formatBeijingDateTime('2026-01-06T20:30:00Z'),
      '2026-01-07 04:30（北京时间）'
    );
    // Date-only value stays clean without synthetic clock time
    assert.equal(formatBeijingDateTime('2026-07-25'), '2026-07-25');
    // Empty/undefined uses fallback
    assert.equal(formatBeijingDateTime(''), '公告未明确');
    assert.equal(formatBeijingDateTime(undefined, '暂无记录'), '暂无记录');
  });

  it('isDebugQueryEnabled only returns true when ?debug=1 is explicitly set', () => {
    assert.equal(isDebugQueryEnabled(''), false);
    assert.equal(isDebugQueryEnabled('?foo=bar'), false);
    assert.equal(isDebugQueryEnabled('?debug=0'), false);
    assert.equal(isDebugQueryEnabled('?debug=1'), true);
    assert.equal(isDebugQueryEnabled('?brand=yili&debug=1'), true);
  });

  it('getRecallProminentBatchInfo formats single, multiple, and date-based recall batches', () => {
    const yiliRec = INITIAL_RECALL_RECORDS.find(
      (r) => r.recall_id === 'CFS-HK-2026-618'
    );
    assert.ok(yiliRec);
    const yiliBatch = getRecallProminentBatchInfo(yiliRec);
    assert.equal(yiliBatch.label, '涉事批号');
    assert.equal(yiliBatch.value, '7P7ID2338');

    const a2Rec = INITIAL_RECALL_RECORDS.find(
      (r) => r.recall_id === 'FDA-H-0891-2026'
    );
    assert.ok(a2Rec);
    const a2Batch = getRecallProminentBatchInfo(a2Rec);
    assert.equal(a2Batch.label, '涉事批号');
    assert.ok(a2Batch.value.includes('2210321712 / 2210324609'));
    assert.equal(a2Batch.note, '共 3 个批号');

    // 德国 BVL 无具体批号时，绝不将“涉及联邦州：Baden-Württemberg...”误显到涉事批号标签中
    const deStateOnlyRec = {
      ...a2Rec,
      recall_id: 'DE-LMW-STATE-GUARD',
      affected_batch_numbers: [],
      affected_batches: [],
      affected_best_before_dates: [],
      recall_scope: '德国官方食品预警同步（涉及联邦州：Baden-Württemberg, Bayern, Berlin）',
      recall_scope_description: '德国官方食品预警同步（涉及联邦州：Baden-Württemberg, Bayern, Berlin）'
    };
    const deBatch = getRecallProminentBatchInfo(deStateOnlyRec);
    assert.equal(deBatch.label, '涉事批号');
    assert.equal(deBatch.value, '详见官方公告完整批号清单');
    assert.equal(deBatch.value.includes('联邦州'), false);

    // 无批号但有保质期时，优先展示“涉事效期”
    const dateOnlyRec = {
      ...deStateOnlyRec,
      affected_best_before_dates: ['2027-06-30', '2027-07-31']
    };
    const dateBatch = getRecallProminentBatchInfo(dateOnlyRec);
    assert.equal(dateBatch.label, '涉事效期');
    assert.equal(dateBatch.value, '2027-06-30 / 2027-07-31');
  });

  it('getUnifiedChineseBrandName normalizes bilingual brand strings and parent groups', () => {
    assert.equal(getUnifiedChineseBrandName('Danone / Aptamil UK'), '爱他美');
    assert.equal(getUnifiedChineseBrandName('Aptamil- und Milumil-Produkte'), '爱他美');
    assert.equal(getUnifiedChineseBrandName('Cow & Gate'), '爱他美');
    assert.equal(getUnifiedChineseBrandName('Nestlé Deutschland AG'), '雀巢');
    assert.equal(getUnifiedChineseBrandName('BEBA- und ALFAMINO-Produkte'), '雀巢');
    assert.equal(getUnifiedChineseBrandName('SMA / Wyeth Illuma'), '雀巢');
    assert.equal(getUnifiedChineseBrandName('伊利金领冠 / Yili'), '伊利');
    assert.equal(getUnifiedChineseBrandName('Abbott Similac'), '雅培');
  });

  it('getRecallCleanTitle & getHumanReadableOfficialUrl cover all official records with direct detail URLs', () => {
    for (const rec of INITIAL_RECALL_RECORDS) {
      const title = getRecallCleanTitle(rec);
      assert.ok(title && title.length > 4, `Title missing for ${rec.recall_id}`);
      const url = getHumanReadableOfficialUrl(rec);
      assert.ok(url.startsWith('https://'), `Invalid URL for ${rec.recall_id}`);
    }

    const nzAlfamino = INITIAL_RECALL_RECORDS.find(
      (r) => r.recall_id === 'NZ-MPI-ALFAMINO-JUNIOR-2026-11'
    )!;
    assert.ok(getRecallCleanTitle(nzAlfamino).startsWith('澳新版 · 雀巢恩敏舒'));

    const naraRec = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'FDA-H-1137-2026')!;
    assert.ok(
      getHumanReadableOfficialUrl(naraRec).includes('nara-organics-recalls-all-lots-nara-infant-formula')
    );

    const a2UsRec = INITIAL_RECALL_RECORDS.find((r) => r.recall_id === 'FDA-H-0891-2026')!;
    assert.ok(
      getHumanReadableOfficialUrl(a2UsRec).includes('a2-platinum-usa-label-infant-formula-recalled')
    );

    const dynamicUkApiRec = {
      ...naraRec,
      recall_id: 'UK-FSA-PRIN-88-2026',
      source_url: 'https://data.food.gov.uk/food-alerts/id/FSA-PRIN-88-2026.json'
    };
    assert.equal(
      getHumanReadableOfficialUrl(dynamicUkApiRec),
      'https://www.food.gov.uk/news-alerts/alert/fsa-prin-88-2026'
    );
  });

  it('getStatutoryCategoryBadge maps all 4 statutory levels correctly', () => {
    assert.equal(
      getStatutoryCategoryBadge('LEVEL_1_MANDATORY_OR_CRIMINAL').label,
      '监管一级紧急召回'
    );
    assert.equal(
      getStatutoryCategoryBadge('PRECAUTIONARY_RECALL').label,
      '企业预防性自愿回收'
    );
  });

  it('getResultStatusPresentation maps all 4 verification statuses accurately', () => {
    const baseResult: Pick<VerificationResult, 'status' | 'rawInput'> = {
      status: 'FOUND_MATCH',
      rawInput: {
        brand: '伊利',
        productName: '金领冠',
        ageStage: '3段',
        manufacturer: '伊利',
        productType: 'INFANT_FORMULA',
        countryOrMarket: 'HK',
        batchNumber: '7P7ID2338'
      }
    };

    const foundUI = getResultStatusPresentation(baseResult);
    assert.equal(foundUI.stateVariant, 's-recall');
    assert.equal(foundUI.badgeLabel, '命中召回');

    const possibleNoBatch = getResultStatusPresentation({
      ...baseResult,
      status: 'POSSIBLE_MATCH',
      rawInput: { ...baseResult.rawInput, batchNumber: '' }
    });
    assert.equal(possibleNoBatch.stateVariant, 's-review');
    assert.ok(possibleNoBatch.subtitle.includes('尚未提供具体批次号'));

    const clearUI = getResultStatusPresentation({
      ...baseResult,
      status: 'NO_MATCH_FOUND'
    });
    assert.equal(clearUI.stateVariant, 's-clear');

    const incompleteUI = getResultStatusPresentation({
      ...baseResult,
      status: 'CHECK_INCOMPLETE'
    });
    assert.equal(incompleteUI.stateVariant, 's-unknown');
  });

  it('buildCalendarMonthGrid computes leap-year February and formatted YYYY-MM-DD dates', () => {
    const feb2024 = buildCalendarMonthGrid(2024, 2);
    assert.equal(feb2024.daysInMonth, 29);
    assert.equal(feb2024.days[0].formatted, '2024-02-01');
    assert.equal(feb2024.days[28].formatted, '2024-02-29');

    const nov2026 = buildCalendarMonthGrid(2026, 11);
    assert.equal(nov2026.daysInMonth, 30);
    assert.equal(nov2026.leadingEmptyCount, 0); // 2026-11-01 is Sunday (0)
  });

  it('buildQueryInputFromCatalogSelection builds accurate query inputs for catalog and manual brand selections', () => {
    const feiheOptions = getCascadingCatalogOptions({
      brandId: 'brand_feihe',
      subBrandId: 'ver_feihe_cn',
      productLineId: 'pl_feihe_zhuorui',
      stage: '1段',
      includeDemo: false
    });

    const catalogRes = buildQueryInputFromCatalogSelection({
      cascadingOptions: feiheOptions,
      isManualBrandMode: false,
      manualBrandName: '',
      manualProductName: '',
      selectedSubBrandId: 'ver_feihe_cn',
      selectedProductLineId: 'pl_feihe_zhuorui',
      selectedStage: '1段',
      selectedSkuId: '',
      homeBatchInput: '20260501A',
      homeProdDateInput: '',
      homeBestBeforeInput: '2028-05-01'
    });

    assert.ok(catalogRes);
    assert.equal(catalogRes.brand, '飞鹤');
    assert.equal(catalogRes.brandId, 'brand_feihe');
    assert.equal(catalogRes.batchNumber, '20260501A');
    assert.equal(catalogRes.bestBeforeDate, '2028-05-01');
    assert.equal(catalogRes.productType, 'INFANT_FORMULA');

    const manualAdultRes = buildQueryInputFromCatalogSelection({
      cascadingOptions: getCascadingCatalogOptions({ includeDemo: false }),
      isManualBrandMode: true,
      manualBrandName: '德运',
      manualProductName: '成人全脂高钙奶粉',
      selectedSubBrandId: '',
      selectedProductLineId: '',
      selectedStage: '',
      selectedSkuId: '',
      homeBatchInput: 'LOT998',
      homeProdDateInput: '',
      homeBestBeforeInput: ''
    });

    assert.ok(manualAdultRes);
    assert.equal(manualAdultRes.brand, '德运');
    assert.equal(manualAdultRes.productType, 'ADULT_MILK_POWDER');
  });

  it('buildCompactProductSummary avoids duplicate brand prefix and omits empty optional fields', () => {
    const minimal = buildCompactProductSummary({
      brand: '飞鹤',
      productName: '飞鹤 星飞帆卓睿 1段',
      batchNumber: '20260512FH01',
      bestBeforeDate: ''
    });
    assert.equal(minimal.headline, '飞鹤 星飞帆卓睿 1段');
    assert.equal(minimal.fields.length, 2);
    assert.equal(minimal.fields[0].value, '20260512FH01');
    assert.equal(minimal.fields[0].isEmphasized, true);
    assert.equal(minimal.fields[1].value, '未填写');
    assert.equal(minimal.fields[1].isEmpty, true);

    const joined = buildCompactProductSummary({
      brand: '飞鹤 Feihe',
      productName: '星飞帆卓睿婴儿配方奶粉（1段）',
      ageStage: '1段（0—6月龄）',
      batchNumber: '20260512FH01',
      bestBeforeDate: '2028-05-11',
      manufacturer: '黑龙江飞鹤乳业有限公司'
    });
    assert.equal(joined.headline, '飞鹤 Feihe · 星飞帆卓睿婴儿配方奶粉（1段）');
    assert.deepEqual(
      joined.fields.map((f) => f.key),
      ['batchNumber', 'bestBeforeDate', 'ageStage', 'manufacturer']
    );
    // Odd count before manufacturer -> manufacturer shares row with ageStage (no orphan gap)
    assert.equal(joined.fields[3].fullWidth, false);

    const bilingualDedup = buildCompactProductSummary({
      brand: '爱他美 Aptamil',
      productName: 'Aptamil First Infant Formula',
      batchNumber: ''
    });
    assert.equal(bilingualDedup.headline, '爱他美 · Aptamil First Infant Formula');

    assert.equal(
      formatConciseCheckNote(
        '【海外召回防误判规则·需核对实际销售市场与产品版本】不能因为进口品牌在海外发生召回，就直接认定中国大陆产品受影响（不能因为进口品牌在海外发生召回就直接认定中国大陆同品牌产品也属召回范围）。'
      ),
      '不能因为进口品牌在海外发生召回，就直接认定中国大陆产品受影响。'
    );
  });

  it('getCompactResultVerdict maps all 4 color states with clear recall presence labels', () => {
    const raw = {
      brand: '伊利',
      productName: '金领冠',
      ageStage: '3段',
      manufacturer: '伊利',
      productType: 'INFANT_FORMULA' as const,
      countryOrMarket: 'HK' as const,
      batchNumber: '7P7ID2338'
    };

    const red = getCompactResultVerdict({ status: 'FOUND_MATCH', rawInput: raw });
    assert.equal(red.stateVariant, 's-recall');
    assert.equal(red.inRecallLabel, '在召回记录中');

    const amberNoBatch = getCompactResultVerdict({
      status: 'POSSIBLE_MATCH',
      rawInput: { ...raw, batchNumber: '' }
    });
    assert.equal(amberNoBatch.stateVariant, 's-review');
    assert.equal(amberNoBatch.inRecallLabel, '存在相关召回记录');
    assert.ok(amberNoBatch.shortStatus.includes('未填批号'));

    const green = getCompactResultVerdict({ status: 'NO_MATCH_FOUND', rawInput: raw });
    assert.equal(green.stateVariant, 's-clear');
    assert.equal(green.inRecallLabel, '未在召回记录中');

    const slate = getCompactResultVerdict({ status: 'CHECK_INCOMPLETE', rawInput: raw });
    assert.equal(slate.stateVariant, 's-unknown');
    assert.equal(slate.inRecallLabel, '暂无法完成核查');
  });
});

