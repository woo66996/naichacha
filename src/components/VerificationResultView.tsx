import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  HelpCircle,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import {
  DataSourceConfig,
  FilteredRecallItem,
  VerificationQueryInput,
  VerificationResult
} from '../types/recall';
import {
  AppPage,
  buildCompactProductSummary,
  formatBeijingDateTime,
  formatConciseCheckNote,
  getCompactResultVerdict,
  getStatutoryCategoryBadge,
  isDebugQueryEnabled
} from '../utils/recallFormatters';
import {
  buildShareSummaryText,
  renderVerificationVoucherPng
} from '../utils/resultShareCard';
import { ComplianceDisclaimerSection } from './ComplianceDisclaimerSection';

interface VerificationResultViewProps {
  verificationResult: VerificationResult;
  brand: string;
  productName: string;
  ageStage: string;
  batchNumber: string;
  productionDate: string;
  bestBeforeDate: string;
  manufacturer: string;
  dataSources: DataSourceConfig[];
  isComplianceExpanded: boolean;
  setIsComplianceExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  setConfirmReason: (reason: string) => void;
  setCurrentPage: (page: AppPage) => void;
  handleRestartQuery: () => void;
  handleOpenRecallDetail: (item: FilteredRecallItem, fromPage?: AppPage) => void;
  syncFieldsFromInput: (input: VerificationQueryInput) => void;
  runVerificationAndShowResult: (
    input: VerificationQueryInput,
    options?: { simulateSourceUnavailable?: boolean }
  ) => Promise<void>;
}

const VERDICT_THEME: Record<
  's-recall' | 's-review' | 's-clear' | 's-unknown',
  {
    surface: string;
    iconBg: string;
    titleColor: string;
    badgeBg: string;
    subpanelBorder: string;
  }
> = {
  's-recall': {
    surface: 'bg-[var(--recall-bg)] border-t border-[var(--recall-line)]',
    iconBg: 'bg-[var(--recall)] text-white',
    titleColor: 'text-[var(--recall-fg)]',
    badgeBg: 'bg-[var(--recall)]/10 text-[var(--recall-fg)] border-[var(--recall-line)]',
    subpanelBorder: 'border-[var(--recall-line)]'
  },
  's-review': {
    surface: 'bg-[var(--review-bg)] border-t border-[var(--review-line)]',
    iconBg: 'bg-[var(--review)] text-white',
    titleColor: 'text-[var(--review-fg)]',
    badgeBg: 'bg-[var(--review)]/10 text-[var(--review-fg)] border-[var(--review-line)]',
    subpanelBorder: 'border-[var(--review-line)]'
  },
  's-clear': {
    surface: 'bg-[var(--clear-bg)] border-t border-[var(--clear-line)]',
    iconBg: 'bg-[var(--clear)] text-white',
    titleColor: 'text-[var(--clear-fg)]',
    badgeBg: 'bg-[var(--clear)]/10 text-[var(--clear-fg)] border-[var(--clear-line)]',
    subpanelBorder: 'border-[var(--clear-line)]'
  },
  's-unknown': {
    surface: 'bg-[var(--unknown-bg)] border-t border-[var(--unknown-line)]',
    iconBg: 'bg-[var(--unknown)] text-white',
    titleColor: 'text-[var(--unknown-fg)]',
    badgeBg: 'bg-black/5 text-[var(--unknown-fg)] border-[var(--unknown-line)]',
    subpanelBorder: 'border-[var(--unknown-line)]'
  }
};

