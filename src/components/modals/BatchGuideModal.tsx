import React from 'react';
import { Camera, X } from 'lucide-react';
import { BatchGuideInfo } from '../../types/recall';

interface BatchGuideModalProps {
  activeBatchGuide: BatchGuideInfo;
  guideBrandId: string;
  selectedBrandId: string;
  setGuideBrandId: (id: string) => void;
  setShowBatchGuideModal: (show: boolean) => void;
  fileInputHomeRef: React.RefObject<HTMLInputElement | null>;
  onOpenCanBottomCamera?: () => void;
}

const GUIDE_BRAND_OPTIONS = [
  { id: 'brand_friso', name: '美素佳儿' },
  { id: 'brand_aptamil', name: '爱他美' },
  { id: 'brand_nestle', name: '雀巢/惠氏' },
  { id: 'brand_feihe', name: '飞鹤' },
  { id: 'brand_yili', name: '伊利' },
  { id: 'brand_mengniu', name: '蒙牛' },
  { id: 'brand_meadjohnson', name: '美赞臣' },
  { id: 'brand_hipp', name: '喜宝' },
  { id: 'brand_a2', name: 'a2' },
  { id: 'default', name: '通用指南' }
];

export const BatchGuideModal: React.FC<BatchGuideModalProps> = ({
  activeBatchGuide,
  guideBrandId,
  selectedBrandId,
  setGuideBrandId,
  setShowBatchGuideModal,
  fileInputHomeRef,
  onOpenCanBottomCamera
}) => {
  return (
    <div
      data-testid="batch-guide-modal"
      className="spec-overlay"
      onClick={() => setShowBatchGuideModal(false)}
    >
      <div
        className="spec-sheet !max-w-[500px] space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              罐底喷码与批次位置图解
            </h2>
            <p className="text-[12px] text-[var(--muted)] mt-0.5">
              当前指引品牌：{activeBatchGuide.brand_name}
            </p>
          </div>
          <button
            type="button"
            data-testid="close-batch-guide-modal-btn"
            onClick={() => setShowBatchGuideModal(false)}
            className="p-1 rounded-[var(--r-sm)] text-[var(--muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 品牌快速切换 */}
        <div className="space-y-1.5">
          <span className="text-[12px] text-[var(--muted)]">
            切换查看各品牌罐底喷码格式：
          </span>
          <div className="flex flex-wrap gap-1.5">
            {GUIDE_BRAND_OPTIONS.map((b) => {
              const isGuideActive =
                (guideBrandId || selectedBrandId || 'default') === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setGuideBrandId(b.id)}
                  className={`spec-chip !py-1 !px-2.5 !text-[12px] ${
                    isGuideActive ? 'is-active' : ''
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 罐底喷码示意图 */}
        <div className="p-4 rounded-[var(--r-md)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-2.5 font-mono">
          <div className="flex items-center justify-between text-[12px] text-[var(--muted)] border-b border-[var(--line)] pb-2 font-sans">
            <span>奶粉罐底喷码示意图</span>
            <span className="truncate max-w-[60%]">
              {activeBatchGuide.location_summary}
            </span>
          </div>
          <div className="space-y-2 text-center py-1">
            {activeBatchGuide.diagram_lines.map((line) => (
              <div
                key={line.line_number}
                className={`p-2 rounded-[var(--r-control)] border ${
                  line.line_number === 3
                    ? 'bg-[var(--clear-bg)] border-[var(--clear-line)] text-[var(--clear-fg)]'
                    : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                <div className="text-[14px] font-semibold tracking-wider tabular-nums">
                  {line.example}
                </div>
                <div className="text-[11px] text-[var(--muted)] font-sans mt-0.5">
                  第 {line.line_number} 行：{line.label} — {line.explanation}
                </div>
              </div>
            ))}
          </div>
          <div className="text-[12px] text-[var(--body-soft)] font-sans pt-1">
            日期格式说明：{activeBatchGuide.date_format_desc}（
            {activeBatchGuide.date_format_example}）
          </div>
        </div>

        {/* 形近字避坑警示 */}
        <div className="spec-banner b-imported space-y-1">
          <div className="font-semibold text-[12px]">形近字避坑提醒</div>
          <p className="text-[12px]">{activeBatchGuide.lookalike_warning}</p>
        </div>

        {/* 官方一物一码追溯提示 */}
        <div className="spec-banner b-unknown space-y-1">
          <div className="font-semibold text-[12px]">官方溯源验证指引</div>
          <p className="text-[12px]">{activeBatchGuide.trace_hint}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setShowBatchGuideModal(false);
              if (onOpenCanBottomCamera) {
                onOpenCanBottomCamera();
              } else {
                fileInputHomeRef.current?.click();
              }
            }}
            className="spec-btn-secondary inline-flex items-center gap-1.5"
          >
            <Camera
              className="w-4 h-4 shrink-0 text-[var(--brand)]"
              aria-hidden="true"
            />
            <span>拍罐底自动识别批号/保质期</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBatchGuideModal(false)}
            className="spec-btn-primary !py-2 !px-4 !text-[13px]"
          >
            我已看懂，返回查询
          </button>
        </div>
      </div>
    </div>
  );
};
