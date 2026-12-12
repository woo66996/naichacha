import React from 'react';
import { ArrowLeft, Camera, Loader2 } from 'lucide-react';
import { CatalogBrandNode } from '../types/recall';
import { findCatalogBrandByExactOrAlias } from '../data/productCatalog';
import { isDebugQueryEnabled } from '../utils/recallFormatters';

interface ConfirmProductViewProps {
  hasVerificationResult: boolean;
  onNavigateBack: () => void;
  fileInputConfirmRef: React.RefObject<HTMLInputElement | null>;
  isOcrLoading: boolean;
  isVerifying: boolean;
  isDataLoading: boolean;
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  confirmReason: string | null;
  ocrWarnings: string[];
  onSampleOcr: (
    samplePreset:
      | 'CLEAR_NARA_RECALL'
      | 'CN_APTAMIL_OVERSEAS_LABEL'
      | 'BLURRY_GERBER_LOT'
      | 'CN_FEIHE_NORMAL_LABEL',
    label: string
  ) => void;
  onConfirmSubmit: (e: React.FormEvent) => void;
  allCatalogBrands: CatalogBrandNode[];
  brand: string;
  setBrand: (val: string) => void;
  productName: string;
  setProductName: (val: string) => void;
  batchNumber: string;
  setBatchNumber: (val: string) => void;
  ageStage: string;
  setAgeStage: (val: string) => void;
  productionDate: string;
  setProductionDate: (val: string) => void;
  bestBeforeDate: string;
  setBestBeforeDate: (val: string) => void;
  manufacturer: string;
  setManufacturer: (val: string) => void;
}

