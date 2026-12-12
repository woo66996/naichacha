import React from 'react';
import { AlertCircle, Camera, X } from 'lucide-react';
import { BarcodeLookupResult } from '../../types/recall';

interface BarcodeLookupModalProps {
  barcodeInput: string;
  setBarcodeInput: (val: string) => void;
  lockedByBarcode: string | null;
  clearLockedBrandSelection: () => void;
  currentBarcodeResult: BarcodeLookupResult | null;
  isRemoteBarcodeLoading: boolean;
  remoteBarcodeCache: Record<string, BarcodeLookupResult>;
  handleApplyBarcodeResult: (result: BarcodeLookupResult) => void;
  setShowBarcodeModal: (show: boolean) => void;
  fileInputBarcodeRef: React.RefObject<HTMLInputElement | null>;
  handleBarcodePhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const SAMPLE_BARCODES = [
  { label: '美素佳儿皇家 3段', code: '8716200278775' },
  { label: '贝拉米有机 3段', code: '9332045000198' },
  { label: '德国爱他美 1段', code: '4008976022320' },
  { label: 'a2美版白金 900g', code: '813267020335' },
  { label: '飞鹤星飞帆 1段', code: '6922711021811' },
  { label: '伊利金领冠珍护', code: '6907992633640' }
];

export const BarcodeLookupModal: React.FC<BarcodeLookupModalProps> = ({
  barcodeInput,
  setBarcodeInput,
  lockedByBarcode,
  clearLockedBrandSelection,
  currentBarcodeResult,
  isRemoteBarcodeLoading,
  remoteBarcodeCache,
  handleApplyBarcodeResult,
  setShowBarcodeModal,
  fileInputBarcodeRef,
  handleBarcodePhotoUpload
}) => {
  return (
    <div
      data-testid="barcode-lookup-modal"
      className="spec-overlay"
      onClick={() => setShowBarcodeModal(false)}
    >
      <div
        className="spec-sheet !max-w-[460px] space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              扫罐身条形码
            </h2>
            <p className="text-[12px] text-[var(--muted)] mt-0.5 leading-relaxed">
              对准罐身竖条码（EAN-13 / UPC-A），自动识别品牌、版本与段位；若相机不可用可直接在下方输入 8–14 位条形码数字。
            </p>
          </div>
          <button
            type="button"
            data-testid="close-barcode-modal-btn"
            onClick={() => setShowBarcodeModal(false)}
            className="p-1 rounded-[var(--r-sm)] text-[var(--muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 原生相机直调扫码 / 图片选取入口 */}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={fileInputBarcodeRef}
          onChange={handleBarcodePhotoUpload}
          className="hidden"
        />
        <button
          type="button"
          data-testid="barcode-camera-scan-btn"
          onClick={() => fileInputBarcodeRef.current?.click()}
          className="spec-btn-secondary w-full flex items-center justify-center gap-2"
        >
          <Camera className="w-4 h-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
          <span>调起相机拍照扫码 / 上传包装条码图片</span>
        </button>

        {/* 输入条形码 */}
        <div className="space-y-1.5">
          <label htmlFor="barcode-modal-input" className="spec-field-label">
            输入奶粉包装背面条形码（8~14位数字）
          </label>
          <div className="relative flex items-center">
            <input
              id="barcode-modal-input"
              data-testid="barcode-modal-input"
              type="text"
              value={barcodeInput}
              onChange={(e) => {
                const nextVal = e.target.value;
                setBarcodeInput(nextVal);
                const nextDigits = nextVal.trim().replace(/\D/g, '');
                if (
                  lockedByBarcode &&
                  nextDigits.length >= 8 &&
                  nextDigits !== lockedByBarcode
                ) {
                  clearLockedBrandSelection();
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (currentBarcodeResult && currentBarcodeResult.found) {
                    handleApplyBarcodeResult(currentBarcodeResult);
                  }
                }
              }}
              placeholder="输入条码（如 8716200278775 或 9332045000198）"
              className="spec-input spec-input-mono !pr-14"
              autoFocus
            />
            {barcodeInput && (
              <button
                type="button"
                onClick={() => {
                  setBarcodeInput('');
                  if (lockedByBarcode) {
                    clearLockedBrandSelection();
                  }
                }}
                className="absolute right-3 text-[12px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                清空
              </button>
            )}
          </div>
        </div>

        {/* 常用奶粉示例快捷点击 */}
        <div className="space-y-1.5">
          <span className="text-[12px] text-[var(--muted)]">
            常见包装条码示例（点击快速填入）：
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_BARCODES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  if (lockedByBarcode && lockedByBarcode !== item.code) {
                    clearLockedBrandSelection();
                  }
                  setBarcodeInput(item.code);
                }}
                className="spec-chip !py-1 !px-2.5 !text-[12px]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 解析结果横幅（严格遵循 UI v1.0 .spec-banner b-verified / b-imported / b-unknown 规范） */}
        {currentBarcodeResult &&
          (currentBarcodeResult.found ? (
            <div
              data-testid="barcode-result-card"
              className={`spec-banner ${
                currentBarcodeResult.brand_id
                  ? currentBarcodeResult.stage
                    ? 'b-verified'
                    : 'b-imported'
                  : 'b-unknown'
              } space-y-2`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[13px]">
                  <span>
                    {currentBarcodeResult.brand_id
                      ? currentBarcodeResult.brand_name || '已识别商品'
                      : isRemoteBarcodeLoading ||
                          (currentBarcodeResult.source === 'PREFIX_RULES' &&
                            !remoteBarcodeCache[currentBarcodeResult.barcode])
                        ? '正在全网多源并发检索该条形码...'
                        : '暂未匹配到具体奶粉品牌（仅识别出产区/渠道）'}
                  </span>
                </div>
                <span
                  className={`spec-tag ${
                    currentBarcodeResult.brand_id
                      ? currentBarcodeResult.stage
                        ? 'spec-tag-green'
                        : 'spec-tag-amber'
                      : 'spec-tag-slate'
                  }`}
                >
                  {currentBarcodeResult.market_label}
                </span>
              </div>
              <div className="space-y-0.5 text-[12px]">
                <div>
                  <strong>匹配产品：</strong>
                  {currentBarcodeResult.product_name}
                </div>
                {currentBarcodeResult.specification && (
                  <div>
                    <strong>包装规格：</strong>
                    {currentBarcodeResult.specification}
                  </div>
                )}
                {isRemoteBarcodeLoading && (
                  <div className="text-[var(--brand)] font-medium pt-1">
                    正在并发检索全球条码库、OpenFoodFacts 与 UPCitemdb...
                  </div>
                )}
                {currentBarcodeResult.notes && (
                  <div className="pt-1 border-t border-black/10 opacity-90">
                    {currentBarcodeResult.notes}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-black/10">
                <span className="text-[11px] opacity-80">
                  外部条码源核验：
                </span>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `${currentBarcodeResult.barcode} baby formula milk`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spec-tag spec-tag-slate hover:opacity-80"
                >
                  Google 识码 ↗
                </a>
                <a
                  href={`https://barcode-list.com/barcode/EN/Search.htm?barcode=${encodeURIComponent(
                    currentBarcodeResult.barcode
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spec-tag spec-tag-slate hover:opacity-80"
                >
                  Barcode-List ↗
                </a>
                <a
                  href={`https://world.openfoodfacts.org/product/${encodeURIComponent(
                    currentBarcodeResult.barcode
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spec-tag spec-tag-slate hover:opacity-80"
                >
                  OpenFoodFacts ↗
                </a>
              </div>
            </div>
          ) : (
            <div
              data-testid="barcode-result-not-found"
              className="spec-banner b-unknown space-y-1"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>条形码未识别或格式有误</span>
              </div>
              <p className="text-[12px] opacity-90">
                {currentBarcodeResult.notes ||
                  '请核对条码数字（通常为8、12、13或14位纯数字）。若条码磨损，建议直接在下方品牌胶囊中选择。'}
              </p>
            </div>
          ))}

        {/* 操作按钮 */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowBarcodeModal(false)}
            className="spec-btn-secondary"
          >
            关闭
          </button>
          <button
            type="button"
            data-testid="apply-barcode-btn"
            disabled={!currentBarcodeResult || !currentBarcodeResult.found}
            onClick={() => {
              if (currentBarcodeResult) {
                handleApplyBarcodeResult(currentBarcodeResult);
              }
            }}
            className="spec-btn-primary !py-2 !px-4 !text-[13px]"
          >
            {currentBarcodeResult?.brand_id
              ? '应用并自动选择品牌与版本'
              : '清空旧锁定并手动选择品牌'}
          </button>
        </div>
      </div>
    </div>
  );
};
