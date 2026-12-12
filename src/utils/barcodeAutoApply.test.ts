import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBarcodeResultSignature,
  extractBarcodeCandidate,
  getBarcodeAutoApplyDelayMs,
  shouldAutoApplyBarcodeResult
} from './barcodeAutoApply';
import { BarcodeLookupResult } from '../types/recall';

const mockExactResult: BarcodeLookupResult = {
  barcode: '6922711021811',
  found: true,
  gtin_type: 'GTIN_13_EAN',
  brand_id: 'brand_feihe',
  sub_brand_id: 'ver_feihe_cn',
  product_line_id: 'pl_feihe_zhuorui',
  stage: '1段',
  sku_id: 'sku_feihe_zhuorui_s1_750g',
  brand_name: '飞鹤 (Feihe)',
  product_name: '飞鹤星飞帆卓睿婴儿配方奶粉 1段 750g',
  market: 'CN',
  market_label: '中国大陆版',
  source: 'GDS_OPENFOODFACTS_MAPPING'
};

const mockPrefixOnly12: BarcodeLookupResult = {
  barcode: '692271102181',
  found: true,
  gtin_type: 'GTIN_12_UPC',
  brand_id: 'brand_feihe',
  sub_brand_id: 'ver_feihe_cn',
  brand_name: '飞鹤 (Feihe)',
  product_name: '已识别品牌所属：飞鹤（中国大陆版）',
  market: 'CN',
  market_label: '中国大陆版',
  source: 'PREFIX_RULES'
};

const mockUnknown13: BarcodeLookupResult = {
  barcode: '6999999999999',
  found: true,
  gtin_type: 'GTIN_13_EAN',
  brand_name: '中国大陆流通规格',
  product_name: '条形码识别：中国标准条码 (6999999999999)',
  market: 'CN',
  market_label: '中国大陆版',
  source: 'PREFIX_RULES'
};

describe('barcodeAutoApply — 完整条码自动识别与防误锁状态机', () => {
  it('classifies complete GTINs (8/12/13/14), incomplete lengths (9-11), typos (>14), and brand names accurately', () => {
    assert.deepEqual(extractBarcodeCandidate('6922711021811'), {
      isNumericBarcodeLike: true,
      digits: '6922711021811',
      completeness: 'COMPLETE'
    });

    // Full-width digits + hyphen separator
    assert.deepEqual(extractBarcodeCandidate('６９２２-７１１０-２１８１１'), {
      isNumericBarcodeLike: true,
      digits: '6922711021811',
      completeness: 'COMPLETE'
    });

    // UPC-12 and EAN-8
    assert.equal(extractBarcodeCandidate('813267020335').completeness, 'COMPLETE');
    assert.equal(extractBarcodeCandidate('69012345').completeness, 'COMPLETE');

    // Mid-typing or missing digit (10 digits)
    assert.equal(
      extractBarcodeCandidate('6922711021').completeness,
      'INCOMPLETE_LENGTH'
    );

    // Extra digit typo (15 digits)
    assert.equal(
      extractBarcodeCandidate('692271102181100').completeness,
      'TOO_LONG'
    );

    // Brand names or alphanumeric batch codes are NOT treated as barcodes
    assert.equal(extractBarcodeCandidate('飞鹤').isNumericBarcodeLike, false);
    assert.equal(extractBarcodeCandidate('251261P2').isNumericBarcodeLike, false);
    assert.equal(extractBarcodeCandidate('692271').isNumericBarcodeLike, false);
  });

  it('auto-applies exact matches and 13-digit codes immediately, while debouncing 8/12-digit prefix rules', () => {
    assert.equal(getBarcodeAutoApplyDelayMs('6922711021811', mockExactResult), 0);
    assert.equal(getBarcodeAutoApplyDelayMs('6999999999999', mockUnknown13), 0);
    assert.equal(getBarcodeAutoApplyDelayMs('692271102181', mockPrefixOnly12), 350);
    assert.equal(getBarcodeAutoApplyDelayMs('6922711021', mockPrefixOnly12), null);
  });

  it('respects user dismissal ("不是这一款？"), prevents duplicate re-apply, and allows remote upgrade', () => {
    // First detection should auto-apply
    assert.equal(
      shouldAutoApplyBarcodeResult({
        digits: '6922711021811',
        result: mockExactResult,
        dismissedBarcode: null,
        lastAppliedSignature: null
      }),
      true
    );

    // Same signature already applied -> skip
    const sig = computeBarcodeResultSignature(mockExactResult);
    assert.equal(
      shouldAutoApplyBarcodeResult({
        digits: '6922711021811',
        result: mockExactResult,
        dismissedBarcode: null,
        lastAppliedSignature: sig
      }),
      false
    );

    // User clicked "不是这一款？" -> never auto-reapply this barcode
    assert.equal(
      shouldAutoApplyBarcodeResult({
        digits: '6922711021811',
        result: mockExactResult,
        dismissedBarcode: '6922711021811',
        lastAppliedSignature: null
      }),
      false
    );

    // Remote lookup upgrades a prefix match to a full SKU match -> auto-apply upgrade
    const upgraded: BarcodeLookupResult = {
      ...mockUnknown13,
      brand_id: 'brand_aptamil',
      product_line_id: 'pl_aptamil_uk',
      stage: '2段',
      source: 'GDS_OPENFOODFACTS_MAPPING'
    };
    assert.equal(
      shouldAutoApplyBarcodeResult({
        digits: '6999999999999',
        result: upgraded,
        dismissedBarcode: null,
        lastAppliedSignature: computeBarcodeResultSignature(mockUnknown13)
      }),
      true
    );
  });
});
