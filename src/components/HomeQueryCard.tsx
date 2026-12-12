import React, { useState } from 'react';
import {
  AlertCircle,
  Barcode,
  Calendar,
  Camera,
  CheckCircle2,
  History,
  Loader2,
  RotateCcw,
  ShieldCheck,
  X
} from 'lucide-react';
import {
  BarcodeLookupResult,
  CatalogBrandNode,
  FilteredRecallItem
} from '../types/recall';
import { CascadingCatalogOptionsResult } from '../utils/recallFormatters';
import {
  ExtractedBarcodeCandidate,
  extractBarcodeCandidate
} from '../utils/barcodeAutoApply';
import {
  RecentCheckRecord,
  formatRecentCheckLabel,
  normalizeUserBatchInput
} from '../utils/recentChecks';
import { ExpiryCalendarPopover } from './ExpiryCalendarPopover';
import { AllBrandsDrawerModal } from './modals/AllBrandsDrawerModal';

export interface HomeQueryCardProps {
  activeHomeTab: 'QUERY' | 'RECALLS';
  setActiveHomeTab: React.Dispatch<React.SetStateAction<'QUERY' | 'RECALLS'>>;
  allLatestRecallItems: FilteredRecallItem[];
  hasActiveCatalogFilter: boolean;
  handleClearCatalogFilters: () => void;
  handleHomeSearchSubmit: (e: React.FormEvent) => void;
  isDataLoading: boolean;
  isOcrLoading: boolean;
  isVerifying: boolean;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  brandSearchKeyword: string;
  setBrandSearchKeyword: React.Dispatch<React.SetStateAction<string>>;
  lockedByBarcode: string | null;
  clearLockedBrandSelection: () => void;
  homeHint: string | null;
  setHomeHint: React.Dispatch<React.SetStateAction<string | null>>;
  allCatalogBrands: CatalogBrandNode[];
  searchedBrands: CatalogBrandNode[];
  showAllBrands: boolean;
  setShowAllBrands: React.Dispatch<React.SetStateAction<boolean>>;
  selectedBrandId: string;
  isManualBrandMode: boolean;
  handleSelectBrand: (brandId: string) => void;
  manualBrandName: string;
  setManualBrandName: React.Dispatch<React.SetStateAction<string>>;
  manualProductName: string;
  setManualProductName: React.Dispatch<React.SetStateAction<string>>;
  setShowBarcodeModal: React.Dispatch<React.SetStateAction<boolean>>;
  searchBarcodeCandidate: ExtractedBarcodeCandidate;
  detectedSearchBarcode: BarcodeLookupResult | null;
  dismissedSearchBarcode: string | null;
  isRemoteBarcodeLoading: boolean;
  remoteBarcodeCache: Record<string, BarcodeLookupResult>;
  onDismissSearchBarcode: () => void;
  onRestoreSearchBarcode: () => void;
  cascadingOptions: CascadingCatalogOptionsResult;
  selectedSubBrandId: string;
  handleSelectSubBrand: (subBrandId: string) => void;
  selectedProductLineId: string;
  handleSelectProductLine: (productLineId: string) => void;
  selectedStage: string;
  handleSelectStage: (stageVal: string) => void;
  selectedSkuId: string;
  handleSelectSku: (skuId: string) => void;
  setGuideBrandId: React.Dispatch<React.SetStateAction<string>>;
  setShowBatchGuideModal: React.Dispatch<React.SetStateAction<boolean>>;
  homeBatchInput: string;
  setHomeBatchInput: React.Dispatch<React.SetStateAction<string>>;
  canBottomOcrSuccess: string | null;
  setCanBottomOcrSuccess: React.Dispatch<React.SetStateAction<string | null>>;
  fileInputBarcodeRef: React.RefObject<HTMLInputElement | null>;
  handleBarcodePhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenBarcodeCamera: () => void;
  fileInputHomeRef: React.RefObject<HTMLInputElement | null>;
  handleCanBottomPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenCanBottomCamera: () => void;
  homeBestBeforeInput: string;
  setHomeBestBeforeInput: React.Dispatch<React.SetStateAction<string>>;
  showExpiryCalendarPopover: boolean;
  setShowExpiryCalendarPopover: React.Dispatch<React.SetStateAction<boolean>>;
  calendarYear: number;
  setCalendarYear: React.Dispatch<React.SetStateAction<number>>;
  calendarMonth: number;
  setCalendarMonth: React.Dispatch<React.SetStateAction<number>>;
  ocrError: string | null;
  selectedBrandHasRecalls?: boolean;
  recentChecks?: RecentCheckRecord[];
  onQuickRecheckRecent?: (item: RecentCheckRecord) => void;
  onRemoveRecentCheck?: (id: string) => void;
  onClearRecentChecks?: () => void;
}

const COMPACT_BRAND_IDS = [
  'brand_feihe',
  'brand_junlebao',
  'brand_beingmate',
  'brand_yili',
  'brand_kabrita',
  'brand_aptamil',
  'brand_meadjohnson',
  'brand_nestle',
  'brand_a2',
  'brand_friso'
];

