import React from 'react';
import { ArrowLeft, ExternalLink, Package, PhoneCall } from 'lucide-react';
import { FilteredRecallItem, RecallRecord } from '../types/recall';
import {
  AppPage,
  formatBeijingDateTime,
  getHumanReadableOfficialUrl,
  getRecallCleanTitle,
  getStatutoryCategoryBadge,
  getUnifiedChineseBrandName
} from '../utils/recallFormatters';

interface RecallDetailViewProps {
  selectedRecallForDetail: FilteredRecallItem;
  previousPageBeforeDetail: AppPage;
  onNavigateBack: () => void;
  onCheckThisProduct: (rec: RecallRecord) => void;
}

export const RecallDetailView: React.FC<RecallDetailViewProps> = ({
  selectedRecallForDetail,
  previousPageBeforeDetail,
  onNavigateBack,
  onCheckThisProduct
}) => {
  const rec = selectedRecallForDetail.record;
  const pubDate =
    rec.announcement_date ||
    (rec.source_published_at
      ? rec.source_published_at.slice(0, 10)
      : '公告未明确');
  const mfgName = rec.manufacturer_name?.trim() || '公告未明确';
  const prodName =
    rec.product_name_zh ||
    rec.product_name ||
    rec.product_name_original ||
    '公告未明确';
  const batchesText =
    rec.affected_batch_numbers && rec.affected_batch_numbers.length > 0
      ? rec.affected_batch_numbers.join('、')
      : '公告未明确';
  const reasonText = rec.recall_reason?.trim() || '公告未明确';
  const scopeText =
    rec.recall_scope?.trim() ||
    rec.recall_scope_description?.trim() ||
    '公告未明确';
  const consumerAdviceText =
    rec.official_consumer_instructions?.trim() || '公告未明确';
  const collectedAtText = formatBeijingDateTime(
    rec.collected_at || rec.last_checked_at,
    '公告未明确'
  );

  const catBadge = getStatutoryCategoryBadge(rec.statutory_category);

  return (
    <main
      data-testid="page-recall-detail"
      className="spec-page flex-1 space-y-4"
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          data-testid="detail-back-btn"
          onClick={onNavigateBack}
          className="spec-btn-secondary !py-1.5 !px-3 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {previousPageBeforeDetail === 'RESULT'
              ? '返回查询结果'
              : '返回首页'}
          </span>
        </button>
        <span className="spec-kicker !mb-0">官方召回公告详情</span>
      </div>

      <section className="spec-card space-y-4">
        <header className="space-y-2 border-b border-[var(--line)] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="spec-tag spec-tag-green">
              {getUnifiedChineseBrandName(rec.product_brand)}
            </span>
            <span
              data-testid="detail-statutory-category-badge"
              className={catBadge.className}
            >
              {catBadge.label}
            </span>
            {rec.is_demo_record && (
              <span className="spec-tag spec-tag-amber">
                DEMO 演示数据（非真实召回）
              </span>
            )}
            {selectedRecallForDetail.scopeNeedsVerification && (
              <span className="spec-tag spec-tag-amber">产品范围待核实</span>
            )}
          </div>
          <h1
            data-testid="detail-product-title"
            className="text-[19px] font-semibold text-[var(--ink)] leading-snug"
          >
            {getRecallCleanTitle(rec) ||
              rec.recall_title ||
              rec.original_title ||
              prodName}
          </h1>
          <p className="text-[12px] text-[var(--muted)] tabular-nums">
            发布机构：{rec.source_name || '公告未明确'}（公告编号：
            {rec.recall_id}）
          </p>
        </header>

        <dl className="space-y-3 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
              <dt className="text-[12px] text-[var(--muted)] mb-1">产品名称</dt>
              <dd
                data-testid="detail-product-name"
                className="font-semibold text-[var(--ink)]"
              >
                {prodName}
              </dd>
            </div>

            <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
              <dt className="text-[12px] text-[var(--muted)] mb-1">召回企业</dt>
              <dd
                data-testid="detail-manufacturer"
                className="font-semibold text-[var(--ink)]"
              >
                {mfgName}
              </dd>
            </div>

            <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
              <dt className="text-[12px] text-[var(--muted)] mb-1">发布日期</dt>
              <dd
                data-testid="detail-announcement-date"
                className="font-mono font-semibold text-[var(--ink)] tabular-nums"
              >
                {pubDate}
              </dd>
            </div>

            <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
              <dt className="text-[12px] text-[var(--muted)] mb-1">
                最近核验入库
              </dt>
              <dd
                data-testid="detail-collected-at"
                className="font-mono text-[12px] text-[var(--ink)] tabular-nums"
              >
                {collectedAtText}
              </dd>
            </div>
          </div>

          <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--recall-bg)] border border-[var(--recall-line)] space-y-1">
            <dt className="text-[12px] font-semibold text-[var(--recall-fg)]">
              涉及批次
            </dt>
            <dd
              data-testid="detail-affected-batches"
              className="font-mono font-semibold text-[var(--recall-fg)] break-words tabular-nums"
            >
              {batchesText}
            </dd>
          </div>

          <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
            <dt className="text-[12px] font-semibold text-[var(--ink)]">
              召回范围
            </dt>
            <dd
              data-testid="detail-recall-scope"
              className="text-[var(--body-soft)] leading-relaxed"
            >
              {scopeText}
            </dd>
            {rec.mainland_china_sales_scope && (
              <p className="text-[12px] text-[var(--muted)] pt-1">
                中国大陆销售范围说明：{rec.mainland_china_sales_scope}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
            <dt className="text-[12px] font-semibold text-[var(--ink)]">
              召回原因
            </dt>
            <dd
              data-testid="detail-recall-reason"
              className="text-[var(--body-soft)] leading-relaxed"
            >
              {reasonText}
            </dd>
          </div>

          <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--clear-bg)] border border-[var(--clear-line)] space-y-1.5">
            <dt className="text-[12px] font-semibold text-[var(--clear-fg)]">
              消费者处理建议与官方退换货专线
            </dt>
            <dd
              data-testid="detail-consumer-advice"
              className="text-[var(--clear-fg)] leading-relaxed"
            >
              {consumerAdviceText}
            </dd>
            {rec.official_hotline && (
              <p
                data-testid="detail-official-hotline"
                className="text-[12px] font-semibold text-[var(--clear-fg)] pt-1 flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>官方退换货与咨询热线：{rec.official_hotline}</span>
              </p>
            )}
            {rec.lifecycle_note && (
              <p className="text-[12px] text-[var(--clear-fg)] opacity-90 pt-0.5">
                处置与结案状态：{rec.lifecycle_note}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1.5">
            <dt className="text-[12px] font-semibold text-[var(--ink)]">
              官方公告原始链接
            </dt>
            <dd className="space-y-1.5">
              {getHumanReadableOfficialUrl(rec) !== rec.source_url && (
                <div>
                  <a
                    href={getHumanReadableOfficialUrl(rec)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand)] underline break-all hover:opacity-80"
                  >
                    <span>
                      查看监管机构官网网页公告 ({getHumanReadableOfficialUrl(rec)})
                    </span>
                    <ExternalLink
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              )}
              {rec.source_url ? (
                <a
                  href={rec.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="detail-official-url"
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand)] underline break-all hover:opacity-80"
                >
                  <span>{rec.source_url}</span>
                  <ExternalLink
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <span data-testid="detail-official-url">公告未明确</span>
              )}
            </dd>
          </div>
        </dl>

        {/* 底部快捷动作：核查我家同款奶粉批次 */}
        <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="detail-check-this-product-btn"
            onClick={() => onCheckThisProduct(rec)}
            className="spec-btn-primary !py-2.5 !px-4 !text-[13px] inline-flex items-center justify-center gap-1.5"
          >
            <Package className="w-4 h-4" aria-hidden="true" />
            <span>核查我家同款奶粉批次</span>
          </button>

          <button
            type="button"
            onClick={onNavigateBack}
            className="spec-btn-secondary"
          >
            <span>返回列表</span>
          </button>
        </div>
      </section>
    </main>
  );
};
