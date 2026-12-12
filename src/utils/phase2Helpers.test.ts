import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_RECENT_CHECKS,
  buildShareQueryUrl,
  clearRecentChecks,
  formatRecentCheckLabel,
  loadRecentChecks,
  normalizeUserBatchInput,
  parseShareQueryParams,
  removeRecentCheck,
  toQueryInputFromRecentCheck,
  upsertRecentCheck
} from './recentChecks';
import { buildShareSummaryText } from './resultShareCard';
import { VerificationResult } from '../types/recall';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    }
  };
}

describe('Phase 2 helpers — 本地最近核查、批号清洗、分享摘要与深度链接安全解析', () => {
  it('normalizeUserBatchInput converts full-width chars, strips zero-width chars, and collapses whitespace', () => {
    assert.equal(normalizeUserBatchInput('  ７Ｐ７ＩＤ２３３８ \u200B '), '7P7ID2338');
    assert.equal(normalizeUserBatchInput('24　044　1  FBLE-352-1'), '24 044 1 FBLE-352-1');
    assert.equal(normalizeUserBatchInput(''), '');
  });

  it('recentChecks supports dedup upsert, max 5 cap, remove, clear, and corrupted JSON recovery', () => {
    const store = createMemoryStorage();
    store.setItem('milk_recall_recent_checks_v1', '{broken-json');
    assert.deepEqual(loadRecentChecks(store), []);

    let list = loadRecentChecks(store);
    for (let i = 1; i <= 6; i++) {
      list = upsertRecentCheck(
        list,
        {
          brand: `品牌${i}`,
          productName: `产品${i}`,
          batchNumber: `LOT00${i}`,
          status: 'NO_MATCH_FOUND',
          checkedAt: `2026-11-21T0${i}:00:00Z`
        },
        store
      );
    }
    assert.equal(list.length, MAX_RECENT_CHECKS);
    assert.equal(list[0].brand, '品牌6');
    assert.equal(list[4].brand, '品牌2'); // 品牌1 evicted

    // Deduplicate existing entry and bubble to top
    list = upsertRecentCheck(
      list,
      {
        brand: '品牌3',
        productName: '产品3',
        batchNumber: 'lot003',
        status: 'FOUND_MATCH',
        checkedAt: '2026-11-21T10:00:00Z'
      },
      store
    );
    assert.equal(list.length, MAX_RECENT_CHECKS);
    assert.equal(list[0].brand, '品牌3');
    assert.equal(list[0].status, 'FOUND_MATCH');

    const reloaded = loadRecentChecks(store);
    assert.equal(reloaded.length, MAX_RECENT_CHECKS);
    assert.equal(formatRecentCheckLabel(reloaded[0]), '品牌3 · lot003');

    const queryInput = toQueryInputFromRecentCheck(reloaded[0]);
    assert.equal(queryInput.brand, '品牌3');
    assert.equal(queryInput.batchNumber, 'lot003');

    list = removeRecentCheck(list, reloaded[0].id, store);
    assert.equal(list.length, MAX_RECENT_CHECKS - 1);

    list = clearRecentChecks(store);
    assert.equal(list.length, 0);
    assert.deepEqual(loadRecentChecks(store), []);
  });

  it('buildShareQueryUrl and parseShareQueryParams round-trip safely and strip dangerous characters', () => {
    const url = buildShareQueryUrl(
      {
        brand: '伊利',
        productName: '金领冠珍护铂金 3段',
        batchNumber: '７Ｐ７ＩＤ２３３８',
        bestBeforeDate: '2027-04-22',
        ageStage: '3段',
        countryOrMarket: 'HK'
      },
      'https://example.com/'
    );
    assert.ok(url.startsWith('https://example.com/?'));
    const parsed = parseShareQueryParams(new URL(url).search);
    assert.ok(parsed);
    assert.equal(parsed.brand, '伊利');
    assert.equal(parsed.batchNumber, '7P7ID2338');
    assert.equal(parsed.bestBeforeDate, '2027-04-22');
    assert.equal(parsed.countryOrMarket, 'HK');

    // Missing brand returns null
    assert.equal(parseShareQueryParams('?batch=12345'), null);

    // Strips HTML angle brackets & control chars
    const dirty = parseShareQueryParams('?brand=%3Cscript%3E%E9%A3%9E%E9%B9%A4&batch=2026%00A1&market=invalid!!');
    assert.ok(dirty);
    assert.equal(dirty.brand, 'script飞鹤');
    assert.equal(dirty.batchNumber, '2026A1');
    assert.equal(dirty.countryOrMarket, 'CN');
  });

  it('buildShareSummaryText formats Beijing time, avoids raw UTC, and includes status details', () => {
    const mockResult: VerificationResult = {
      status: 'NO_MATCH_FOUND',
      statusTitle: '暂未发现匹配的召回记录',
      statusSummary: '未命中',
      checkedAt: '2026-11-21T10:15:00.000Z',
      rawInput: {
        brand: '飞鹤',
        productName: '飞鹤 星飞帆卓睿 1段',
        ageStage: '1段',
        manufacturer: '黑龙江飞鹤乳业有限公司',
        productType: 'INFANT_FORMULA',
        countryOrMarket: 'CN',
        batchNumber: '20260512FH01',
        bestBeforeDate: '2028-05-11'
      },
      normalizedInput: {
        brand: '飞鹤',
        productName: '飞鹤 星飞帆卓睿 1段',
        ageStage: '1段',
        manufacturer: '黑龙江飞鹤乳业有限公司',
        countryOrMarket: 'CN',
        batchNumber: '20260512FH01',
        bestBeforeDate: '2028-05-11',
        packageSize: ''
      },
      matchedRecords: [],
      sameBrandDifferentBatchRecords: [],
      coveredSources: [],
      whyExplanation: [],
      consumerActionAdvice: [],
      limitationsAndDisclaimers: []
    };

    const summary = buildShareSummaryText(mockResult, {
      shareUrl: 'https://example.com/?brand=%E9%A3%9E%E9%B9%A4&batch=20260512FH01'
    });
    assert.ok(summary.includes('未命中'));
    assert.ok(summary.includes('2026-11-21 18:15（北京时间）'));
    assert.ok(!/\bUTC\b/.test(summary));
    assert.ok(summary.includes('20260512FH01'));
    assert.ok(summary.includes('实时复查链接：https://example.com/?brand='));
  });
});
