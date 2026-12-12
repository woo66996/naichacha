import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { CatalogBrandNode } from '../../types/recall';

interface AllBrandsDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  allCatalogBrands: CatalogBrandNode[];
  selectedBrandId: string;
  isManualBrandMode: boolean;
  onSelectBrand: (brandId: string) => void;
}

type BrandCategoryTab = 'ALL' | 'INFANT' | 'ADULT_FAMILY';

export const AllBrandsDrawerModal: React.FC<AllBrandsDrawerModalProps> = ({
  isOpen,
  onClose,
  allCatalogBrands,
  selectedBrandId,
  isManualBrandMode,
  onSelectBrand
}) => {
  const [drawerKeyword, setDrawerKeyword] = useState('');
  const [categoryTab, setCategoryTab] = useState<BrandCategoryTab>('ALL');

  const filteredBrands = useMemo(() => {
    const kw = drawerKeyword.trim().toLowerCase();
    return allCatalogBrands.filter((brand) => {
      // Category filter
      if (categoryTab === 'INFANT') {
        const hasInfant =
          !brand.target_groups ||
          brand.target_groups.length === 0 ||
          brand.target_groups.some(
            (g) => g === 'INFANT_TODDLER' || g === 'CHILD_GROWTH'
          );
        if (!hasInfant) return false;
      } else if (categoryTab === 'ADULT_FAMILY') {
        const hasAdult =
          brand.target_groups &&
          brand.target_groups.some(
            (g) =>
              g === 'ADULT_FAMILY' ||
              g === 'SENIOR_HEALTH' ||
              g === 'MATERNAL'
          );
        if (!hasAdult) return false;
      }

      if (!kw) return true;
      if (brand.brand_name.toLowerCase().includes(kw)) return true;
      if (brand.aliases.some((a) => a.toLowerCase().includes(kw))) return true;
      return false;
    });
  }, [allCatalogBrands, drawerKeyword, categoryTab]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="all-brands-drawer-modal"
      role="dialog"
      aria-modal="true"
      aria-label="全部奶粉品牌选择"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-end sm:hidden transition-opacity"
    >
      {/* 仅手机端右侧滑入抽屉 (Slide-over Drawer)，桌面端保持卡片内原地展开不弹窗 */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[88vw] max-w-[390px] h-full bg-[var(--card)] rounded-l-[18px] border-l border-[var(--line)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* 1. 顶部固定标题栏 */}
        <div className="px-4 py-3.5 border-b border-[var(--line)] flex items-center justify-between gap-2 bg-[var(--card)] shrink-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] sm:text-[16px] font-semibold text-[var(--ink)] m-0">
              选择奶粉品牌
            </h3>
            <span className="spec-tag spec-tag-stone tabular-nums">
              共 {allCatalogBrands.length} 个
            </span>
          </div>
          <button
            type="button"
            data-testid="close-all-brands-drawer-btn"
            onClick={onClose}
            aria-label="关闭全部品牌面板"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 2. 品牌检索框 + 品类快速切换标签 */}
        <div className="px-4 pt-3 pb-2.5 border-b border-[var(--line)] bg-[var(--surface-sunken)] space-y-2.5 shrink-0">
          <div className="relative flex items-center">
            <Search
              className="w-4 h-4 text-[var(--placeholder)] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="drawer-brand-search-input"
              value={drawerKeyword}
              onChange={(e) => setDrawerKeyword(e.target.value)}
              placeholder="搜品牌名称、拼音或英文（如 a2、aptamil）"
              className="spec-input !h-9.5 !pl-9 !pr-8 !bg-[var(--card)] !text-[13px]"
            />
            {drawerKeyword && (
              <button
                type="button"
                onClick={() => setDrawerKeyword('')}
                aria-label="清空品牌检索词"
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] absolute right-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            data-testid="drawer-category-tabs"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'ALL', label: '全部品牌' },
                { id: 'INFANT', label: '婴幼儿配方' },
                { id: 'ADULT_FAMILY', label: '成人 / 孕产妇 / 全家' }
              ] as const
            ).map((tab) => {
              const active = categoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`drawer-tab-${tab.id}`}
                  onClick={() => setCategoryTab(tab.id)}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--brand)] text-white'
                      : 'bg-[var(--card)] text-[var(--body-soft)] border border-[var(--line)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. 中部可滚动品牌网格 */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredBrands.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-[13px] text-[var(--muted)]">
                未找到与「{drawerKeyword}」匹配的品牌
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectBrand('__MANUAL__');
                  onClose();
                }}
                className="spec-btn-secondary !h-8.5 !px-3 !text-[12.5px]"
              >
                直接手动输入「{drawerKeyword}」
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredBrands.map((b) => {
                const isSelected =
                  selectedBrandId === b.brand_id && !isManualBrandMode;
                const shortLabel = b.aliases[0] || b.brand_name;
                const isAdultOnly =
                  b.target_groups &&
                  b.target_groups.length > 0 &&
                  b.target_groups.every(
                    (g) =>
                      g === 'ADULT_FAMILY' ||
                      g === 'SENIOR_HEALTH' ||
                      g === 'MATERNAL'
                  );

                return (
                  <button
                    key={b.brand_id}
                    type="button"
                    data-testid={`hot-brand-${b.brand_id}`}
                    onClick={() => {
                      onSelectBrand(isSelected ? '' : b.brand_id);
                      onClose();
                    }}
                    className={`flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-[10px] border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--brand)] border-[var(--brand)] text-white font-medium shadow-xs'
                        : 'bg-[var(--surface-sunken)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] leading-snug truncate">
                        {shortLabel}
                      </div>
                      {isAdultOnly && (
                        <div
                          className={`text-[10.5px] leading-tight mt-0.5 truncate ${
                            isSelected ? 'text-white/80' : 'text-[var(--muted)]'
                          }`}
                        >
                          成人/全家乳粉
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <Check
                        className="w-3.5 h-3.5 shrink-0 text-white"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. 底部常驻弱化手动输入入口 */}
        <div
          data-testid="manual-brand-subtle-row"
          className="px-4 py-3 border-t border-[var(--line)] bg-[var(--surface-sunken)] flex items-center justify-between gap-2 text-[12px] text-[var(--muted)] shrink-0"
        >
          <span>品牌没显示？支持目录外任意品牌核查</span>
          <button
            type="button"
            data-testid="manual-brand-mode-btn"
            onClick={() => {
              onSelectBrand('__MANUAL__');
              onClose();
            }}
            className="spec-btn-link !text-[12.5px] font-medium shrink-0"
          >
            手动输入 &gt;
          </button>
        </div>
      </div>
    </div>
  );
};