export const ConfirmProductView: React.FC<ConfirmProductViewProps> = ({
  hasVerificationResult,
  onNavigateBack,
  fileInputConfirmRef,
  isOcrLoading,
  isVerifying,
  isDataLoading,
  onPhotoUpload,
  confirmReason,
  ocrWarnings,
  onSampleOcr,
  onConfirmSubmit,
  allCatalogBrands,
  brand,
  setBrand,
  productName,
  setProductName,
  batchNumber,
  setBatchNumber,
  ageStage,
  setAgeStage,
  productionDate,
  setProductionDate,
  bestBeforeDate,
  setBestBeforeDate,
  manufacturer,
  setManufacturer
}) => {
  const isDebugMode = isDebugQueryEnabled();

  return (
    <main
      data-testid="page-confirm"
      className="spec-page flex-1 space-y-4"
    >
      {/* 顶部返回导航 */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onNavigateBack}
          className="spec-btn-secondary !py-1.5 !px-3 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{hasVerificationResult ? '返回查询结果' : '返回首页'}</span>
        </button>

        <div>
          <input
            ref={fileInputConfirmRef}
            id="confirm-photo-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={isOcrLoading || isVerifying}
            onChange={onPhotoUpload}
            className="hidden"
          />
          <label
            htmlFor="confirm-photo-upload"
            aria-busy={isOcrLoading}
            className={`spec-btn-secondary !py-1.5 !px-3 inline-flex items-center gap-1.5 ${
              isOcrLoading || isVerifying
                ? 'opacity-70 cursor-wait'
                : 'cursor-pointer'
            }`}
          >
            {isOcrLoading ? (
              <Loader2
                data-testid="confirm-ocr-spinner"
                className="w-3.5 h-3.5 animate-spin shrink-0 text-[var(--brand)]"
                aria-hidden="true"
              />
            ) : (
              <Camera
                className="w-3.5 h-3.5 text-[var(--brand)]"
                aria-hidden="true"
              />
            )}
            <span>{isOcrLoading ? '正在识别...' : '重新上传照片'}</span>
          </label>
        </div>
      </div>

      <section className="spec-card space-y-4">
        <header className="space-y-1.5">
          <h1 className="text-[19px] font-semibold text-[var(--ink)]">
            确认产品与批次信息
          </h1>
          <p className="text-[13px] text-[var(--body-soft)] leading-relaxed">
            {confirmReason ||
              '请核对以下识别或输入的产品信息，如有不准可直接修改，无需逐项填满所有选填项。'}
          </p>
        </header>

        {ocrWarnings.length > 0 && (
          <div className="spec-banner b-imported space-y-1">
            {ocrWarnings.map((w, idx) => (
              <p key={idx}>{w}</p>
            ))}
          </div>
        )}

        {/* 内部示例包装快速填入（仅 ?debug=1 调试模式可见，不对普通公众展示） */}
        {isDebugMode && (
          <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-2">
            <div className="text-[12px] font-medium text-[var(--muted)]">
              快速载入包装识别样本：
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="sample-ocr-hit"
                onClick={() =>
                  onSampleOcr(
                    'CLEAR_NARA_RECALL',
                    '包装样本：Nara Organics 1段（含 FDA 召回批次）'
                  )
                }
                className="spec-chip !py-1 !px-2.5 !text-[12px]"
              >
                Nara Organics 1段（FDA 召回命中样本）
              </button>
              <button
                type="button"
                data-testid="sample-ocr-possible"
                onClick={() =>
                  onSampleOcr(
                    'CN_APTAMIL_OVERSEAS_LABEL',
                    '包装样本：爱他美 1段（需核对版本/批次）'
                  )
                }
                className="spec-chip !py-1 !px-2.5 !text-[12px]"
              >
                爱他美 1段（相关召回样本）
              </button>
              <button
                type="button"
                data-testid="sample-ocr-safe"
                onClick={() =>
                  onSampleOcr(
                    'CN_FEIHE_NORMAL_LABEL',
                    '包装样本：飞鹤星飞帆 1段（正常批次）'
                  )
                }
                className="spec-chip !py-1 !px-2.5 !text-[12px]"
              >
                飞鹤星飞帆 1段（未召回样本）
              </button>
              <button
                type="button"
                data-testid="sample-ocr-blurry"
                onClick={() =>
                  onSampleOcr(
                    'BLURRY_GERBER_LOT',
                    '包装样本：嘉宝 Gerber 罐底喷码反光缺失'
                  )
                }
                className="spec-chip !py-1 !px-2.5 !text-[12px]"
              >
                嘉宝 Gerber（罐底批号模糊样本）
              </button>
            </div>
          </div>
        )}

        {/* 7 个识别字段确认表单 */}
        <form onSubmit={onConfirmSubmit} className="space-y-4" noValidate>
          {isOcrLoading || isDataLoading ? (
            <div
              data-testid="confirm-fields-skeleton"
              aria-busy="true"
              aria-label="正在加载识别结果"
              className="space-y-4 animate-pulse"
            >
              <div className="space-y-1.5">
                <div className="h-3.5 w-36 rounded bg-[var(--surface-sunken)]" />
                <div className="h-10 w-full rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="h-3.5 w-24 rounded bg-[var(--surface-sunken)]" />
                    <div className="h-10 w-full rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]" />
                  </div>
                ))}
                <div className="sm:col-span-2 space-y-1.5">
                  <div className="h-3.5 w-28 rounded bg-[var(--surface-sunken)]" />
                  <div className="h-10 w-full rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]" />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="confirm-brand-select"
                  className="spec-field-label"
                >
                  从标准目录快速匹配品牌（选填）
                </label>
                <select
                  id="confirm-brand-select"
                  data-testid="confirm-brand-select"
                  value={
                    findCatalogBrandByExactOrAlias(brand, allCatalogBrands)
                      ?.brand_id || ''
                  }
                  onChange={(e) => {
                    const chosen = allCatalogBrands.find(
                      (b) => b.brand_id === e.target.value
                    );
                    if (chosen) {
                      setBrand(chosen.aliases[0] || chosen.brand_name);
                      if (!manufacturer && chosen.manufacturer_name) {
                        setManufacturer(chosen.manufacturer_name);
                      }
                    }
                  }}
                  className="spec-input"
                >
                  <option value="">
                    保持下方识别/输入的品牌名称（或点击此处从目录中选择）...
                  </option>
                  {allCatalogBrands.map((b) => (
                    <option key={b.brand_id} value={b.brand_id}>
                      {b.brand_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="confirm-brand" className="spec-field-label">
                    品牌
                  </label>
                  <input
                    id="confirm-brand"
                    data-testid="confirm-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="如：爱他美、飞鹤、美赞臣"
                    className="spec-input"
                  />
                </div>

                <div>
                  <label htmlFor="confirm-product" className="spec-field-label">
                    产品名称
                  </label>
                  <input
                    id="confirm-product"
                    data-testid="confirm-product"
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="如：星飞帆卓睿婴儿配方奶粉"
                    className="spec-input"
                  />
                </div>

                <div>
                  <label htmlFor="confirm-batch" className="spec-field-label">
                    批次号（罐底批号）
                  </label>
                  <input
                    id="confirm-batch"
                    data-testid="confirm-batch"
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    placeholder="如：251261P2（选填，建议核对）"
                    className="spec-input spec-input-mono"
                  />
                </div>

                <div>
                  <label htmlFor="confirm-stage" className="spec-field-label">
                    段位 / 适用人群
                  </label>
                  <input
                    id="confirm-stage"
                    data-testid="confirm-stage"
                    type="text"
                    value={ageStage}
                    onChange={(e) => setAgeStage(e.target.value)}
                    placeholder="如：1段（0—6月龄）/ 成人全脂 / 孕产妇配方"
                    className="spec-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-prod-date"
                    className="spec-field-label"
                  >
                    生产日期
                  </label>
                  <input
                    id="confirm-prod-date"
                    data-testid="confirm-prod-date"
                    type="text"
                    value={productionDate}
                    onChange={(e) => setProductionDate(e.target.value)}
                    placeholder="如：2026-03-15（选填）"
                    className="spec-input spec-input-mono"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-best-before"
                    className="spec-field-label"
                  >
                    保质期
                  </label>
                  <input
                    id="confirm-best-before"
                    data-testid="confirm-best-before"
                    type="text"
                    value={bestBeforeDate}
                    onChange={(e) => setBestBeforeDate(e.target.value)}
                    placeholder="如：2028-03-14（选填）"
                    className="spec-input spec-input-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="confirm-manufacturer"
                    className="spec-field-label"
                  >
                    生产企业
                  </label>
                  <input
                    id="confirm-manufacturer"
                    data-testid="confirm-manufacturer"
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    placeholder="如：黑龙江飞鹤乳业有限公司（选填）"
                    className="spec-input"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isVerifying || isOcrLoading}
              aria-busy={isVerifying || isOcrLoading}
              data-testid="confirm-submit-btn"
              className="spec-btn-primary w-full inline-flex items-center justify-center gap-2"
            >
              {(isVerifying || isOcrLoading) && (
                <Loader2
                  data-testid="confirm-submit-spinner"
                  className="w-4 h-4 animate-spin shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>
                {isVerifying
                  ? '正在核查召回记录...'
                  : isOcrLoading
                    ? '正在识别包装信息...'
                    : '确认并查询'}
              </span>
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};