export const HomeQueryCard: React.FC<HomeQueryCardProps> = ({
  hasActiveCatalogFilter,
  handleClearCatalogFilters,
  handleHomeSearchSubmit,
  isDataLoading,
  isOcrLoading,
  isVerifying,
  searchQuery,
  setSearchQuery,
  brandSearchKeyword,
  setBrandSearchKeyword,
  lockedByBarcode,
  clearLockedBrandSelection,
  homeHint,
  setHomeHint,
  allCatalogBrands,
  searchedBrands,
  showAllBrands,
  setShowAllBrands,
  selectedBrandId,
  isManualBrandMode,
  handleSelectBrand,
  manualBrandName,
  setManualBrandName,
  manualProductName,
  setManualProductName,
  searchBarcodeCandidate,
  detectedSearchBarcode,
  dismissedSearchBarcode,
  isRemoteBarcodeLoading,
  remoteBarcodeCache,
  onDismissSearchBarcode,
  onRestoreSearchBarcode,
  cascadingOptions,
  selectedSubBrandId,
  handleSelectSubBrand,
  selectedProductLineId,
  handleSelectProductLine,
  selectedStage,
  handleSelectStage,
  selectedSkuId,
  handleSelectSku,
  setGuideBrandId,
  setShowBatchGuideModal,
  homeBatchInput,
  setHomeBatchInput,
  canBottomOcrSuccess,
  setCanBottomOcrSuccess,
  fileInputBarcodeRef,
  handleBarcodePhotoUpload,
  onOpenBarcodeCamera,
  fileInputHomeRef,
  handleCanBottomPhotoUpload,
  onOpenCanBottomCamera,
  homeBestBeforeInput,
  setHomeBestBeforeInput,
  showExpiryCalendarPopover,
  setShowExpiryCalendarPopover,
  calendarYear,
  setCalendarYear,
  calendarMonth,
  setCalendarMonth,
  ocrError,
  selectedBrandHasRecalls = false,
  recentChecks = [],
  onQuickRecheckRecent,
  onRemoveRecentCheck,
  onClearRecentChecks
}) => {
  const [batchCleanNotice, setBatchCleanNotice] = useState<string | null>(null);

  return (
    <section
      id="home-query-card"
      data-testid="home-query-card"
      className="spec-card relative z-20 !-mt-[84px]"
    >
      <form
        onSubmit={handleHomeSearchSubmit}
        className="space-y-4"
        noValidate
      >
        {/* 第一步：品牌（搜索/条码复合输入框 + 品牌胶囊）— V1.1 经典上下排布样式 */}
        <div
          id="step-brand"
          data-testid="step-brand"
          className="space-y-2.5"
        >
          <div
            data-testid="top-search-section"
            className="space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="home-search-input"
                className="spec-field-label !mb-0"
              >
                品牌
              </label>
              {hasActiveCatalogFilter && (
                <button
                  type="button"
                  data-testid="reset-selector-btn"
                  onClick={handleClearCatalogFilters}
                  className="spec-btn-link inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  <span>重置已选条件</span>
                </button>
              )}
            </div>

            {isDataLoading ? (
              <div
                data-testid="search-input-skeleton"
                aria-hidden="true"
                className="w-full h-11 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] animate-pulse"
              />
            ) : (
              <div
                className={`relative flex items-center w-full transition-opacity duration-200 ${
                  isOcrLoading ? 'animate-pulse opacity-80' : 'opacity-100'
                }`}
              >
                <input
                  id="home-search-input"
                  data-testid="home-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    const candidate = extractBarcodeCandidate(val);
                    setBrandSearchKeyword(
                      candidate.isNumericBarcodeLike ? '' : val
                    );
                    if (
                      lockedByBarcode &&
                      candidate.digits !== lockedByBarcode
                    ) {
                      clearLockedBrandSelection();
                    }
                    if (homeHint) setHomeHint(null);
                  }}
                  placeholder="输入条码或品牌，支持拼音"
                  className="spec-input !pr-24"
                />
                <div className="absolute right-1.5 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setBrandSearchKeyword('');
                        if (lockedByBarcode) {
                          clearLockedBrandSelection();
                        }
                      }}
                      aria-label="清空搜索"
                      className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <input
                    ref={fileInputBarcodeRef}
                    id="home-barcode-photo-upload"
                    data-testid="home-barcode-photo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isOcrLoading || isVerifying}
                    onChange={handleBarcodePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="barcode-scan-entry-btn"
                    disabled={isOcrLoading || isVerifying}
                    onClick={onOpenBarcodeCamera}
                    title="调用摄像头扫码或从相册上传条形码图片"
                    aria-label="调用摄像头扫码或从相册上传条形码图片"
                    className={`spec-btn-inline-action select-none ${
                      isOcrLoading || isVerifying
                        ? 'opacity-70 cursor-wait'
                        : ''
                    }`}
                  >
                    {isOcrLoading ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin shrink-0 text-[var(--brand)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Barcode
                        className="w-3.5 h-3.5 shrink-0 text-[var(--brand)]"
                        aria-hidden="true"
                      />
                    )}
                    <span>扫码</span>
                  </button>
                </div>
              </div>
            )}

            {/* 条形码自动识别与轻量纠错条：输入完整条码自动锁定，仅在有误/不符时一键纠偏 */}
            {(searchBarcodeCandidate.completeness === 'INCOMPLETE_LENGTH' ||
              searchBarcodeCandidate.completeness === 'TOO_LONG') && (
              <div
                data-testid="barcode-length-warning-banner"
                className="spec-banner b-unknown flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 text-[12.5px]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {searchBarcodeCandidate.completeness === 'TOO_LONG'
                      ? `条码位数超出（已输入 ${searchBarcodeCandidate.digits.length} 位），标准条码通常为 8 / 12 / 13 / 14 位，请核对是否多输了数字`
                      : `已输入 ${searchBarcodeCandidate.digits.length} 位数字，输入完整 12 或 13 位条码后将自动识别`}
                  </span>
                </div>
                {searchBarcodeCandidate.completeness === 'TOO_LONG' && (
                  <button
                    type="button"
                    data-testid="barcode-clear-btn"
                    onClick={() => {
                      setSearchQuery('');
                      setBrandSearchKeyword('');
                      clearLockedBrandSelection();
                    }}
                    className="spec-btn-link !text-[12px] shrink-0"
                  >
                    清空重输
                  </button>
                )}
              </div>
            )}

            {detectedSearchBarcode &&
              detectedSearchBarcode.found &&
              (() => {
                const isDismissed =
                  dismissedSearchBarcode === detectedSearchBarcode.barcode;
                const isSearchingRemote =
                  !detectedSearchBarcode.brand_id &&
                  (isRemoteBarcodeLoading ||
                    (detectedSearchBarcode.source === 'PREFIX_RULES' &&
                      !remoteBarcodeCache[detectedSearchBarcode.barcode]));

                if (isDismissed) {
                  const hasManualOverride = Boolean(
                    selectedBrandId || isManualBrandMode
                  );
                  return (
                    <div
                      data-testid="barcode-correction-banner"
                      className="spec-banner b-unknown flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 text-[12.5px]">
                        <AlertCircle
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {hasManualOverride
                            ? `已按您的选择切换品牌（已忽略条码 ${detectedSearchBarcode.barcode}）`
                            : '已取消自动锁定，请直接在下方点选正确品牌与系列'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {!isManualBrandMode && (
                          <button
                            type="button"
                            data-testid="barcode-manual-fallback-btn"
                            onClick={() => handleSelectBrand('__MANUAL__')}
                            className="spec-btn-link !text-[12px]"
                          >
                            手动输入品牌
                          </button>
                        )}
                        {detectedSearchBarcode.brand_id && (
                          <button
                            type="button"
                            data-testid="barcode-restore-btn"
                            onClick={onRestoreSearchBarcode}
                            className="spec-btn-link !text-[12px]"
                          >
                            恢复识别
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="barcode-clear-btn"
                          onClick={() => {
                            setSearchQuery('');
                            setBrandSearchKeyword('');
                            if (!hasManualOverride) {
                              clearLockedBrandSelection();
                            }
                          }}
                          className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          清空条码
                        </button>
                      </div>
                    </div>
                  );
                }

                if (detectedSearchBarcode.brand_id) {
                  return (
                    <div
                      data-testid="search-barcode-detected-banner"
                      className={`spec-banner flex flex-wrap items-center justify-between gap-2 ${
                        detectedSearchBarcode.stage ? 'b-verified' : 'b-imported'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1 text-[12.5px] leading-snug">
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0"
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          已自动识别：
                          <strong>{detectedSearchBarcode.brand_name}</strong>
                          （{detectedSearchBarcode.market_label}）
                          {detectedSearchBarcode.stage
                            ? `· ${detectedSearchBarcode.product_name}`
                            : ' · 已锁定品牌与版本，可在下方选系列'}
                        </span>
                      </div>
                      <button
                        type="button"
                        data-testid="barcode-correction-btn"
                        onClick={onDismissSearchBarcode}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/75 border border-black/10 text-[12px] font-medium text-[var(--ink)] hover:bg-white hover:border-[var(--brand)] transition-colors shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>不是这一款？</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    data-testid="search-barcode-detected-banner"
                    className="spec-banner b-unknown flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 text-[12.5px]">
                      {isSearchingRemote ? (
                        <Loader2
                          className="w-4 h-4 shrink-0 animate-spin text-[var(--brand)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Barcode
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isSearchingRemote ? (
                          <>
                            正在自动识别条码{' '}
                            <strong>{detectedSearchBarcode.barcode}</strong>...
                          </>
                        ) : (
                          <>
                            未匹配到具体品牌（条码{' '}
                            <strong>{detectedSearchBarcode.barcode}</strong> ·{' '}
                            {detectedSearchBarcode.market_label}
                            ），请在下方直接选择品牌
                          </>
                        )}
                      </span>
                    </div>
                    {!isSearchingRemote && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid="barcode-manual-fallback-btn"
                          onClick={() => handleSelectBrand('__MANUAL__')}
                          className="spec-btn-link !text-[12px]"
                        >
                          手动输入品牌
                        </button>
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(
                            `${detectedSearchBarcode.barcode} baby formula milk`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="spec-tag spec-tag-slate hover:opacity-80"
                        >
                          Google 识码 ↗
                        </a>
                        <button
                          type="button"
                          data-testid="barcode-clear-btn"
                          onClick={() => {
                            setSearchQuery('');
                            setBrandSearchKeyword('');
                            clearLockedBrandSelection();
                          }}
                          className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          清空
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
          </div>

          {/* 品牌胶囊列表（.spec-chip） */}
          {isDataLoading ? (
            <div
              data-testid="catalog-select-skeleton"
              aria-hidden="true"
              className="flex flex-wrap gap-2 pt-1 animate-pulse"
            >
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-8 w-20 rounded-full bg-[var(--surface-sunken)] border border-[var(--line)]"
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2.5 pt-0.5">
              <div
                data-testid="hot-brands-bar"
                className="flex flex-wrap gap-2"
              >
                {(() => {
                  const compactBrands = COMPACT_BRAND_IDS.map((id) =>
                    allCatalogBrands.find((b) => b.brand_id === id)
                  ).filter((b): b is CatalogBrandNode => Boolean(b));

                  // 桌面端默认展示 10 个高频品牌（排成 2 行），移动端默认取前 7 个高频品牌（配合末尾「更多 ▾」恰好排成 2 行）
                  const desktopCompactBase = [...compactBrands];
                  if (
                    selectedBrandId &&
                    !desktopCompactBase.some(
                      (b) => b.brand_id === selectedBrandId
                    )
                  ) {
                    const sel = allCatalogBrands.find(
                      (b) => b.brand_id === selectedBrandId
                    );
                    if (sel) {
                      desktopCompactBase.pop();
                      desktopCompactBase.unshift(sel);
                    }
                  }

                  const mobileCompactIds = new Set(
                    desktopCompactBase.slice(0, 7).map((b) => b.brand_id)
                  );

                  const visibleBrands = brandSearchKeyword.trim()
                    ? searchedBrands
                    : showAllBrands
                      ? allCatalogBrands
                      : desktopCompactBase;

                  return visibleBrands.map((b) => {
                    const isSelected =
                      selectedBrandId === b.brand_id && !isManualBrandMode;
                    const shortLabel = b.aliases[0] || b.brand_name;
                    const isDesktopCompactMember = desktopCompactBase.some(
                      (cb) => cb.brand_id === b.brand_id
                    );
                    const isMobileCompactMember = mobileCompactIds.has(
                      b.brand_id
                    );

                    // 未输入搜索词时：
                    // - 移动端主卡片始终保持 7 个品牌 + 「更多 ▾」（严格 2 行），其余品牌在右侧滑入抽屉内展示
                    // - 桌面端默认展示 10 个品牌 + 「更多 ▾」（严格 2 行），点击「更多 ▾」后原地展开全部品牌
                    let responsiveVisibilityClass = '';
                    if (!brandSearchKeyword.trim()) {
                      if (!isMobileCompactMember) {
                        if (showAllBrands || isDesktopCompactMember) {
                          responsiveVisibilityClass = '!hidden sm:!inline-flex';
                        } else {
                          responsiveVisibilityClass = '!hidden';
                        }
                      }
                    }

                    return (
                      <button
                        key={b.brand_id}
                        type="button"
                        data-testid={`hot-brand-${b.brand_id}`}
                        onClick={() =>
                          handleSelectBrand(isSelected ? '' : b.brand_id)
                        }
                        className={`spec-chip ${
                          isSelected ? 'is-active' : ''
                        } ${responsiveVisibilityClass}`}
                      >
                        <span>{shortLabel}</span>
                      </button>
                    );
                  });
                })()}

                {!brandSearchKeyword.trim() && (
                  <button
                    type="button"
                    data-testid="toggle-all-brands-btn"
                    aria-expanded={showAllBrands}
                    onClick={() => setShowAllBrands((prev) => !prev)}
                    className="spec-chip is-muted inline-flex items-center"
                  >
                    <span className="sm:hidden">更多</span>
                    <span className="hidden sm:inline">
                      {showAllBrands ? '收起' : '更多'}
                    </span>
                    <svg
                      className={`spec-triangle-icon ${
                        showAllBrands ? 'is-open' : ''
                      }`}
                      viewBox="0 0 10 8"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M1.1 1.5h7.8a.6.6 0 0 1 .5.93L5.5 7.1a.6.6 0 0 1-1 0L.6 2.43a.6.6 0 0 1 .5-.93Z" />
                    </svg>
                  </button>
                )}
              </div>

              {/* 全部品牌右侧滑入抽屉（仅在手机端 <640px 生效，桌面端不弹窗） */}
              <AllBrandsDrawerModal
                isOpen={showAllBrands}
                onClose={() => setShowAllBrands(false)}
                allCatalogBrands={allCatalogBrands}
                selectedBrandId={selectedBrandId}
                isManualBrandMode={isManualBrandMode}
                onSelectBrand={handleSelectBrand}
              />

              {/* 弱化手动输入入口：桌面端点击「更多」原地展开后（或双端输入搜索词后）在下方低调展示 */}
              {(showAllBrands || Boolean(brandSearchKeyword.trim())) &&
                !isManualBrandMode && (
                  <div
                    data-testid="manual-brand-subtle-row"
                    className={`pt-0.5 text-[12px] text-[var(--muted)] items-center gap-1 ${
                      brandSearchKeyword.trim() ? 'flex' : 'hidden sm:flex'
                    }`}
                  >
                    <span>品牌没显示？</span>
                    <button
                      type="button"
                      data-testid="manual-brand-mode-btn"
                      onClick={() => handleSelectBrand('__MANUAL__')}
                      className="spec-btn-link !text-[12px]"
                    >
                      手动输入
                    </button>
                  </div>
                )}

              {/* 目录外手动输入品牌与产品名（内置顶部标题栏与明显的「关闭」按钮） */}
              {isManualBrandMode && (
                <div
                  data-testid="manual-brand-inputs"
                  className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line)]">
                    <span className="text-[12.5px] font-semibold text-[var(--ink)]">
                      手动输入其他品牌
                    </span>
                    <button
                      type="button"
                      data-testid="close-manual-brand-btn"
                      onClick={() => handleSelectBrand('')}
                      aria-label="关闭手动输入"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--line)] text-[12px] font-medium text-[var(--body-soft)] hover:text-[var(--ink)] hover:border-[var(--brand)] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>关闭</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="manual-brand-input"
                        className="spec-field-label"
                      >
                        品牌名称
                      </label>
                      <input
                        id="manual-brand-input"
                        data-testid="manual-brand-input"
                        type="text"
                        value={manualBrandName}
                        onChange={(e) => setManualBrandName(e.target.value)}
                        placeholder="输入任意奶粉品牌名称"
                        className="spec-input"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="manual-product-input"
                        className="spec-field-label"
                      >
                        产品系列/名称（选填）
                      </label>
                      <input
                        id="manual-product-input"
                        data-testid="manual-product-input"
                        type="text"
                        value={manualProductName}
                        onChange={(e) => setManualProductName(e.target.value)}
                        placeholder="如：白金版 1段 / 成人高钙奶粉"
                        className="spec-input"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 渐进式级联展开：版本 -> 系列 -> 段位（V1.1 经典上下排布 + .spec-chip 胶囊） */}
        {cascadingOptions.selectedBrand && !isManualBrandMode && (
          <div
            data-testid="cascading-hierarchy-panel"
            className="pt-3 border-t border-[var(--line)] space-y-3.5"
          >
            {/* 版本选择 */}
            {!cascadingOptions.skipsVersionStep && (
              <div
                data-testid="step-version-country"
                className="space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="catalog-subbrand-select"
                    className="spec-field-label !mb-0"
                  >
                    版本
                  </label>
                  <span className="text-[12px] text-[var(--muted)]">
                    已选品牌：{cascadingOptions.selectedBrand.brand_name}
                  </span>
                </div>

                <div
                  data-testid="version-pills-group"
                  className="flex flex-wrap gap-2"
                >
                  {cascadingOptions.marketVersions.map((mv) => {
                    const active = selectedSubBrandId === mv.version_id;
                    return (
                      <button
                        key={mv.version_id}
                        type="button"
                        data-testid={`version-option-${mv.version_id}`}
                        onClick={() => handleSelectSubBrand(mv.version_id)}
                        className={`spec-chip ${active ? 'is-active' : ''}`}
                      >
                        {mv.label}
                      </button>
                    );
                  })}
                </div>

                <select
                  id="catalog-subbrand-select"
                  data-testid="catalog-subbrand-select"
                  value={selectedSubBrandId}
                  onChange={(e) => handleSelectSubBrand(e.target.value)}
                  className="sr-only"
                  aria-label="选择销售国家或地区版本"
                >
                  <option value="">请选择版本</option>
                  {cascadingOptions.marketVersions.map((mv) => (
                    <option key={mv.version_id} value={mv.version_id}>
                      {mv.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* 系列选择 */}
            {(cascadingOptions.skipsVersionStep ||
              Boolean(selectedSubBrandId)) &&
              !cascadingOptions.skipsProductLine && (
                <div
                  data-testid="step-product-series"
                  className="space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="catalog-productline-select"
                      className="spec-field-label !mb-0"
                    >
                      系列
                    </label>
                    {cascadingOptions.skipsVersionStep && (
                      <span className="text-[12px] text-[var(--muted)]">
                        已选品牌：{cascadingOptions.selectedBrand.brand_name}
                        {cascadingOptions.marketVersions[0]
                          ? ` · ${cascadingOptions.marketVersions[0].label}`
                          : ''}
                      </span>
                    )}
                  </div>

                  <div
                    data-testid="series-pills-group"
                    className="flex flex-wrap gap-2"
                  >
                    {cascadingOptions.productLines.map((pl) => {
                      const active =
                        selectedProductLineId === pl.product_line_id;
                      const groupBadge =
                        pl.target_group === 'MATERNAL'
                          ? '孕产妇'
                          : pl.target_group === 'SENIOR_HEALTH'
                            ? '中老年'
                            : pl.target_group === 'ADULT_FAMILY'
                              ? '成人/全家'
                              : pl.target_group === 'CHILD_GROWTH'
                                ? '儿童成长'
                                : null;
                      return (
                        <button
                          key={pl.product_line_id}
                          type="button"
                          data-testid={`series-option-${pl.product_line_id}`}
                          onClick={() =>
                            handleSelectProductLine(pl.product_line_id)
                          }
                          className={`spec-chip inline-flex items-center gap-1.5 ${
                            active ? 'is-active' : ''
                          }`}
                        >
                          <span>{pl.product_line_name}</span>
                          {groupBadge && (
                            <span
                              className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[var(--surface-sunken)] text-[var(--muted)]'
                              }`}
                            >
                              {groupBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <select
                    id="catalog-productline-select"
                    data-testid="catalog-productline-select"
                    value={selectedProductLineId}
                    onChange={(e) => handleSelectProductLine(e.target.value)}
                    className="sr-only"
                    aria-label="选择产品系列"
                  >
                    <option value="">请选择产品系列</option>
                    {cascadingOptions.productLines.map((pl) => (
                      <option
                        key={pl.product_line_id}
                        value={pl.product_line_id}
                      >
                        {pl.product_line_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

            {/* 段位选择 */}
            {(Boolean(selectedProductLineId) ||
              ((cascadingOptions.skipsVersionStep ||
                Boolean(selectedSubBrandId)) &&
                cascadingOptions.skipsProductLine)) &&
              cascadingOptions.stages.length > 0 && (
                <div
                  data-testid="step-formula-stage"
                  className="space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="spec-field-label !mb-0">段位</span>
                    {(() => {
                      const activePl = cascadingOptions.productLines.find(
                        (pl) => pl.product_line_id === selectedProductLineId
                      );
                      const isAdultOrMaternal =
                        (activePl?.target_group &&
                          [
                            'MATERNAL',
                            'SENIOR_HEALTH',
                            'ADULT_FAMILY',
                            'CHILD_GROWTH'
                          ].includes(activePl.target_group)) ||
                        [
                          '孕产妇配方',
                          '儿童成长',
                          '成人全脂',
                          '成人脱脂',
                          '中老年配方'
                        ].includes(selectedStage) ||
                        (cascadingOptions.selectedBrand?.target_groups &&
                          cascadingOptions.selectedBrand.target_groups.every(
                            (tg) =>
                              [
                                'MATERNAL',
                                'SENIOR_HEALTH',
                                'ADULT_FAMILY',
                                'CHILD_GROWTH'
                              ].includes(tg)
                          ));
                      if (!isAdultOrMaternal) return null;
                      const stdLabel =
                        activePl?.target_group === 'MATERNAL' ||
                        selectedStage === '孕产妇配方'
                          ? 'GB 31601 孕产妇调制乳粉标准'
                          : 'GB 19644 调制乳粉/全脂脱脂乳粉标准';
                      return (
                        <span
                          data-testid="regulatory-standard-badge"
                          className="spec-tag spec-tag-green inline-flex items-center gap-1"
                        >
                          <ShieldCheck
                            className="w-3 h-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {stdLabel} · 与婴配粉召回独立隔离核验
                          </span>
                        </span>
                      );
                    })()}
                  </div>

                  <div
                    data-testid="catalog-stage-group"
                    className="flex flex-wrap gap-2"
                  >
                    {cascadingOptions.stages.map((st) => {
                      const active = selectedStage === st.stage;
                      return (
                        <button
                          key={st.stage}
                          type="button"
                          data-testid={`stage-option-${st.stage}`}
                          onClick={() => handleSelectStage(st.stage)}
                          className={`spec-chip ${active ? 'is-active' : ''}`}
                        >
                          {st.stage_label || st.stage}
                        </button>
                      );
                    })}
                  </div>

                  {selectedStage && cascadingOptions.skus.length > 0 && (
                    <select
                      id="catalog-sku-select"
                      data-testid="catalog-sku-select"
                      value={selectedSkuId}
                      onChange={(e) => handleSelectSku(e.target.value)}
                      className="sr-only"
                      aria-label="选择包装规格"
                    >
                      <option value="">默认规格</option>
                      {cascadingOptions.skus.map((sk) => (
                        <option key={sk.sku_id} value={sk.sku_id}>
                          {sk.sku_name}（规格：{sk.specification}）
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
          </div>
        )}

        {/* 罐底批号 + 保质期（选填）上下分两行排布 + 淡色小字说明（V1.1 样式） */}
        <div className="pt-1 space-y-2.5">
          <div className="grid grid-cols-1 gap-3.5 w-full">
            <div>
              <div className="flex items-center justify-between mb-1.5 min-h-[24px]">
                <label
                  htmlFor="home-batch-input"
                  className="spec-field-label !mb-0 !text-[var(--ink)] !font-medium"
                >
                  罐底批号
                </label>
                <button
                  type="button"
                  data-testid="batch-input-guide-link"
                  onClick={() => {
                    setGuideBrandId(selectedBrandId || '');
                    setShowBatchGuideModal(true);
                  }}
                  className="spec-btn-link py-0.5 px-1 -my-0.5"
                >
                  罐底喷码怎么看？
                </button>
              </div>

              <div className="relative flex items-center w-full">
                <input
                  id="home-batch-input"
                  data-testid="home-batch-input"
                  type="text"
                  value={homeBatchInput}
                  onChange={(e) => {
                    setHomeBatchInput(e.target.value);
                    if (homeHint) setHomeHint(null);
                    if (canBottomOcrSuccess) setCanBottomOcrSuccess(null);
                    if (batchCleanNotice) setBatchCleanNotice(null);
                  }}
                  onBlur={() => {
                    const normalized = normalizeUserBatchInput(homeBatchInput);
                    if (normalized !== homeBatchInput) {
                      setHomeBatchInput(normalized);
                      if (normalized) {
                        setBatchCleanNotice('已自动转为标准半角批号格式');
                      }
                    }
                  }}
                  placeholder="例：251261P2、525411423B"
                  className="spec-input spec-input-mono !pr-26 !text-[var(--ink)] placeholder:!text-[var(--placeholder)]"
                />

                <div className="absolute right-1.5 flex items-center gap-1">
                  {homeBatchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setHomeBatchInput('');
                        if (canBottomOcrSuccess) setCanBottomOcrSuccess(null);
                      }}
                      aria-label="清空批次号"
                      className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <input
                    ref={fileInputHomeRef}
                    id="home-photo-upload"
                    data-testid="home-photo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isOcrLoading || isVerifying}
                    onChange={handleCanBottomPhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="home-photo-upload-label"
                    disabled={isOcrLoading || isVerifying}
                    aria-busy={isOcrLoading}
                    onClick={onOpenCanBottomCamera}
                    title="拍罐底自动识别批次号与保质期"
                    aria-label="拍罐底自动识别批次号与保质期"
                    className={`spec-btn-inline-action select-none ${
                      isOcrLoading || isVerifying
                        ? 'opacity-70 cursor-wait'
                        : ''
                    }`}
                  >
                    {isOcrLoading ? (
                      <Loader2
                        data-testid="ocr-upload-spinner"
                        className="w-3.5 h-3.5 animate-spin shrink-0 text-[var(--brand)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Camera
                        className="w-3.5 h-3.5 shrink-0 text-[var(--brand)]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{isOcrLoading ? '识别中' : '拍罐底'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="flex items-center justify-between mb-1.5 min-h-[24px]">
                <label
                  htmlFor="home-best-before-input"
                  className="spec-field-label !mb-0 !text-[var(--ink)] !font-medium"
                >
                  保质期（选填）
                </label>
              </div>
              <div className="relative flex items-center w-full">
                <input
                  id="home-best-before-input"
                  data-testid="home-best-before-input"
                  type="text"
                  value={homeBestBeforeInput}
                  onChange={(e) => {
                    setHomeBestBeforeInput(e.target.value);
                    if (homeHint) setHomeHint(null);
                    if (canBottomOcrSuccess) setCanBottomOcrSuccess(null);
                  }}
                  placeholder="年 /月/日"
                  className="spec-input spec-input-mono !pr-20 !text-[var(--ink)] placeholder:!text-[var(--placeholder)]"
                />
                <div className="absolute right-1.5 flex items-center gap-1">
                  {homeBestBeforeInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setHomeBestBeforeInput('');
                        if (canBottomOcrSuccess) setCanBottomOcrSuccess(null);
                      }}
                      aria-label="清空保质期"
                      className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="home-best-before-calendar-btn"
                    onClick={() => {
                      const match = homeBestBeforeInput
                        .trim()
                        .match(/^(\d{4})[-/.](\d{1,2})/);
                      if (match) {
                        const y = parseInt(match[1], 10);
                        const m = parseInt(match[2], 10);
                        if (y >= 2020 && y <= 2032 && m >= 1 && m <= 12) {
                          setCalendarYear(y);
                          setCalendarMonth(m);
                        }
                      }
                      setShowExpiryCalendarPopover((prev) => !prev);
                    }}
                    title="选择保质期日期"
                    aria-label="选择保质期日期"
                    aria-expanded={showExpiryCalendarPopover}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-xs)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 保质期日历选择浮层 */}
              {showExpiryCalendarPopover && (
                <ExpiryCalendarPopover
                  calendarYear={calendarYear}
                  setCalendarYear={setCalendarYear}
                  calendarMonth={calendarMonth}
                  setCalendarMonth={setCalendarMonth}
                  homeBestBeforeInput={homeBestBeforeInput}
                  setHomeBestBeforeInput={setHomeBestBeforeInput}
                  homeHint={homeHint}
                  setHomeHint={setHomeHint}
                  setShowExpiryCalendarPopover={setShowExpiryCalendarPopover}
                />
              )}
            </div>
          </div>

          {batchCleanNotice && (
            <p
              data-testid="batch-normalized-notice"
              className="text-[12px] text-[var(--brand)] flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{batchCleanNotice}</span>
            </p>
          )}

          <p
            data-testid="batch-expiry-helper-note"
            className={`spec-field-note text-[12px] leading-[1.55] ${
              selectedBrandHasRecalls &&
              !homeBatchInput.trim() &&
              !homeBestBeforeInput.trim()
                ? 'text-[var(--review-fg)]'
                : 'text-[var(--placeholder)]'
            }`}
          >
            {selectedBrandHasRecalls &&
            !homeBatchInput.trim() &&
            !homeBestBeforeInput.trim()
              ? '该品牌存在历史召回记录，补充罐底批号或保质期可精准定位到您手里这一罐（也可直接查品牌级公告）。'
              : '两项至少填一项。批号印在罐底喷码里，能定位到具体这一罐；保质期只在公告按日期召回时才起作用。'}
          </p>

          {canBottomOcrSuccess && (
            <div
              role="status"
              data-testid="can-bottom-ocr-feedback"
              className="spec-banner b-verified flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{canBottomOcrSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setCanBottomOcrSuccess(null)}
                className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
                aria-label="关闭识别提示"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {homeHint && (
          <p
            role="alert"
            data-testid="home-input-hint"
            className="spec-banner b-imported"
          >
            {homeHint}
          </p>
        )}

        {ocrError && (
          <p
            role="alert"
            className="spec-banner !bg-[var(--recall-bg)] !border-[var(--recall-line)] !text-[var(--recall-fg)]"
          >
            {ocrError}
          </p>
        )}

        {/* 主操作 CTA 按钮（V1.1 .spec-btn-primary） */}
        <button
          type="submit"
          disabled={isVerifying || isOcrLoading}
          aria-busy={isVerifying || isOcrLoading}
          data-testid="home-submit-btn"
          className="spec-btn-primary w-full inline-flex items-center justify-center gap-2"
        >
          {(isVerifying || isOcrLoading) && (
            <Loader2
              data-testid="home-submit-spinner"
              className="w-4 h-4 animate-spin shrink-0"
              aria-hidden="true"
            />
          )}
          <span>
            {isVerifying
              ? '正在查询召回记录...'
              : isOcrLoading
                ? '正在识别包装照片...'
                : '立即查询'}
          </span>
        </button>

        {/* 本地最近核查快捷复查条（纯本地存储，首次访问完全隐藏，零首屏负担） */}
        {recentChecks.length > 0 && onQuickRecheckRecent && (
          <div
            data-testid="recent-checks-bar"
            className="pt-3 border-t border-dashed border-[var(--line)] space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <History className="w-3.5 h-3.5 text-[var(--brand)]" aria-hidden="true" />
                <span>最近核查（仅存本机，点击可实时复查）</span>
              </span>
              {onClearRecentChecks && (
                <button
                  type="button"
                  data-testid="clear-recent-checks-btn"
                  onClick={onClearRecentChecks}
                  className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)] underline underline-offset-2 cursor-pointer"
                >
                  清空
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {recentChecks.slice(0, 3).map((item) => {
                const dotColor =
                  item.status === 'FOUND_MATCH'
                    ? 'bg-[var(--recall)]'
                    : item.status === 'POSSIBLE_MATCH'
                      ? 'bg-[var(--review)]'
                      : item.status === 'NO_MATCH_FOUND'
                        ? 'bg-[var(--clear)]'
                        : 'bg-[var(--unknown)]';
                const label = formatRecentCheckLabel(item);
                return (
                  <div
                    key={item.id}
                    data-testid="recent-check-chip"
                    className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--surface-sunken)] hover:border-[var(--line-strong)] transition-colors max-w-full"
                  >
                    <button
                      type="button"
                      onClick={() => onQuickRecheckRecent(item)}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 text-[12px] text-[var(--ink)] cursor-pointer truncate max-w-[230px]"
                      title={`点击实时复查：${label}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-mono">{label}</span>
                    </button>
                    {onRemoveRecentCheck && (
                      <button
                        type="button"
                        onClick={() => onRemoveRecentCheck(item.id)}
                        aria-label={`移除最近核查 ${label}`}
                        className="pr-2 pl-0.5 py-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer inline-flex items-center"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </form>
    </section>
  );
};
