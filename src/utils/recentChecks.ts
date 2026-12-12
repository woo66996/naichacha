import { VerificationQueryInput, VerificationResult } from '../types/recall';

export interface RecentCheckRecord {
  id: string;
  brand: string;
  productName: string;
  ageStage?: string;
  batchNumber?: string;
  bestBeforeDate?: string;
  countryOrMarket?: string;
  brandId?: string | null;
  subBrandId?: string | null;
  productLineId?: string | null;
  skuId?: string | null;
  productType?: VerificationQueryInput['productType'];
  manufacturer?: string;
  packageSize?: string;
  status: VerificationResult['status'];
  checkedAt: string;
}

export const RECENT_CHECKS_STORAGE_KEY = 'milk_recall_recent_checks_v1';
export const MAX_RECENT_CHECKS = 5;

/**
 * 温和规范化用户粘贴或输入的罐底批号：
 * 1. 移除零宽字符与不可见控制字符
 * 2. 将全角 ASCII 字母、数字、连字符和空格转为半角
 * 3. 合并多余连续空白并去除首尾空白
 */
export function normalizeUserBatchInput(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\u200B-\u200D\uFEFF\u0000-\u001F\u007F]/g, '')
    .replace(/\u3000/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 构建单条核查记录的去重键（同品牌 + 同产品 + 同批号 + 同保质期视为同一罐）
 */
export function buildRecentCheckDedupKey(
  input: Pick<
    RecentCheckRecord,
    'brand' | 'productName' | 'batchNumber' | 'bestBeforeDate'
  >
): string {
  const b = (input.brand || '').trim().toLowerCase();
  const p = (input.productName || '').trim().toLowerCase();
  const lot = normalizeUserBatchInput(input.batchNumber || '').toUpperCase();
  const exp = (input.bestBeforeDate || '').trim();
  return `${b}|${p}|${lot}|${exp}`;
}

/**
 * 从可注入的 storage 读取最近核查记录（纯前端本地存储，绝不上传服务端）
 */
export function loadRecentChecks(
  storage?: Pick<Storage, 'getItem'> | null
): RecentCheckRecord[] {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return [];

  try {
    const raw = store.getItem(RECENT_CHECKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentCheckRecord =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.brand === 'string' &&
          item.brand.trim().length > 0 &&
          typeof item.status === 'string'
      )
      .slice(0, MAX_RECENT_CHECKS);
  } catch {
    return [];
  }
}

/**
 * 保存一条核查记录至本地（自动去重、置顶最新、上限 5 条）
 */
export function upsertRecentCheck(
  existing: RecentCheckRecord[],
  entry: Omit<RecentCheckRecord, 'id'>,
  storage?: Pick<Storage, 'setItem'> | null
): RecentCheckRecord[] {
  if (!entry.brand || !entry.brand.trim()) return existing;

  const dedupKey = buildRecentCheckDedupKey(entry);
  const newItem: RecentCheckRecord = {
    ...entry,
    id: dedupKey
  };

  const filtered = existing.filter(
    (item) => buildRecentCheckDedupKey(item) !== dedupKey
  );
  const next = [newItem, ...filtered].slice(0, MAX_RECENT_CHECKS);

  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (store) {
    try {
      store.setItem(RECENT_CHECKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 隐私模式或存储空间满时优雅降级，不影响主流程
    }
  }
  return next;
}

/**
 * 删除单条最近核查记录
 */
export function removeRecentCheck(
  existing: RecentCheckRecord[],
  id: string,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null
): RecentCheckRecord[] {
  const next = existing.filter((item) => item.id !== id);
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (store) {
    try {
      if (next.length === 0) {
        store.removeItem(RECENT_CHECKS_STORAGE_KEY);
      } else {
        store.setItem(RECENT_CHECKS_STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

/**
 * 清空全部最近核查记录
 */
export function clearRecentChecks(
  storage?: Pick<Storage, 'removeItem'> | null
): RecentCheckRecord[] {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (store) {
    try {
      store.removeItem(RECENT_CHECKS_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return [];
}

/**
 * 将单条历史记录格式化为紧凑可读标签（如：伊利 · 7P7ID2338）
 */
export function formatRecentCheckLabel(item: RecentCheckRecord): string {
  const shortBrand = item.brand.split('/')[0].replace(/\s*\(.*?\)\s*/g, '').trim();
  if (item.batchNumber?.trim()) {
    return `${shortBrand} · ${item.batchNumber.trim()}`;
  }
  if (item.bestBeforeDate?.trim()) {
    return `${shortBrand} · 效期 ${item.bestBeforeDate.trim()}`;
  }
  return shortBrand;
}

/**
 * 将历史记录还原为标准的 VerificationQueryInput 以便一键重新核查
 */
export function toQueryInputFromRecentCheck(
  item: RecentCheckRecord
): VerificationQueryInput {
  return {
    brand: item.brand,
    productName: item.productName || `${item.brand}奶粉`,
    ageStage: item.ageStage || '',
    manufacturer: item.manufacturer || '',
    productType: item.productType || 'INFANT_FORMULA',
    countryOrMarket: item.countryOrMarket || 'CN',
    batchNumber: item.batchNumber || '',
    bestBeforeDate: item.bestBeforeDate || '',
    packageSize: item.packageSize || '',
    brandId: item.brandId || undefined,
    subBrandId: item.subBrandId || null,
    productLineId: item.productLineId || null,
    skuId: item.skuId || null,
    includeDemoRecords: false
  };
}

/**
 * 安全清洗 URL 深度链接参数（防超长字符串、控制字符与非法标签）
 */
function sanitizeParamValue(val: string | null, maxLen: number): string {
  if (!val) return '';
  return val
    .replace(/[\u0000-\u001F\u007F<>`]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * 生成可分享直达核查链接（仅携带干净的产品与批次参数，打开后始终由最新官方库实时重新核验）
 */
export function buildShareQueryUrl(
  input: Pick<
    VerificationQueryInput,
    'brand' | 'productName' | 'batchNumber' | 'bestBeforeDate' | 'ageStage' | 'countryOrMarket'
  >,
  baseUrl?: string
): string {
  const originAndPath =
    baseUrl !== undefined
      ? baseUrl
      : typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';

  const params = new URLSearchParams();
  const brand = sanitizeParamValue(input.brand || '', 60);
  if (!brand) return originAndPath;

  params.set('brand', brand);
  const batch = normalizeUserBatchInput(input.batchNumber || '').slice(0, 60);
  if (batch) params.set('batch', batch);
  const expiry = sanitizeParamValue(input.bestBeforeDate || '', 24);
  if (expiry) params.set('expiry', expiry);
  const product = sanitizeParamValue(input.productName || '', 80);
  if (product && product !== brand) params.set('product', product);
  const stage = sanitizeParamValue(input.ageStage || '', 30);
  if (stage) params.set('stage', stage);
  const market = sanitizeParamValue(input.countryOrMarket || '', 12);
  if (market && /^[A-Z]{2,6}$/i.test(market)) {
    params.set('market', market.toUpperCase());
  }

  return `${originAndPath}?${params.toString()}`;
}

/**
 * 解析并安全校验 URL 深度链接查询参数；若无合法品牌参数则返回 null
 */
export function parseShareQueryParams(
  search: string
): VerificationQueryInput | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const brand = sanitizeParamValue(params.get('brand'), 60);
  if (!brand) return null;

  const product = sanitizeParamValue(params.get('product'), 80);
  const batch = normalizeUserBatchInput(params.get('batch') || '').slice(0, 60);
  const expiry = sanitizeParamValue(params.get('expiry'), 24);
  const stage = sanitizeParamValue(params.get('stage'), 30);
  const rawMarket = sanitizeParamValue(params.get('market'), 12).toUpperCase();
  const market = /^[A-Z]{2,6}$/.test(rawMarket) ? rawMarket : 'CN';

  return {
    brand,
    productName: product || `${brand}奶粉`,
    ageStage: stage || '',
    manufacturer: '',
    productType: /孕产妇|中老年|成人|全脂|脱脂/.test(`${product} ${stage}`)
      ? 'ADULT_MILK_POWDER'
      : stage === '特医配方'
        ? 'SPECIAL_MEDICAL'
        : 'INFANT_FORMULA',
    countryOrMarket: market,
    batchNumber: batch,
    bestBeforeDate: expiry,
    packageSize: '',
    includeDemoRecords: false
  };
}
