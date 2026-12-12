import { BarcodeLookupResult } from '../types/recall';

export type BarcodeCompleteness =
  | 'NONE'
  | 'INCOMPLETE_LENGTH'
  | 'COMPLETE'
  | 'TOO_LONG';

export interface ExtractedBarcodeCandidate {
  /** 输入内容整体是否为条形码数字形态（允许空格、连字符、全角数字） */
  isNumericBarcodeLike: boolean;
  /** 清洗后的纯半角数字串 */
  digits: string;
  /** 条码位数完整性分类 */
  completeness: BarcodeCompleteness;
}

const COMPLETE_GTIN_LENGTHS = new Set([8, 12, 13, 14]);

function normalizeFullWidthDigits(raw: string): string {
  return (raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\uFF10-\uFF19]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .trim();
}

/**
 * 判断用户输入是否为条码，并区分「完整条码（8/12/13/14位）」与「位数异常（9-11位或>14位）」
 */
export function extractBarcodeCandidate(
  rawInput: string
): ExtractedBarcodeCandidate {
  const normalized = normalizeFullWidthDigits(rawInput);
  if (!normalized) {
    return {
      isNumericBarcodeLike: false,
      digits: '',
      completeness: 'NONE'
    };
  }

  // 必须仅由数字以及可选空格/连字符构成（防止把混合字母批号或品牌名误判为条码）
  const isOnlyDigitsAndSeparators = /^\d[\d\s-]*\d$|^\d$/.test(normalized);
  if (!isOnlyDigitsAndSeparators) {
    return {
      isNumericBarcodeLike: false,
      digits: '',
      completeness: 'NONE'
    };
  }

  const digits = normalized.replace(/\D/g, '');
  if (digits.length < 8) {
    return {
      isNumericBarcodeLike: false,
      digits,
      completeness: 'NONE'
    };
  }

  if (digits.length > 14) {
    return {
      isNumericBarcodeLike: true,
      digits,
      completeness: 'TOO_LONG'
    };
  }

  if (COMPLETE_GTIN_LENGTHS.has(digits.length)) {
    return {
      isNumericBarcodeLike: true,
      digits,
      completeness: 'COMPLETE'
    };
  }

  return {
    isNumericBarcodeLike: true,
    digits,
    completeness: 'INCOMPLETE_LENGTH'
  };
}

/**
 * 为一条识别结果生成稳定签名：
 * 既避免对同一条码重复触发锁定，也支持联网反查补全系列/段位后自动无感升级锁定。
 */
export function computeBarcodeResultSignature(
  result: BarcodeLookupResult
): string {
  return [
    result.barcode || '',
    result.source || '',
    result.brand_id || '',
    result.sub_brand_id || '',
    result.product_line_id || '',
    result.stage || '',
    result.sku_id || ''
  ].join('|');
}

/**
 * 计算自动识别并锁定的延迟（毫秒）：
 * - 精准目录/字典命中或 13/14 位标准完整条码：0ms 立即自动识别并锁定
 * - 8/12 位前缀推断：350ms 轻量防抖，避免用户正在逐位输入 13 位条码中途闪烁抢锁
 * - 非完整位数或未命中：返回 null（不触发自动锁定）
 */
export function getBarcodeAutoApplyDelayMs(
  digits: string,
  result: BarcodeLookupResult | null
): number | null {
  if (!result || !result.found || !COMPLETE_GTIN_LENGTHS.has(digits.length)) {
    return null;
  }

  const isExactOrEnrichedMatch =
    result.source === 'CATALOG_GTIN' ||
    result.source === 'GDS_OPENFOODFACTS_MAPPING' ||
    (result.source !== 'PREFIX_RULES' && Boolean(result.brand_id));

  if (isExactOrEnrichedMatch) {
    return 0;
  }

  if (digits.length === 13 || digits.length === 14) {
    return 0;
  }

  // 8 位 (EAN-8) 或 12 位 (UPC-A) 在仅命中前缀规则时轻量等待 350ms，确认用户未继续输入第 13 位
  return 350;
}

export interface AutoApplyDecisionParams {
  digits: string;
  result: BarcodeLookupResult | null;
  dismissedBarcode: string | null;
  lastAppliedSignature: string | null;
}

/**
 * 决策当前条码识别结果是否应当自动应用到表单
 */
export function shouldAutoApplyBarcodeResult(
  params: AutoApplyDecisionParams
): boolean {
  const { digits, result, dismissedBarcode, lastAppliedSignature } = params;
  if (!result || !result.found) return false;
  if (dismissedBarcode && dismissedBarcode === digits) return false;
  if (getBarcodeAutoApplyDelayMs(digits, result) === null) return false;

  const signature = computeBarcodeResultSignature(result);
  if (lastAppliedSignature === signature) return false;

  return true;
}
