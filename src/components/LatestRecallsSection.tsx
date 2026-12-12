import React, { useMemo, useState } from 'react';
import { ChevronDown, Filter, X } from 'lucide-react';
import { FilteredRecallItem } from '../types/recall';
import {
  AppPage,
  DEFAULT_LATEST_RECALLS_LIMIT,
  getHumanReadableOfficialUrl,
  getRecallCleanTitle,
  getRecallMmDd,
  getRecallProminentBatchInfo,
  getRecallReadableNarrative,
  getUnifiedChineseBrandName
} from '../utils/recallFormatters';

interface LatestRecallsSectionProps {
  hasActiveCatalogFilter: boolean;
  onlyShowSelectedBrandRecalls: boolean;
  setOnlyShowSelectedBrandRecalls: (val: boolean) => void;
  currentSelectedBrandShortLabel: string;
  brandFilteredRecallItems: FilteredRecallItem[];
  filteredLatestRecallItems: FilteredRecallItem[];
  distinctBrandsCount: number;
  latestDataCutoffDate: string;
  currentRecallFilterSummary: string;
  isDataLoading: boolean;
  displayedLatestRecallItems: FilteredRecallItem[];
  groupedRecallsByYear: Array<{ year: string; items: FilteredRecallItem[] }>;
  showAllLatestRecalls: boolean;
  setShowAllLatestRecalls: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenRecallDetail: (item: FilteredRecallItem, fromPage?: AppPage) => void;
}