export const VerificationResultView: React.FC<VerificationResultViewProps> = ({
  verificationResult,
  brand,
  productName,
  ageStage,
  batchNumber,
  productionDate,
  bestBeforeDate,
  manufacturer,
  dataSources,
  isComplianceExpanded,
  setIsComplianceExpanded,
  setConfirmReason,
  setCurrentPage,
  handleRestartQuery,
  handleOpenRecallDetail,
  syncFieldsFromInput,
  runVerificationAndShowResult
}) => {
  const verdict = getCompactResultVerdict(verificationResult);
  const theme = VERDICT_THEME[verdict.stateVariant];
  const primaryMatch = verificationResult.matchedRecords[0]?.record;
  const isDebugMode = isDebugQueryEnabled();
  const [copyFeedback, setCopyFeedback] = useState<'idle' | 'copied'>('idle');
  const [voucherFeedback, setVoucherFeedback] = useState<
    'idle' | 'saved' | 'error'
  >('idle');

  // 进入或切换核查结果时回到顶部，确保手机/小程序首屏导航条与产品信息不被裁切
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [verificationResult.checkedAt, verificationResult.status]);

  const resolvedBrand = brand || verificationResult.rawInput.brand || '';
  const resolvedProductName =
    productName || verificationResult.rawInput.productName || '';
  const resolvedAgeStage = ageStage || verificationResult.rawInput.ageStage || '';
  const resolvedBatch =
    batchNumber || verificationResult.rawInput.batchNumber || '';
  const resolvedBestBefore =
    bestBeforeDate || verificationResult.rawInput.bestBeforeDate || '';
  const resolvedProdDate =
    productionDate || verificationResult.rawInput.productionDate || '';
  const resolvedManufacturer =
    manufacturer || verificationResult.rawInput.manufacturer || '';

  const productSummary = buildCompactProductSummary({
    brand: resolvedBrand,
    productName: resolvedProductName,
    ageStage: resolvedAgeStage,
    batchNumber: resolvedBatch,
    bestBeforeDate: resolvedBestBefore,
    productionDate: resolvedProdDate,
    manufacturer: resolvedManufacturer
  });

  const handleEditProductInfo = () => {
    setConfirmReason('您可以修改以下产品与批次信息，然后点击「确认并查询」。');
    setCurrentPage('CONFIRM');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopySummary = async () => {
    const summaryText = buildShareSummaryText(verificationResult, {
      brand: resolvedBrand,
      productName: resolvedProductName,
      ageStage: resolvedAgeStage,
      batchNumber: resolvedBatch,
      bestBeforeDate: resolvedBestBefore
    });
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summaryText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = summaryText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopyFeedback('copied');
      window.setTimeout(() => setCopyFeedback('idle'), 2200);
    }
  };

  const handleDownloadVoucher = () => {
    try {
      const dataUrl = renderVerificationVoucherPng(verificationResult, {
        brand: resolvedBrand,
        productName: resolvedProductName,
        ageStage: resolvedAgeStage,
        batchNumber: resolvedBatch,
        bestBeforeDate: resolvedBestBefore
      });
      const dateTag = verificationResult.checkedAt
        .slice(0, 10)
        .replace(/-/g, '');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `奶粉召回核查凭证_${dateTag || 'latest'}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setVoucherFeedback('saved');
      window.setTimeout(() => setVoucherFeedback('idle'), 2400);
    } catch {
      setVoucherFeedback('error');
      window.setTimeout(() => setVoucherFeedback('idle'), 2400);
    }
  };

  const allEvidenceRecords = [
    ...verificationResult.matchedRecords.map((m) => ({
      detail: m,
      isExcludedBatch: false
    })),
    ...verificationResult.sameBrandDifferentBatchRecords.map((m) => ({
      detail: m,
      isExcludedBatch: true
    }))
  ];

  const shouldExpandEvidenceByDefault =
    (verificationResult.status === 'FOUND_MATCH' ||
      verificationResult.status === 'POSSIBLE_MATCH') &&
    allEvidenceRecords.length > 0;

  const renderVerdictIcon = () => {
    switch (verificationResult.status) {
      case 'FOUND_MATCH':
        return <AlertOctagon className="w-6 h-6" aria-hidden="true" />;
      case 'POSSIBLE_MATCH':
        return <AlertTriangle className="w-6 h-6" aria-hidden="true" />;
      case 'NO_MATCH_FOUND':
        return <CheckCircle2 className="w-6 h-6" aria-hidden="true" />;
      case 'CHECK_INCOMPLETE':
      default:
        return <HelpCircle className="w-6 h-6" aria-hidden="true" />;
    }
  };

  const renderEvidenceListContent = () => {
    if (allEvidenceRecords.length === 0) {
      return (
        <div className="space-y-3 text-[13px] text-[var(--body-soft)]">
          <p className="leading-relaxed">
            当前已收录的官方召回公告库中，暂无与「
            <span className="font-semibold text-[var(--ink)]">
              {resolvedBrand || '当前输入产品'}
            </span>
            」相匹配的召回通告。如需自行复核，可直接前往监管机构官网检索：
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-[12px]">
            <a
              href="https://www.samr.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--brand)] hover:underline min-h-[32px]"
            >
              <span>国家市场监管总局 (SAMR)</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href="https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--brand)] hover:underline min-h-[32px]"
            >
              <span>美国 FDA 召回库</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href="https://www.food.gov.uk/news-alerts/search/alerts"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--brand)] hover:underline min-h-[32px]"
            >
              <span>英国 FSA 食品警报</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      );
    }

    return (
      <div className="divide-y divide-[var(--line)]">
        {allEvidenceRecords.map(({ detail, isExcludedBatch }) => {
          const rec = detail.record;
          const catBadge = getStatutoryCategoryBadge(rec.statutory_category);
          return (
            <article
              key={rec.recall_id}
              data-testid="official-notice-item"
              className="py-3.5 first:pt-0 last:pb-0 space-y-2 text-[13px]"
            >
              <div className="space-y-1.5">
                <div className="font-semibold text-[var(--ink)] leading-snug">
                  {rec.product_name_zh || rec.product_name}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--muted)]">
                  <span>{rec.source_name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {rec.source_published_at.slice(0, 10)}
                  </span>
                  <span
                    data-testid="notice-statutory-badge"
                    className={`${catBadge.className} max-w-full !whitespace-normal`}
                  >
                    {catBadge.label}
                  </span>
                  {rec.is_demo_record && (
                    <span className="spec-tag spec-tag-amber">演示样本</span>
                  )}
                  {isExcludedBatch && (
                    <span className="spec-tag spec-tag-green max-w-full !whitespace-normal">
                      其他批次（您的批次不在列）
                    </span>
                  )}
                </div>
              </div>

              <div className="text-[12px] text-[var(--body-soft)] space-y-1 leading-relaxed">
                <div>
                  <span className="text-[var(--muted)]">涉及批次：</span>
                  <span className="font-mono font-semibold text-[var(--ink)] break-all tabular-nums">
                    {rec.affected_batch_numbers.join('、')}
                  </span>
                </div>
                {rec.recall_scope_description && (
                  <p className="text-[var(--muted)]">
                    {rec.recall_scope_description}
                  </p>
                )}
                {rec.official_hotline && (
                  <div className="text-[var(--brand)] font-medium">
                    官方热线：{rec.official_hotline}
                  </div>
                )}
              </div>

              <div className="pt-0.5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    handleOpenRecallDetail(
                      {
                        record: rec,
                        scopeNeedsVerification: Boolean(
                          rec.batch_or_date_ambiguity || !rec.batch_list_complete
                        )
                      },
                      'RESULT'
                    )
                  }
                  className="inline-flex items-center gap-1 min-h-[36px] text-[12px] font-semibold text-[var(--ink)] hover:text-[var(--brand)] cursor-pointer"
                >
                  <span>查看公告详情</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <a
                  href={rec.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="official-notice-link"
                  className="inline-flex items-center gap-1 min-h-[36px] text-[12px] font-semibold text-[var(--brand)] hover:underline"
                >
                  <span>官方原文</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <main data-testid="page-result" className="spec-page flex-1 space-y-3.5">
      {/* 顶部极简导航条（贴合小程序单手操作习惯） */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleRestartQuery}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 -ml-1 rounded-xl text-[14px] font-medium text-[var(--ink)] hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>返回首页</span>
        </button>
        <span className="text-[12px] font-medium text-[var(--muted)]">
          {verificationResult.rawInput.productType === 'ADULT_MILK_POWDER'
            ? '成人奶粉 · 核查结果'
            : verificationResult.rawInput.productType === 'SPECIAL_MEDICAL'
              ? '特医配方 · 核查结果'
              : '召回核查结果'}
        </span>
      </div>

      {/* ================================================================= */}
      {/* 核心一体化电子核查单：顶部用户录入信息 + 下方四态强颜色召回结论 + 快捷操作 */}
      {/* ================================================================= */}
      <section className="rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-[var(--shadow-card)] overflow-hidden">
        {/* 第一部分：用户录入的基本信息（置顶，干净直观，隐藏无关空字段） */}
        <div
          data-testid="result-product-info-card"
          className="px-4 sm:px-6 pt-4 pb-4 bg-[var(--card)]"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[12px] font-medium text-[var(--muted)] tracking-wide">
              您录入的产品信息
            </span>
            <button
              type="button"
              data-testid="edit-product-info-btn"
              onClick={handleEditProductInfo}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 -mr-2 rounded-lg text-[13px] font-medium text-[var(--brand)] hover:bg-[var(--surface-hover)] active:bg-[var(--brand-soft)] transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>修改</span>
            </button>
          </div>

          <h2 className="text-[16px] sm:text-[17px] font-semibold text-[var(--ink)] leading-snug break-words">
            {productSummary.headline}
          </h2>

          <dl className="mt-3 pt-3 border-t border-[var(--line)]/80 grid grid-cols-2 gap-x-4 gap-y-2.5">
            {productSummary.fields.map((field) => (
              <div
                key={field.key}
                className={field.fullWidth ? 'col-span-2 min-w-0' : 'min-w-0'}
              >
                <dt className="text-[11px] text-[var(--muted)] leading-tight">
                  {field.label}
                </dt>
                <dd
                  className={[
                    'mt-0.5 text-[14px] leading-snug break-all',
                    field.isMono ? 'font-mono tabular-nums' : '',
                    field.isEmpty
                      ? 'text-[var(--placeholder)] font-normal'
                      : field.isEmphasized
                        ? 'font-semibold text-[var(--ink)]'
                        : 'font-medium text-[var(--ink)]'
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {field.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* 第二部分：是否在召回记录当中（四态高辨识度颜色区分主面板） */}
        <div
          data-testid="result-conclusion-card"
          data-status={verificationResult.status}
          className={`px-4 sm:px-6 py-4 sm:py-5 ${theme.surface}`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 mt-0.5 shadow-xs ${theme.iconBg}`}
            >
              {renderVerdictIcon()}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  data-testid="result-status-title"
                  className={`text-[20px] sm:text-[22px] font-bold leading-tight tracking-tight ${theme.titleColor}`}
                >
                  {verdict.inRecallLabel}
                </h1>
                {primaryMatch?.is_demo_record && (
                  <span className="spec-tag spec-tag-amber">DEMO 演示样本</span>
                )}
              </div>

              <div className="text-[13px] font-semibold text-[var(--ink)] leading-snug">
                {verdict.shortStatus}
              </div>

              <p className="text-[13px] text-[var(--body-soft)] leading-relaxed pt-0.5">
                {verdict.guidance}
              </p>
            </div>
          </div>

          {/* 红态（命中召回）：聚焦当前罐命中批号与核心处置动作 */}
          {verificationResult.status === 'FOUND_MATCH' && primaryMatch && (
            <div
              className={`mt-4 rounded-xl bg-white/85 border ${theme.subpanelBorder} p-3.5 space-y-2 text-[13px]`}
            >
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-[12px] font-medium text-[var(--muted)] shrink-0">
                  命中批号
                </span>
                <span className="font-mono font-bold text-[var(--recall-fg)] break-words tabular-nums">
                  {resolvedBatch ||
                    primaryMatch.affected_batch_numbers.slice(0, 2).join('、')}
                </span>
                {primaryMatch.affected_batch_numbers.length > 1 && (
                  <span className="text-[11px] text-[var(--muted)]">
                    （该公告共涉及 {primaryMatch.affected_batch_numbers.length} 个批次，完整名单见下方）
                  </span>
                )}
              </div>

              <div className="text-[var(--ink)] leading-relaxed">
                <span className="text-[12px] font-medium text-[var(--muted)] mr-1.5">
                  召回原因
                </span>
                <span>{primaryMatch.recall_reason}</span>
              </div>

              <div className="text-[var(--body-soft)] leading-relaxed">
                <span className="text-[12px] font-medium text-[var(--muted)] mr-1.5">
                  建议操作
                </span>
                <span>{primaryMatch.official_consumer_instructions}</span>
              </div>

              {primaryMatch.official_hotline && (
                <div
                  data-testid="conclusion-official-hotline"
                  className="pt-1 flex items-center gap-1.5 font-semibold text-[var(--recall-fg)]"
                >
                  <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>官方专线：{primaryMatch.official_hotline}</span>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--recall-line)]/70 flex flex-wrap items-center gap-x-4 gap-y-1">
                <a
                  href={primaryMatch.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="conclusion-official-link"
                  className="inline-flex items-center gap-1 min-h-[36px] text-[13px] font-semibold text-[var(--recall-fg)] underline hover:opacity-80"
                >
                  <span>查看官方原文（{primaryMatch.source_name}）</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    handleOpenRecallDetail(
                      {
                        record: primaryMatch,
                        scopeNeedsVerification: false
                      },
                      'RESULT'
                    )
                  }
                  className="inline-flex items-center gap-0.5 min-h-[36px] text-[13px] font-semibold text-[var(--ink)] hover:text-[var(--brand)] cursor-pointer"
                >
                  <span>公告完整详情</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* 琥珀态（存在相关召回，请核对批次）：预警说明 + 一键补充复核 */}
          {verificationResult.status === 'POSSIBLE_MATCH' && (
            <div className="mt-4 space-y-2.5 text-[13px]">
              {verificationResult.crossChannelBatchWarning && (
                <div
                  data-testid="cross-channel-warning-banner"
                  className="rounded-xl bg-white/80 border border-[var(--review-line)] p-3 space-y-1"
                >
                  <div className="font-semibold flex items-center gap-1.5 text-[var(--review-fg)]">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>跨渠道同品牌批次核对提示</span>
                  </div>
                  <p className="text-[12px] text-[var(--body-soft)] leading-relaxed">
                    {verificationResult.crossChannelBatchWarning}
                  </p>
                </div>
              )}

              {verificationResult.lookalikeBatchWarning && (
                <div
                  data-testid="lookalike-warning-banner"
                  className="rounded-xl bg-white/85 border border-[var(--recall-line)] p-3 space-y-1"
                >
                  <div className="font-semibold flex items-center gap-1.5 text-[var(--recall-fg)]">
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>罐底喷码形近字疑似命中预警（0↔O / 1↔I / 2↔Z）</span>
                  </div>
                  <p className="text-[12px] text-[var(--body-soft)] leading-relaxed">
                    {verificationResult.lookalikeBatchWarning}
                  </p>
                </div>
              )}

              {verificationResult.dateWindowPromptWarning && (
                <div
                  data-testid="date-window-warning-banner"
                  className="rounded-xl bg-white/80 border border-[var(--review-line)] p-3 space-y-1"
                >
                  <div className="font-semibold text-[var(--review-fg)]">
                    需补充保质期完成时间窗核验
                  </div>
                  <p className="text-[12px] text-[var(--body-soft)] leading-relaxed">
                    {verificationResult.dateWindowPromptWarning}
                  </p>
                </div>
              )}

              {verificationResult.whyExplanation.length > 0 && (
                <ul className="rounded-xl bg-white/75 border border-[var(--review-line)] px-3.5 py-2.5 space-y-1 text-[12px] text-[var(--body-soft)] list-disc list-inside leading-relaxed">
                  {verificationResult.whyExplanation.slice(0, 2).map((item, idx) => (
                    <li key={idx}>{formatConciseCheckNote(item)}</li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                onClick={handleEditProductInfo}
                className="w-full min-h-[44px] rounded-xl bg-[var(--review)] text-white text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span>补充批号 / 保质期精准复核</span>
              </button>
            </div>
          )}

          {/* 绿态（未在召回记录中）：紧凑免责底线 + 如有白名单声明则内嵌展示 */}
          {verificationResult.status === 'NO_MATCH_FOUND' && (
            <div className="mt-3.5 space-y-2.5">
              {verificationResult.whitelistReassurance && (
                <div
                  data-testid="whitelist-reassurance-card"
                  className="rounded-xl bg-white/80 border border-[var(--clear-line)] p-3 space-y-1.5 text-[12px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-semibold text-[var(--clear-fg)] inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        官方确认 · {verificationResult.whitelistReassurance.title}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                      {verificationResult.whitelistReassurance.announcement_date}
                    </span>
                  </div>
                  <p className="text-[var(--body-soft)] leading-relaxed">
                    {verificationResult.whitelistReassurance.reassurance_message}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="font-medium text-[var(--clear-fg)] inline-flex items-center gap-1">
                      <PhoneCall className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        客服：{verificationResult.whitelistReassurance.official_hotline}
                      </span>
                    </span>
                    <a
                      href={verificationResult.whitelistReassurance.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--clear-fg)] underline hover:opacity-80"
                    >
                      <span>官方说明</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}

              <p className="text-[12px] text-[var(--body-soft)] leading-relaxed">
                提示：未命中仅代表不在已收录公开召回名单中，不构成品质安全保证；如饮用不适请立即停食并就医。
              </p>
            </div>
          )}

          {/* 灰态（暂无法完成核查）：明确原因 + 补全按钮 */}
          {verificationResult.status === 'CHECK_INCOMPLETE' && (
            <div className="mt-4 space-y-2.5 text-[13px]">
              <div className="rounded-xl bg-white/80 border border-[var(--unknown-line)] p-3 space-y-1 text-[12px] text-[var(--body-soft)]">
                {verificationResult.whyExplanation.map((reason, idx) => (
                  <p key={idx} className="leading-relaxed">
                    {reason}
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={handleEditProductInfo}
                className="w-full min-h-[44px] rounded-xl bg-[var(--brand)] text-white text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--brand-dark)] active:scale-[0.99] transition-all cursor-pointer"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span>补充信息重新核查</span>
              </button>
            </div>
          )}

          {/* 核验时间戳（无冗余胶囊边框，保持克制权威） */}
          <div
            data-testid="regulatory-proof-snapshot-badge"
            className="mt-3.5 pt-2.5 border-t border-black/10 flex items-center gap-1.5 text-[12px] text-[var(--body-soft)]"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
            <span className="truncate">
              官方公开库核验 · {formatBeijingDateTime(verificationResult.checkedAt)}
            </span>
          </div>
        </div>

        {/* 第三部分：底端拇指区快捷操作条（单行三键，手机端高度 ≥ 44px、不折行不溢出） */}
        <div className="px-3.5 sm:px-6 py-3 bg-[var(--card)] border-t border-[var(--line)] grid grid-cols-3 gap-2">
          <button
            type="button"
            data-testid="copy-result-summary-btn"
            onClick={handleCopySummary}
            className="min-h-[44px] px-2 rounded-xl border border-[var(--line)] bg-[var(--surface-sunken)] hover:bg-[var(--surface-hover)] text-[var(--ink)] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            {copyFeedback === 'copied' ? (
              <Check className="w-4 h-4 text-[var(--clear-fg)] shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 text-[var(--muted)] shrink-0" aria-hidden="true" />
            )}
            <span>{copyFeedback === 'copied' ? '已复制' : '复制结论'}</span>
          </button>

          <button
            type="button"
            data-testid="download-result-voucher-btn"
            onClick={handleDownloadVoucher}
            className="min-h-[44px] px-2 rounded-xl border border-[var(--line)] bg-[var(--surface-sunken)] hover:bg-[var(--surface-hover)] text-[var(--ink)] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            {voucherFeedback === 'saved' ? (
              <Check className="w-4 h-4 text-[var(--clear-fg)] shrink-0" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4 text-[var(--muted)] shrink-0" aria-hidden="true" />
            )}
            <span>
              {voucherFeedback === 'saved'
                ? '已保存'
                : voucherFeedback === 'error'
                  ? '保存失败'
                  : '保存凭证'}
            </span>
          </button>

          <button
            type="button"
            data-testid="restart-query-btn"
            onClick={handleRestartQuery}
            className="min-h-[44px] px-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-dark)] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>再查一罐</span>
          </button>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 官方公告依据：命中/待确认时直接展开，未命中时折叠收纳保持首屏极简 */}
      {/* ================================================================= */}
      {shouldExpandEvidenceByDefault ? (
        <section
          data-testid="result-official-evidence-card"
          className="rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-[var(--shadow-card)] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--line)]">
            <div className="flex items-center gap-2">
              <FileText
                className="w-4 h-4 text-[var(--brand)] shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                官方召回公告依据
              </h2>
            </div>
            <span className="text-[12px] text-[var(--muted)] font-mono tabular-nums">
              共 {allEvidenceRecords.length} 条
            </span>
          </div>
          {renderEvidenceListContent()}
        </section>
      ) : (
        <details
          data-testid="result-official-evidence-card"
          className="rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-[var(--shadow-card)] px-4 sm:px-5 py-3.5 text-[13px] group"
        >
          <summary className="flex items-center justify-between gap-2 cursor-pointer select-none list-none min-h-[28px]">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)] min-w-0">
              <FileText
                className="w-4 h-4 text-[var(--brand)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                {allEvidenceRecords.length > 0
                  ? `查看同品牌其他批次公告（${allEvidenceRecords.length} 条，本罐未命中）`
                  : '官方公告核验与监管检索入口'}
              </span>
            </span>
            <ChevronDown
              className="w-4 h-4 text-[var(--muted)] shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="mt-3 pt-3 border-t border-[var(--line)]">
            {renderEvidenceListContent()}
          </div>
        </details>
      )}

      {/* ================================================================= */}
      {/* 底部折叠收纳：核查数据源、合规免责声明、国家级追溯通道及调试入口 */}
      {/* ================================================================= */}
      <details
        data-testid="verification-details-accordion"
        className="rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-[var(--shadow-card)] px-4 sm:px-5 py-3.5 text-[13px] text-[var(--body-soft)] group"
      >
        <summary className="flex items-center justify-between gap-2 cursor-pointer font-medium text-[var(--ink)] select-none list-none min-h-[28px]">
          <span className="inline-flex items-center gap-2 min-w-0">
            <Clock
              className="w-4 h-4 text-[var(--brand)] shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">核查数据源、官方追溯与免责说明</span>
          </span>
          <ChevronDown
            className="w-4 h-4 text-[var(--muted)] shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="mt-3.5 pt-3.5 border-t border-[var(--line)] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
            <div>
              <div className="font-semibold text-[var(--ink)]">本次核查时间</div>
              <p className="mt-0.5 font-mono text-[var(--muted)] tabular-nums">
                {formatBeijingDateTime(verificationResult.checkedAt)}
              </p>
            </div>
            <div>
              <div className="font-semibold text-[var(--ink)]">覆盖官方数据源</div>
              <p className="mt-0.5 text-[var(--muted)] leading-relaxed">
                国家市场监管总局（SAMR）、海关总署（GACC）、香港食安中心（HK CFS）、美国 FDA、英国 FSA、澳新 FSANZ 及新西兰 MPI。
              </p>
            </div>
          </div>

          <ul className="space-y-1.5 text-[12px]">
            {dataSources
              .filter((d) => d.is_phase_one_active)
              .map((ds) => (
                <li
                  key={ds.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--line)]"
                >
                  <span className="min-w-0">
                    <strong className="text-[var(--ink)]">{ds.name}</strong>（
                    {ds.country_or_market}）
                  </span>
                  <a
                    href={ds.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline shrink-0"
                  >
                    <span>官网</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
          </ul>

          {/* 合规免责与国家级官方追溯直达通道（完整保留，折叠于次要层不占手机首屏） */}
          <div className="pt-1">
            <ComplianceDisclaimerSection
              isComplianceExpanded={isComplianceExpanded}
              setIsComplianceExpanded={setIsComplianceExpanded}
            />
          </div>

          {/* 四种核查结果状态快速自测入口（仅 ?debug=1 调试模式可见，不对普通公众展示） */}
          {isDebugMode && (
            <div className="pt-3 border-t border-[var(--line)] space-y-2">
              <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
                <RefreshCw
                  className="w-3.5 h-3.5 text-[var(--brand)]"
                  aria-hidden="true"
                />
                <span>核查状态快速验证（Debug）：</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="verify-state-found"
                  onClick={() => {
                    const input: VerificationQueryInput = {
                      brand: 'Nara Organics',
                      productName:
                        'Nara Organics Whole Milk Organic Infant Formula',
                      ageStage: '1段（0—12月龄）',
                      manufacturer: 'NARA ORGANICS INC (USA)',
                      productType: 'INFANT_FORMULA',
                      countryOrMarket: 'US',
                      batchNumber: '408125075E14F2',
                      packageSize: '24.7 oz (700g)',
                      brandId: 'brand_nara',
                      includeDemoRecords: false
                    };
                    syncFieldsFromInput(input);
                    runVerificationAndShowResult(input);
                  }}
                  className="spec-chip !py-1 !px-2.5 !text-[12px]"
                >
                  1. 红态：在召回记录中
                </button>
                <button
                  type="button"
                  data-testid="verify-state-possible"
                  onClick={() => {
                    const input: VerificationQueryInput = {
                      brand: '爱他美 Aptamil',
                      productName: 'Aptamil First Infant Formula',
                      ageStage: '1段（0—6月龄）',
                      manufacturer: 'Danone UK (Nutricia)',
                      productType: 'INFANT_FORMULA',
                      countryOrMarket: 'CN',
                      batchNumber: '',
                      packageSize: '800g',
                      brandId: 'brand_aptamil',
                      includeDemoRecords: false
                    };
                    syncFieldsFromInput(input);
                    runVerificationAndShowResult(input);
                  }}
                  className="spec-chip !py-1 !px-2.5 !text-[12px]"
                >
                  2. 琥珀态：存在相关召回
                </button>
                <button
                  type="button"
                  data-testid="verify-state-nomatch"
                  onClick={() => {
                    const input: VerificationQueryInput = {
                      brand: '飞鹤 Feihe',
                      productName: '星飞帆卓睿婴儿配方奶粉（0—6月龄，1段）',
                      ageStage: '1段（0—6月龄）',
                      manufacturer: '黑龙江飞鹤乳业有限公司',
                      productType: 'INFANT_FORMULA',
                      countryOrMarket: 'CN',
                      batchNumber: '20260512FH01',
                      productionDate: '2026-05-12',
                      bestBeforeDate: '2028-05-11',
                      packageSize: '750g',
                      brandId: 'brand_feihe',
                      includeDemoRecords: false
                    };
                    syncFieldsFromInput(input);
                    runVerificationAndShowResult(input);
                  }}
                  className="spec-chip !py-1 !px-2.5 !text-[12px]"
                >
                  3. 绿态：未在召回记录中
                </button>
                <button
                  type="button"
                  data-testid="verify-state-incomplete"
                  onClick={() => {
                    const input: VerificationQueryInput = {
                      brand: '飞鹤 Feihe',
                      productName: '星飞帆卓睿婴儿配方奶粉（0—6月龄，1段）',
                      ageStage: '1段（0—6月龄）',
                      manufacturer: '黑龙江飞鹤乳业有限公司',
                      productType: 'INFANT_FORMULA',
                      countryOrMarket: 'CN',
                      batchNumber: '20260512FH01',
                      brandId: 'brand_feihe',
                      includeDemoRecords: false
                    };
                    syncFieldsFromInput(input);
                    runVerificationAndShowResult(input, {
                      simulateSourceUnavailable: true
                    });
                  }}
                  className="spec-chip !py-1 !px-2.5 !text-[12px]"
                >
                  4. 灰态：暂无法完成核查
                </button>
              </div>
            </div>
          )}
        </div>
      </details>

      <footer className="pt-1 pb-5 text-center">
        <p className="text-[12px] text-[var(--muted)]">
          信息仅供召回记录核查参考，不构成产品安全保证。
        </p>
      </footer>
    </main>
  );
};
