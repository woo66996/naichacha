import { VerificationResult } from '../types/recall';
import {
  formatBeijingDateTime,
  getResultStatusPresentation
} from './recallFormatters';
import { buildShareQueryUrl } from './recentChecks';
import { BRAND_DISPLAY_NAME } from '../components/BrandLogoMark';

/**
 * 生成清爽、权威、适合微信/短信/维权留档的纯文本核查摘要
 */
export function buildShareSummaryText(
  result: VerificationResult,
  options?: {
    brand?: string;
    productName?: string;
    ageStage?: string;
    batchNumber?: string;
    bestBeforeDate?: string;
    shareUrl?: string;
  }
): string {
  const statusUI = getResultStatusPresentation(result);
  const resolvedBrand = (
    options?.brand ||
    result.rawInput.brand ||
    '未填写'
  ).trim();
  const resolvedProduct = (
    options?.productName ||
    result.rawInput.productName ||
    resolvedBrand
  ).trim();
  const resolvedBatch = (
    options?.batchNumber ||
    result.rawInput.batchNumber ||
    ''
  ).trim();
  const resolvedExpiry = (
    options?.bestBeforeDate ||
    result.rawInput.bestBeforeDate ||
    ''
  ).trim();
  const resolvedStage = (
    options?.ageStage ||
    result.rawInput.ageStage ||
    ''
  ).trim();

  const checkedTime = formatBeijingDateTime(result.checkedAt, '实时核验');
  const primaryMatch = result.matchedRecords[0]?.record;

  const lines: string[] = [
    `【${BRAND_DISPLAY_NAME} · 官方公告核查结论】`,
    `结论状态：${statusUI.badgeLabel} — ${statusUI.title}`,
    `核查产品：${resolvedProduct}${resolvedStage && !resolvedProduct.includes(resolvedStage) ? `（${resolvedStage}）` : ''}`,
    `核查批号：${resolvedBatch || '未提供批号'}${resolvedExpiry ? ` ｜ 保质期：${resolvedExpiry}` : ''}`,
    `核查时间：${checkedTime}`
  ];

  if (result.status === 'FOUND_MATCH' && primaryMatch) {
    lines.push(`匹配公告：${primaryMatch.source_name}（${primaryMatch.recall_id}）`);
    if (primaryMatch.official_hotline) {
      lines.push(`官方专线：${primaryMatch.official_hotline}`);
    }
    if (primaryMatch.source_url) {
      lines.push(`公告原文：${primaryMatch.source_url}`);
    }
  } else if (result.status === 'POSSIBLE_MATCH' && primaryMatch) {
    lines.push(`相关公告：${primaryMatch.source_name}（${primaryMatch.recall_id}），请核对罐底批号/保质期`);
  }

  const shareUrl =
    options?.shareUrl !== undefined
      ? options.shareUrl
      : buildShareQueryUrl({
          brand: resolvedBrand,
          productName: resolvedProduct,
          batchNumber: resolvedBatch,
          bestBeforeDate: resolvedExpiry,
          ageStage: resolvedStage,
          countryOrMarket: result.rawInput.countryOrMarket
        });

  if (shareUrl) {
    lines.push(`实时复查链接：${shareUrl}`);
  }

  lines.push(
    '声明：核查结果基于 SAMR、GACC、HK CFS、FDA、UK FSA、FSANZ、MPI 等公开官方公告实时比对，仅供参考，不构成绝对安全承诺。'
  );

  return lines.join('\n');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      continue;
    }
    const testLine = current + ch;
    if (ctx.measureText(testLine).width > maxWidth && current) {
      lines.push(current);
      current = ch;
    } else {
      current = testLine;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * 纯前端本地生成高清（2×）官方召回核查凭证图（PNG DataURL），零数据上传，方便发给家人或维权留档
 */
export function renderVerificationVoucherPng(
  result: VerificationResult,
  fields?: {
    brand?: string;
    productName?: string;
    ageStage?: string;
    batchNumber?: string;
    bestBeforeDate?: string;
  }
): string {
  const statusUI = getResultStatusPresentation(result);
  const resolvedBrand = (fields?.brand || result.rawInput.brand || '未填写').trim();
  const resolvedProduct = (
    fields?.productName ||
    result.rawInput.productName ||
    resolvedBrand
  ).trim();
  const resolvedStage = (fields?.ageStage || result.rawInput.ageStage || '未填写').trim();
  const resolvedBatch = (
    fields?.batchNumber ||
    result.rawInput.batchNumber ||
    '未提供批号'
  ).trim();
  const resolvedExpiry = (
    fields?.bestBeforeDate ||
    result.rawInput.bestBeforeDate ||
    '未填写'
  ).trim();
  const checkedTime = formatBeijingDateTime(result.checkedAt, '实时核验');
  const primaryMatch = result.matchedRecords[0]?.record;

  const palette =
    result.status === 'FOUND_MATCH'
      ? {
          bg: '#fcf0ed',
          border: '#e9c8bf',
          badgeBg: '#b3261e',
          accent: '#b3261e'
        }
      : result.status === 'POSSIBLE_MATCH'
        ? {
            bg: '#fcf4e3',
            border: '#e9d6a9',
            badgeBg: '#8a5a00',
            accent: '#8a5a00'
          }
        : result.status === 'NO_MATCH_FOUND'
          ? {
              bg: '#edf5ef',
              border: '#c6dccb',
              badgeBg: '#1f6b4f',
              accent: '#1f6b4f'
            }
          : {
              bg: '#f3f1ea',
              border: '#e6e2d8',
              badgeBg: '#6b6862',
              accent: '#6b6862'
            };

  const width = 750;
  const scale = 2;
  const padX = 44;
  const contentW = width - padX * 2;
  const fontSans =
    '-apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  // 先用临时 canvas 计算动态文案行数，确保凭证高度始终优雅不裁剪
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('当前浏览器不支持生成凭证图片');
  }

  mctx.font = `600 28px ${fontSans}`;
  const titleLines = wrapCanvasText(mctx, statusUI.title, contentW - 48);
  mctx.font = `400 20px ${fontSans}`;
  const summaryLines = wrapCanvasText(mctx, statusUI.subtitle, contentW - 48);
  mctx.font = `600 21px ${fontSans}`;
  const productLines = wrapCanvasText(mctx, resolvedProduct, contentW - 48);

  let extraMatchHeight = 0;
  let matchReasonLines: string[] = [];
  if (result.status === 'FOUND_MATCH' && primaryMatch) {
    mctx.font = `400 18px ${fontSans}`;
    matchReasonLines = wrapCanvasText(
      mctx,
      `匹配公告：${primaryMatch.source_name}（${primaryMatch.recall_id}） · ${primaryMatch.recall_reason}`,
      contentW - 64
    ).slice(0, 3);
    extraMatchHeight = 36 + matchReasonLines.length * 28;
  }

  const headerH = 112;
  const statusBoxH =
    78 + titleLines.length * 38 + summaryLines.length * 30 + extraMatchHeight + 28;
  const infoBoxH = 188 + Math.max(0, productLines.length - 1) * 30;
  const footerH = 148;
  const height = headerH + 28 + statusBoxH + 24 + infoBoxH + 28 + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前浏览器不支持生成凭证图片');
  }
  ctx.scale(scale, scale);

  // 整体暖奶白底色
  ctx.fillStyle = '#f5f4ef';
  ctx.fillRect(0, 0, width, height);

  // 顶部森林绿权威品牌头
  ctx.fillStyle = '#234733';
  ctx.fillRect(0, 0, width, headerH);

  // 顶部几何盾牌徽标
  ctx.save();
  ctx.translate(padX, 34);
  ctx.fillStyle = '#fdf9f0';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(42, 7.5);
  ctx.lineTo(42, 22);
  ctx.quadraticCurveTo(42, 36, 22, 44);
  ctx.quadraticCurveTo(2, 36, 2, 22);
  ctx.lineTo(2, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#234733';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(14, 22);
  ctx.lineTo(20, 28);
  ctx.lineTo(31, 15);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#fdf9f0';
  ctx.font = `700 28px ${fontSans}`;
  ctx.fillText(BRAND_DISPLAY_NAME, padX + 58, 60);
  ctx.fillStyle = 'rgba(253, 249, 240, 0.78)';
  ctx.font = `400 16px ${fontSans}`;
  ctx.fillText('官方召回公告核验凭证 · 实时比对存证', padX + 58, 86);

  // 状态结论大卡片
  let cursorY = headerH + 28;
  drawRoundedRect(ctx, padX, cursorY, contentW, statusBoxH, 20);
  ctx.fillStyle = palette.bg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 状态徽章
  const badgeText = statusUI.badgeLabel;
  ctx.font = `600 18px ${fontSans}`;
  const badgeW = ctx.measureText(badgeText).width + 32;
  drawRoundedRect(ctx, padX + 24, cursorY + 24, badgeW, 34, 17);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(badgeText, padX + 40, cursorY + 47);

  // 结论标题
  let innerY = cursorY + 92;
  ctx.fillStyle = '#1b1a17';
  ctx.font = `600 28px ${fontSans}`;
  for (const line of titleLines) {
    ctx.fillText(line, padX + 24, innerY);
    innerY += 38;
  }

  // 结论摘要
  innerY += 4;
  ctx.fillStyle = '#3f3c35';
  ctx.font = `400 20px ${fontSans}`;
  for (const line of summaryLines) {
    ctx.fillText(line, padX + 24, innerY);
    innerY += 30;
  }

  // 命中公告摘录
  if (matchReasonLines.length > 0) {
    innerY += 10;
    const subH = 22 + matchReasonLines.length * 28;
    drawRoundedRect(ctx, padX + 24, innerY, contentW - 48, subH, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = `500 18px ${fontSans}`;
    let ry = innerY + 28;
    for (const line of matchReasonLines) {
      ctx.fillText(line, padX + 38, ry);
      ry += 28;
    }
  }

  // 核查产品信息卡片
  cursorY += statusBoxH + 24;
  drawRoundedRect(ctx, padX, cursorY, contentW, infoBoxH, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e6e2d8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let infoY = cursorY + 38;
  ctx.fillStyle = '#6b6862';
  ctx.font = `500 17px ${fontSans}`;
  ctx.fillText('核查产品与罐底信息', padX + 24, infoY);

  infoY += 34;
  ctx.fillStyle = '#1b1a17';
  ctx.font = `600 21px ${fontSans}`;
  for (const line of productLines) {
    ctx.fillText(line, padX + 24, infoY);
    infoY += 30;
  }

  // 分隔线
  infoY += 6;
  ctx.strokeStyle = '#ece8de';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 24, infoY);
  ctx.lineTo(padX + contentW - 24, infoY);
  ctx.stroke();

  infoY += 34;
  const col2X = padX + contentW / 2 + 12;

  ctx.fillStyle = '#6b6862';
  ctx.font = `400 16px ${fontSans}`;
  ctx.fillText('罐底批号', padX + 24, infoY);
  ctx.fillText('保质期 / 段位', col2X, infoY);

  infoY += 28;
  ctx.fillStyle = '#1b1a17';
  ctx.font = `600 20px ${fontMono}`;
  ctx.fillText(resolvedBatch.slice(0, 26), padX + 24, infoY);
  ctx.font = `500 19px ${fontSans}`;
  ctx.fillText(
    `${resolvedExpiry} · ${resolvedStage}`.slice(0, 24),
    col2X,
    infoY
  );

  // 底部时间戳与权威来源声明
  cursorY += infoBoxH + 28;
  ctx.fillStyle = '#234733';
  ctx.font = `600 17px ${fontMono}`;
  ctx.fillText(`核验存证时间：${checkedTime}`, padX, cursorY + 22);

  ctx.fillStyle = '#6b6862';
  ctx.font = `400 15px ${fontSans}`;
  const footerLines = wrapCanvasText(
    ctx,
    '数据源覆盖国家市场监管总局(SAMR)、海关总署(GACC)、香港食安中心(HK CFS)、美国 FDA、英国 FSA、澳新 FSANZ 及新西兰 MPI 公开召回公告。本凭证仅供召回记录比对参考，不构成绝对安全承诺。',
    contentW
  );
  let fy = cursorY + 54;
  for (const line of footerLines) {
    ctx.fillText(line, padX, fy);
    fy += 24;
  }

  return canvas.toDataURL('image/png');
}
