import React from 'react';
import {
  AlertCircle,
  ChevronDown,
  ExternalLink,
  Info,
  QrCode,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';

interface ComplianceDisclaimerSectionProps {
  isComplianceExpanded: boolean;
  setIsComplianceExpanded: React.Dispatch<React.SetStateAction<boolean>>;
}

export const ComplianceDisclaimerSection: React.FC<
  ComplianceDisclaimerSectionProps
> = ({ isComplianceExpanded, setIsComplianceExpanded }) => {
  return (
    <section
      data-testid="compliance-disclaimer-section"
      className="spec-card !p-5 space-y-3.5 text-[13px] text-[var(--body-soft)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div className="flex items-center gap-2 font-semibold text-[var(--ink)] text-[14px]">
          <ShieldCheck
            className="w-4 h-4 text-[var(--brand)] shrink-0"
            aria-hidden="true"
          />
          <span>法定合规声明 · 食品安全免责与医疗健康指引专区</span>
        </div>
        <button
          type="button"
          data-testid="toggle-compliance-details-btn"
          onClick={() => setIsComplianceExpanded((prev) => !prev)}
          className="spec-btn-link inline-flex items-center gap-1"
        >
          <span>
            {isComplianceExpanded ? '收起法定义务条款' : '展开合规声明详情'}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${
              isComplianceExpanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* 核心三项法定警示 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
          <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
            <AlertCircle
              className="w-3.5 h-3.5 text-[var(--review-fg)] shrink-0"
              aria-hidden="true"
            />
            <span>未命中不代表确认绝对安全</span>
          </div>
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">
            全球监管数据发布与同步存在客观时间差；本系统基于官方公开召回与抽检库比对，无法防范无证黑作坊灌装劣质原料假冒正品的违法行为，请务必通过官方授权正规渠道购买。
          </p>
        </div>

        <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
          <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
            <ShieldAlert
              className="w-3.5 h-3.5 text-[var(--recall-fg)] shrink-0"
              aria-hidden="true"
            />
            <span>非医疗建议与急症就医指引</span>
          </div>
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">
            本查询工具仅供食品安全核查参考，不可作为医疗护理决策依据。若婴幼儿或家人食用任何奶粉后 30 分钟至 6 小时内出现呕吐、腹泻、腹部痉挛或异常嗜睡，请立即停止食用并第一时间咨询医生。
          </p>
        </div>

        <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
          <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
            <Info
              className="w-3.5 h-3.5 text-[var(--brand)] shrink-0"
              aria-hidden="true"
            />
            <span>市场监管总局新规过渡期提示</span>
          </div>
          <p className="text-[12px] leading-relaxed text-[var(--muted)]">
            依据国家市场监管总局《食品标识监督管理办法》（2027年3月16日正式实施），在此日期前生产的合法旧版包装产品可继续销售至保质期结束，请勿因新旧标签过渡产生误解。
          </p>
        </div>
      </div>

      {/* 官方权威追溯直达平台 */}
      <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-quiet)] border border-[var(--line)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="font-semibold text-[12px] text-[var(--ink)] flex items-center gap-1.5">
            <QrCode
              className="w-3.5 h-3.5 text-[var(--brand)]"
              aria-hidden="true"
            />
            <span>国家级官方追溯与配方注册核验通道</span>
          </div>
          <p className="text-[12px] text-[var(--muted)]">
            支持扫描罐底防伪二维码，比对国家市场监管总局注册配方与工信部一物一码出厂质检信息。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://gjzwfw.www.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="miit-trace-link"
            className="spec-btn-secondary !py-1.5 !px-2.5 !text-[12px] inline-flex items-center gap-1"
          >
            <span>工信部婴配追溯</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
          <a
            href="https://tsspxx.gsxt.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="samr-tsspxx-link"
            className="spec-btn-secondary !py-1.5 !px-2.5 !text-[12px] inline-flex items-center gap-1"
          >
            <span>总局配方注册(YP)查询</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* 展开的法定义务与名誉权声明详情 */}
      {isComplianceExpanded && (
        <div
          data-testid="compliance-expanded-details"
          className="pt-2 text-[12px] text-[var(--muted)] space-y-2 border-t border-[var(--line)] leading-relaxed"
        >
          <p>
            <strong className="text-[var(--ink)]">1. 法定定性分级原则：</strong>
            本系统严格遵循我国《食品安全法》与《食品召回管理办法》，客观区分“企业预防性自愿回收”、“监督抽检不合格 / 二三级召回”、“海关口岸未准入境”与“监管一级召回 / 司法查处假冒伪劣”，严禁使用非法定词汇主观贬损商品商誉。
          </p>
          <p>
            <strong className="text-[var(--ink)]">
              2. 存证与数据源溯源声明：
            </strong>
            本工具所有召回公告与抽检数据均来自国家市场监督管理总局、海关总署、香港食物安全中心、美国 openFDA、英国 FSA、澳新食品标准局（FSANZ）、新西兰初级产业部（MPI）及各品牌官方通知。每条记录均提供原始公告超链接与存证时间戳。
          </p>
        </div>
      )}
    </section>
  );
};