export const LatestRecallsSection: React.FC<LatestRecallsSectionProps> = ({
  hasActiveCatalogFilter,
  onlyShowSelectedBrandRecalls,
  setOnlyShowSelectedBrandRecalls,
  currentSelectedBrandShortLabel,
  brandFilteredRecallItems,
  filteredLatestRecallItems,
  distinctBrandsCount,
  latestDataCutoffDate,
  currentRecallFilterSummary,
  isDataLoading,
  displayedLatestRecallItems,
  groupedRecallsByYear,
  showAllLatestRecalls,
  setShowAllLatestRecalls,
  handleOpenRecallDetail
}) => {
  const [quickBrandFilter, setQuickBrandFilter] = useState<string>('');

  // 从当前召回集合聚合出涉事品牌及对应条数，支持在公告区原地一键过滤
  const quickBrandOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of filteredLatestRecallItems) {
      const bName = getUnifiedChineseBrandName(item.record.product_brand);
      if (bName) {
        counts.set(bName, (counts.get(bName) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([brandName, count]) => ({ brandName, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredLatestRecallItems]);

  // 根据本地快捷品牌胶囊过滤展示项与年份分组
  const effectiveGroupedRecalls = useMemo(() => {
    if (!quickBrandFilter) {
      return groupedRecallsByYear;
    }
    const matchingItems = filteredLatestRecallItems.filter(
      (item) =>
        getUnifiedChineseBrandName(item.record.product_brand) ===
        quickBrandFilter
    );
    const byYear = new Map<string, FilteredRecallItem[]>();
    for (const item of matchingItems) {
      const rawDate =
        item.record.announcement_date || item.record.source_published_at || '';
      const year = rawDate.slice(0, 4) || '其他';
      const arr = byYear.get(year) || [];
      arr.push(item);
      byYear.set(year, arr);
    }
    return Array.from(byYear.entries())
      .map(([year, items]) => ({ year, items }))
      .sort((a, b) => b.year.localeCompare(a.year));
  }, [quickBrandFilter, filteredLatestRecallItems, groupedRecallsByYear]);

  const effectiveDisplayedCount = useMemo(() => {
    if (!quickBrandFilter) return displayedLatestRecallItems.length;
    return effectiveGroupedRecalls.reduce((acc, g) => acc + g.items.length, 0);
  }, [quickBrandFilter, displayedLatestRecallItems.length, effectiveGroupedRecalls]);

  return (
    <section
      id="latest-recalls-section"
      data-testid="latest-recalls-section"
      className="spec-card space-y-4"
    >
      {/* 头部：左「已收录的召回公告」+ 极简筛选按钮（未筛选时仅显示“只看『品牌』”，筛选后按钮变为“清除筛选”），右统计信息 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[16px] font-semibold text-[var(--ink)]">
            已收录的召回公告
          </h2>
          {hasActiveCatalogFilter &&
            (!onlyShowSelectedBrandRecalls ? (
              <button
                type="button"
                data-testid="toggle-brand-recall-filter-btn"
                onClick={() => setOnlyShowSelectedBrandRecalls(true)}
                className="spec-chip !min-h-[28px] !py-0.5 !px-2.5 !text-[12px]"
              >
                <Filter className="w-3 h-3" aria-hidden="true" />
                <span>
                  只看「{currentSelectedBrandShortLabel}」(
                  {brandFilteredRecallItems.length})
                </span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="clear-recall-filter-btn"
                onClick={() => setOnlyShowSelectedBrandRecalls(false)}
                className="spec-chip !min-h-[28px] !py-0.5 !px-2.5 !text-[12px]"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>清除筛选</span>
              </button>
            ))}
        </div>
        <div
          data-testid="latest-recalls-count"
          className="text-[12px] text-[var(--muted)] tabular-nums"
        >
          共 {filteredLatestRecallItems.length} 条 · 涉及 {distinctBrandsCount}{' '}
          个品牌 · 数据截止 {latestDataCutoffDate}
        </div>
      </div>

      {/* 快捷品牌筛选胶囊条（横向轻滑，一键只看特定品牌历史召回） */}
      {!isDataLoading && quickBrandOptions.length > 1 && (
        <div
          data-testid="recall-quick-brand-filters"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar"
        >
          <button
            type="button"
            data-testid="recall-quick-brand-all"
            onClick={() => setQuickBrandFilter('')}
            className={`px-2.5 py-1 rounded-full text-[12px] whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
              !quickBrandFilter
                ? 'bg-[var(--brand)] text-white font-medium'
                : 'bg-[var(--surface-sunken)] text-[var(--body-soft)] border border-[var(--line)] hover:border-[var(--line-strong)]'
            }`}
          >
            全部 ({filteredLatestRecallItems.length})
          </button>
          {quickBrandOptions.map((opt) => {
            const active = quickBrandFilter === opt.brandName;
            return (
              <button
                key={opt.brandName}
                type="button"
                data-testid={`recall-quick-brand-${opt.brandName}`}
                onClick={() =>
                  setQuickBrandFilter(active ? '' : opt.brandName)
                }
                className={`px-2.5 py-1 rounded-full text-[12px] whitespace-nowrap transition-colors cursor-pointer shrink-0 tabular-nums ${
                  active
                    ? 'bg-[var(--brand)] text-white font-medium'
                    : 'bg-[var(--surface-sunken)] text-[var(--body-soft)] border border-[var(--line)] hover:border-[var(--line-strong)]'
                }`}
              >
                {opt.brandName} ({opt.count})
              </button>
            );
          })}
        </div>
      )}

      {/* 点击筛选品牌后，在下方简洁展示当前筛选条件 */}
      {onlyShowSelectedBrandRecalls && hasActiveCatalogFilter && (
        <div
          data-testid="active-recall-filter-summary"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--surface-sunken)] border border-[var(--line)] text-[12px] text-[var(--body-soft)]"
        >
          <span>
            当前筛选：
            <strong className="font-medium text-[var(--ink)]">
              {currentRecallFilterSummary}
            </strong>
          </span>
          <span className="text-[var(--muted)] tabular-nums">
            共 {brandFilteredRecallItems.length} 条
          </span>
        </div>
      )}

      {/* 骨架屏加载状态 */}
      {isDataLoading ? (
        <div
          data-testid="recall-cards-skeleton"
          aria-busy="true"
          aria-label="正在加载最新召回记录"
          className="space-y-4 animate-pulse pt-2"
        >
          <div className="h-5 w-28 bg-[var(--surface-sunken)] rounded" />
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              data-testid="recall-card-skeleton"
              className="flex gap-4 py-3 border-t border-[var(--line)]"
            >
              <div className="h-4 w-12 bg-[var(--surface-sunken)] rounded" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 bg-[var(--surface-sunken)] rounded" />
                <div className="h-3.5 w-1/3 bg-[var(--surface-sunken)] rounded" />
                <div className="h-10 w-full bg-[var(--surface-sunken)] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : effectiveDisplayedCount === 0 ? (
        <div
          data-testid="latest-recalls-empty"
          className="py-8 px-4 text-center rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1.5"
        >
          <p className="text-[14px] font-semibold text-[var(--ink)]">
            当前所选品牌/版本下暂未收录官方召回公告
          </p>
          <p className="text-[12px] text-[var(--muted)]">
            未在列表中发现记录不代表产品绝对安全，您可以输入罐底批号进行核验，或点击「清除筛选」查看全部公告。
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {effectiveGroupedRecalls.map((group) => (
            <div key={group.year} className="space-y-1">
              {/* 年份组行：2026 年  12 条 + 1px 横向贯穿分割线 */}
              <div className="flex items-center gap-2 pt-1 pb-2">
                <span className="text-[14px] font-semibold text-[var(--ink)] tabular-nums">
                  {group.year} 年
                </span>
                <span className="text-[12px] text-[var(--muted)] tabular-nums">
                  {group.items.length} 条
                </span>
                <div className="flex-1 h-px bg-[var(--line)] ml-1.5" />
              </div>

              {/* 公告列表（3 列 Grid：MM-DD | 主体 | ↗） */}
              <div className="divide-y divide-[var(--line)]">
                {group.items.map((item) => {
                  const rec = item.record;
                  const rawDate =
                    rec.announcement_date || rec.source_published_at;
                  const mmdd = getRecallMmDd(rawDate);
                  const displayTitle = getRecallCleanTitle(rec);
                  const batchInfo = getRecallProminentBatchInfo(rec);
                  const narrativeText = getRecallReadableNarrative(rec);
                  const isClosedCase = Boolean(
                    rec.lifecycle_note && rec.lifecycle_note.includes('结案')
                  );

                  return (
                    <article
                      key={rec.recall_id}
                      data-testid="latest-recall-card"
                      data-recall-id={rec.recall_id}
                      onClick={() => handleOpenRecallDetail(item, 'HOME')}
                      className="spec-feed-item group cursor-pointer"
                    >
                      {/* 第 1 列：日期 MM-DD */}
                      <div className="spec-feed-date">{mmdd}</div>

                      {/* 第 2 列：一目了然标题 + 涉事批号浅底无描边胶囊 + 简明原因 */}
                      <div className="min-w-0">
                        <h3 className="spec-feed-title group-hover:text-[var(--brand)] transition-colors">
                          {displayTitle}
                        </h3>
                        <div
                          data-testid="card-batch-info"
                          className="spec-feed-sub !mt-1.5 !mb-0.5 !gap-x-1.5 !gap-y-1"
                        >
                          <span className="text-[12px] text-[var(--muted)] shrink-0">
                            {batchInfo.label}
                          </span>
                          <code className="inline-block px-2 py-0.5 rounded-[6px] bg-[#fde4d2] text-[#782d0c] font-mono font-semibold text-[12.5px] leading-[1.35] tracking-[0.02em] tabular-nums break-all">
                            {batchInfo.value}
                          </code>
                          {batchInfo.note && (
                            <span className="text-[12px] text-[var(--muted)]">
                              · {batchInfo.note}
                            </span>
                          )}
                          {isClosedCase && (
                            <span className="text-[12px] text-[var(--muted)]">
                              · 已结案
                            </span>
                          )}
                        </div>
                        <p className="spec-feed-narrative">{narrativeText}</p>
                      </div>

                      {/* 第 3 列：外链箭头 ↗（加大点击热区） */}
                      <a
                        href={getHumanReadableOfficialUrl(rec)}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="card-official-link"
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                        className="spec-feed-go w-6 h-6 inline-flex items-center justify-center rounded hover:bg-[var(--surface-sunken)] hover:text-[var(--brand)] transition-colors"
                        title="查看官方公告网页"
                        aria-label="查看官方公告网页"
                      >
                        ↗
                      </a>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 查看更多 / 收起按钮 */}
      {!quickBrandFilter &&
        filteredLatestRecallItems.length > DEFAULT_LATEST_RECALLS_LIMIT && (
          <div className="pt-2 text-center">
            <button
              type="button"
              data-testid="load-more-recalls-btn"
              onClick={() => setShowAllLatestRecalls((prev) => !prev)}
              className="spec-btn-secondary inline-flex items-center justify-center gap-1.5"
            >
              <span>
                {showAllLatestRecalls
                  ? '收起部分召回记录'
                  : `查看更多（共 ${filteredLatestRecallItems.length} 条召回记录）`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  showAllLatestRecalls ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        )}
    </section>
  );
};
