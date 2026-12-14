import {
  CatalogBrandNode,
  RecallRecord,
  RecallStatutoryCategory,
  VerificationQueryInput,
  VerificationResult
} from '../types/recall';
import type { getCascadingCatalogOptions } from '../data/productCatalog';

export type AppPage = 'HOME' | 'CONFIRM' | 'RESULT' | 'RECALL_DETAIL';

export const DEFAULT_LATEST_RECALLS_LIMIT = 20;

// 提取召回日期为 MM-DD 格式
export function getRecallMmDd(rawDate?: string): string {
  if (!rawDate) return '--';
  const clean = rawDate.split('T')[0];
  const parts = clean.split('-');
  if (parts.length >= 3) {
    return `${parts[1]}-${parts[2]}`;
  }
  return clean.slice(5, 10) || clean;
}

// 将 ISO 时间戳稳定转换为北京时间（UTC+8）可读格式，避免面向公众暴露原始 UTC
export function formatBeijingDateTime(
  rawDateTime?: string,
  fallback = '公告未明确'
): string {
  const trimmed = rawDateTime?.trim();
  if (!trimmed) return fallback;

  // 纯日期字符串（YYYY-MM-DD）直接原样返回，避免补出虚构的 08:00
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed.replace(/T/, ' ').replace(/Z$/i, '').trim() || fallback;
  }

  const bjMs = parsed.getTime() + 8 * 60 * 60 * 1000;
  const bj = new Date(bjMs);
  const year = bj.getUTCFullYear();
  const month = String(bj.getUTCMonth() + 1).padStart(2, '0');
  const day = String(bj.getUTCDate()).padStart(2, '0');
  const hour = String(bj.getUTCHours()).padStart(2, '0');
  const minute = String(bj.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}（北京时间）`;
}

// 仅当 URL 显式携带 ?debug=1 时才展示内部开发测试快捷入口
export function isDebugQueryEnabled(search?: string): boolean {
  const query =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!query) return false;
  return new URLSearchParams(query).get('debug') === '1';
}

// 格式化「涉事批号 / 涉事效期」核心核对信息（批号本身采用浅暖色无描边内联底色高亮，多个批号以 / 分隔）
export function getRecallProminentBatchInfo(rec: RecallRecord): {
  label: string;
  value: string;
  note?: string;
} {
  if (rec.recall_id === 'CFS-HK-2026-611') {
    return {
      label: '涉事效期',
      value: '2027-04-20',
      note: '香港少量进口 54 罐'
    };
  }
  if (rec.recall_id === 'UK-FSA-PRIN-07-2026') {
    return {
      label: '涉事效期',
      value: '2026-06-10 ~ 2027-01-25',
      note: '按保质期区间回收'
    };
  }
  if (rec.recall_id === 'UK-FSA-PRIN-05-2026') {
    return {
      label: '涉事效期',
      value: '2026-06 ~ 2027-02',
      note: '按保质期区间回收'
    };
  }
  if (rec.recall_id === 'FDA-F-1465-2024') {
    return {
      label: '涉事批号',
      value: '24 044 1 FBLE 352-1 / 24 068 1 FBLE 352-1',
      note: '共 2 个批号'
    };
  }
  if (rec.recall_id === 'FDA-F-1463-2024') {
    return {
      label: '涉事批号',
      value: '24 040 1 FBE 352-1 / 24 068 1 FBE 352-1',
      note: '共 2 个批号'
    };
  }
  if (rec.recall_id === 'FDA-F-1464-2024') {
    return {
      label: '涉事批号',
      value: '24 039 1 CHE 352-1 / 24 062 1 CHE 352-1',
      note: '共 2 个批号'
    };
  }
  if (rec.recall_id === 'FDA-H-1137-2026') {
    return {
      label: '涉事批号',
      value: 'ALL LOTS (全部批次)',
      note: '含 408125075E14F2 等 10 个核心批号'
    };
  }
  if (rec.recall_id === 'FDA-H-0249-2026') {
    return {
      label: '涉事批次',
      value: 'ALL LOTS (2023-11 ~ 2025-11)',
      note: '按有效期全批次召回'
    };
  }
  if (rec.affected_batch_numbers && rec.affected_batch_numbers.length > 0) {
    const total = rec.affected_batch_numbers.length;
    if (total === 1) {
      return {
        label: '涉事批号',
        value: rec.affected_batch_numbers[0]
      };
    }
    if (total <= 5) {
      return {
        label: '涉事批号',
        value: rec.affected_batch_numbers.join(' / '),
        note: `共 ${total} 个批号`
      };
    }
    const preview = rec.affected_batch_numbers.slice(0, 4).join(' / ');
    return {
      label: '涉事批号',
      value: `${preview} ...`,
      note: `共 ${total} 个批号`
    };
  }
  if (
    rec.batch_rules?.some((r) => r.match_mode === 'ALL_LOTS') ||
    rec.recall_scope?.includes('所有批次') ||
    rec.recall_scope?.includes('全部批次')
  ) {
    return {
      label: '涉事批号',
      value: 'ALL LOTS (全部批次)'
    };
  }
  if (rec.affected_best_before_dates && rec.affected_best_before_dates.length > 0) {
    const totalDates = rec.affected_best_before_dates.length;
    if (totalDates <= 3) {
      return {
        label: '涉事效期',
        value: rec.affected_best_before_dates.join(' / '),
        note: totalDates > 1 ? `共 ${totalDates} 个效期` : undefined
      };
    }
    return {
      label: '涉事效期',
      value: `${rec.affected_best_before_dates.slice(0, 3).join(' / ')} ...`,
      note: `共 ${totalDates} 个效期`
    };
  }
  if (rec.recall_scope) {
    const parenMatch = rec.recall_scope.match(/（([^）]+)）/);
    if (parenMatch && parenMatch[1]) {
      const inner = parenMatch[1].trim();
      const isNonBatchMetadata =
        /涉及联邦州|销售区域|销售渠道|来源地|原产地|进口商|德国|详见|官网|更新/i.test(inner);
      const looksLikeBatchOrDate =
        /(?:批|效期|保质期|日期|\d{4}[-./]\d{1,2}|[A-Z0-9]{5,})/i.test(inner);
      if (!isNonBatchMetadata && looksLikeBatchOrDate) {
        return {
          label: rec.recall_scope.includes('保质期') ? '涉事效期' : '涉事批号',
          value: inner
        };
      }
    }
  }
  return {
    label: '涉事批号',
    value: '详见官方公告完整批号清单'
  };
}

// 将中英德混杂的品牌字段统一为国内通用中文品牌名
export function getUnifiedChineseBrandName(rawBrand?: string): string {
  if (!rawBrand) return '公告未明确';
  const b = rawBrand.toLowerCase();
  if (
    b.includes('爱他美') ||
    b.includes('aptamil') ||
    b.includes('milumil') ||
    b.includes('美乐宝') ||
    b.includes('cow & gate') ||
    b.includes('cow and gate') ||
    b.includes('英国牛栏') ||
    b.includes('danone') ||
    b.includes('nutricia')
  ) {
    return '爱他美';
  }
  if (b.includes('美素佳儿') || b.includes('friso') || b.includes('frisolac')) {
    return '美素佳儿';
  }
  if (b.includes('金领冠') || b.includes('伊利') || b.includes('yili')) {
    return '伊利';
  }
  if (b.includes('爱羽乐') || b.includes('alula') || b.includes('sanulac')) {
    return '爱羽乐（澳洲惠氏）';
  }
  if (
    b.includes('雀巢') ||
    b.includes('nestl') ||
    b.includes('sma') ||
    b.includes('beba') ||
    b.includes('alfamino') ||
    b.includes('恩敏舒') ||
    b.includes('启赋') ||
    b.includes('illuma') ||
    b.includes('力多精') ||
    b.includes('能恩') ||
    b.includes('wyeth') ||
    b.includes('惠氏') ||
    /\bnan\b/.test(b)
  ) {
    return '雀巢';
  }
  if (
    b.includes('美赞臣') ||
    b.includes('enfamil') ||
    b.includes('nutramigen') ||
    b.includes('mead johnson') ||
    b.includes('reckitt')
  ) {
    return '美赞臣';
  }
  if (b.includes('嘉宝') || b.includes('gerber')) {
    return '嘉宝';
  }
  if (
    b.includes('雅培') ||
    b.includes('abbott') ||
    b.includes('similac') ||
    b.includes('elecare') ||
    b.includes('alimentum')
  ) {
    return '雅培';
  }
  if (b.includes('必慧') || b.includes('byheart')) {
    return '必慧';
  }
  if (b.includes('娜拉有机') || b.includes('nara')) {
    return '娜拉有机';
  }
  if (b.includes('小橡树') || b.includes('littleoak')) {
    return '小橡树';
  }
  if (
    b.includes('百利高') ||
    b.includes('pbm nutritionals') ||
    b.includes('perrigo')
  ) {
    return '百利高';
  }
  if (b.includes('美国乳品制造') || b.includes('dairy manufacturers')) {
    return '美国乳品制造';
  }
  if (b.includes('喜宝') || b.includes('hipp')) {
    return '喜宝';
  }
  if (b.includes('贝拉米') || b.includes('bellamy')) {
    return '贝拉米';
  }
  if (b.includes('bubs')) {
    return 'Bubs';
  }
  if (b.includes('康多蜜儿') || b.includes('kendamil')) {
    return '康多蜜儿';
  }
  if (b.includes('可瑞康') || b.includes('karicare')) {
    return '可瑞康';
  }
  if (b.includes('佳贝艾特') || b.includes('kabrita')) {
    return '佳贝艾特';
  }
  if (b.includes('泓乐') || b.includes('holle')) {
    return '泓乐';
  }
  if (b.includes('特福芬') || b.includes('topfer') || b.includes('töpfer')) {
    return '特福芬';
  }
  if (b.includes('飞鹤') || b.includes('feihe')) {
    return '飞鹤';
  }
  if (b.includes('合生元') || b.includes('biostime')) {
    return '合生元';
  }
  if (b.includes('a2')) {
    return 'a2';
  }
  return rawBrand.split('/')[0].trim();
}

// 格式化一目了然的产品标题（在标题中一次性讲清「销售版本 · 品牌系列 · 段位与规格」，避免副标重复）
export function getRecallCleanTitle(rec: RecallRecord): string {
  if (rec.recall_id === 'NZ-MPI-ALFAMINO-JUNIOR-2026-11') {
    return '澳新版 · 雀巢恩敏舒（Alfamino Junior 1+）氨基酸幼儿特医配方粉 400g';
  }
  if (rec.recall_id === 'CFS-FRISOLAC-2026-01') {
    return '港版 · 皇家美素佳儿（皇家美素力）1段婴儿配方奶粉 800g';
  }
  if (rec.recall_id === 'CFS-HK-2026-618') {
    return '港版 · 伊利金领冠珍护铂金 3段幼儿配方奶粉 750g';
  }
  if (rec.recall_id === 'CFS-HK-2026-611') {
    return '德国版（香港进口）· 爱他美白金版 Pre段婴儿配方奶粉 800g';
  }
  if (rec.recall_id === 'AU-FSANZ-ALULA-2026-01') {
    return '澳新版 · 爱羽乐（Alula / 原惠氏 S-26）防溢奶 900g / 防胀气 850g';
  }
  if (rec.recall_id === 'NZ-MPI-FSANZ-ALFAMINO-2026-01') {
    return '澳新版 · 雀巢恩敏舒（Alfamino）氨基酸特医婴儿配方奶粉 400g';
  }
  if (rec.recall_id === 'FDA-H-1137-2026') {
    return '美版 · 娜拉有机（Nara Organics）全脂有机婴儿配方奶粉 700g / 400g';
  }
  if (rec.recall_id === 'FDA-H-0891-2026') {
    return '美版 · a2 白金版（Platinum）婴儿配方奶粉 900g';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-07-2026') {
    return '英国版 · 爱他美 / 英国牛栏（Cow & Gate）婴儿配方奶粉 800g';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-05-2026') {
    return '英国版 · 爱他美 / 英国牛栏多款 1段·2段配方奶粉 800g';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-02-2026-UPDATE-2') {
    return '英国版 · 雀巢 SMA 婴儿配方奶粉及特医配方粉 800g / 400g';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-03-2026') {
    return '英国版 · 爱他美 1段婴儿配方奶粉 800g';
  }
  if (rec.recall_id === 'CN-NESTLE-2026-PRECAUTIONARY') {
    return '国行 / 跨境版 · 雀巢力多精 / 铂初能恩 / 舒宜能恩 / BEBA 特定批次';
  }
  if (rec.recall_id === 'FDA-H-0249-2026') {
    return '美版 · 必慧（ByHeart）全营养婴儿配方奶粉 680g';
  }
  if (rec.recall_id === 'FDA-F-0809-2024') {
    return '美版 · 美赞臣安敏健（Nutramigen）LGG 深度水解配方奶粉 357g / 561g';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-01-2024') {
    return '英国版 · 美赞臣安敏健（Nutramigen）LGG 深度水解奶粉 1段 / 2段 400g';
  }
  if (rec.recall_id === 'FDA-F-0009-2024') {
    return '美版 · 小橡树（LittleOak）天然山羊奶 2段较大婴儿配方奶粉 800g';
  }
  if (rec.recall_id === 'FDA-F-1751-2024') {
    return '美版 · 百利高（PBM）代工 CVS / HEB 铁强化婴儿配方奶粉 964g';
  }
  if (rec.recall_id === 'FDA-F-1465-2024') {
    return '美版 · Farmalac 低乳糖铁强化婴儿配方奶粉（0—12月龄）352g';
  }
  if (rec.recall_id === 'FDA-F-1463-2024') {
    return '美版 · Farmalac 铁强化婴儿配方奶粉（0—12月龄）352g';
  }
  if (rec.recall_id === 'FDA-F-1464-2024') {
    return '美版 · Crecelac 铁强化婴儿配方奶粉（0—12月龄）352g';
  }
  if (rec.recall_id === 'FDA-F-0732-2023') {
    return '美版 · 嘉宝（Gerber）Good Start 适度水解婴儿配方奶粉 351g / 867g';
  }
  if (rec.recall_id === 'FDA-ABBOTT-STURGIS-2022') {
    return '国行 / 美版 · 雅培喜康宝贝添母乳强化剂 / 心美力（Similac）特医奶粉';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-19-2021') {
    return '英国版 · 雀巢 SMA Wysoy 大豆蛋白婴儿配方奶粉 800g';
  }
  return rec.recall_title || rec.product_name_zh || rec.product_name;
}

// 格式化降低阅读难度的平实叙述
export function getRecallReadableNarrative(rec: RecallRecord): string {
  if (rec.recall_id === 'CFS-FRISOLAC-2026-01') {
    return '澳门当局检出铅超标后，香港食安中心跟进，发现进口商曾进口该批次，遂指示回收。进口商自行复检同批次两个样本称合乎标准，结论存在争议。';
  }
  if (rec.recall_id === 'CFS-HK-2026-618') {
    return '香港食安中心透过恒常食物监测计划从万宁零售点抽取样本化验，结果显示该批次（7P7ID2338，生产日期 2025-04-23）可能含蜡样芽孢杆菌耐热毒素，已指令进口商及零售商停售下架并展开预防性回收，同时封存 488 罐余货。';
  }
  if (rec.recall_id === 'CFS-HK-2026-611') {
    return '香港食安中心跟进德国当局回收通知（可能含蜡样芽孢杆菌耐热毒素），查明香港零售商曾少量进口 54 罐涉事批次（此日期或之前食用：2027-04-20），已指令停售回收并封存余货。';
  }
  if (rec.recall_id === 'AU-FSANZ-ALULA-2026-01') {
    return '澳新食品标准局（FSANZ）通报，因上游供应商 ARA 油脂原料排查发现潜在微量蜡样芽孢杆菌毒素风险，澳洲 Sanulac 全国召回商超与药房销售的爱羽乐（Alula）防溢奶 900g（批号 8000003387）及防胀气便秘 850g（批号 8000003407，保质期均为 2027-03-17）。';
  }
  if (rec.recall_id === 'NZ-MPI-FSANZ-ALFAMINO-2026-01') {
    return '新西兰初级产业部食品安全局（MPI）与澳新食品标准局（FSANZ）联合通报，因上游 ARA 油脂原料潜在毒素风险，雀巢预防性回收新西兰及澳大利亚药房、医院渠道 5 个特定批次的澳新版恩敏舒（Alfamino 400g），中国大陆国行版恩敏舒不受影响。';
  }
  if (rec.recall_id === 'FDA-H-1137-2026') {
    return '美国食药监局（FDA）于 2026-06-12 通知企业，次日娜拉有机（Nara Organics）同意召回全部批次（规格 700g 与 400g，欧洲生产），FDA 通报 4 例相关病例。';
  }
  if (rec.recall_id === 'FDA-H-0891-2026') {
    return '美国 FDA 记录显示，a2 牛奶公司针对美国市场特定 3 个批次白金版奶粉进行自愿召回，原因为可能存在蜡样芽孢杆菌呕吐毒素风险。官方特别提示不涉及中国大陆国行版“a2 至初”。';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-07-2026') {
    return '英国食品标准局（FSA）发布通报，因上游供应商 ARA 油脂原料排查，达能在英国按保质期（2026-06-10 至 2027-01-25）预防性回收部分英国版爱他美与英国牛栏奶粉，通报未列出单罐独立批号，需重点核对罐底保质期。';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-02-2026-UPDATE-2') {
    return '英国食品标准局发布更新警报，部分批次检出蜡样芽孢杆菌呕吐毒素，常规冲调水温难以破坏该毒素，可能引起恶心呕吐。雀巢扩大回收英国市场 11 个批次，国行版雀巢产品不受影响。';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-03-2026') {
    return '英国食品标准局通报，达能召回英国销售的英国版爱他美 1段特定批次（保质期 2026-10-31），检出微量蜡样芽孢杆菌毒素。中国大陆国行版爱他美卓傲与领熠持有独立配方与生产线，不在波及范围。';
  }
  if (rec.recall_id === 'CN-NESTLE-2026-PRECAUTIONARY') {
    return '雀巢中国与香港食安中心通报，在对第三方 ARA 油脂原料的主动排查中发现潜在微量毒素风险，企业启动预防性自愿回收，公布大陆与跨境 10 个精确批次清单，国行启赋与超启能恩等核心产线不受影响。';
  }
  if (rec.recall_id === 'FDA-H-0249-2026') {
    return '美国 FDA 执法报告通报必慧（ByHeart）召回保质期在 2023年11月至2025年11月间的所有全营养奶粉批次，原因为可能存在肉毒梭菌污染风险。因按有效期发布，未枚举具体单罐批号，建议全面核对保质期。';
  }
  if (rec.recall_id === 'FDA-F-0809-2024') {
    return '美国 FDA 记录显示，海外样本检出潜在阪崎克罗诺杆菌风险，美赞臣针对美国市场自愿召回 6 个特定批次安敏健深度水解奶粉（保质期 2025-01-01），官方明确声明国行版中文标签美赞臣产品采用独立工厂生产。';
  }
  if (rec.recall_id === 'UK-FSA-PRIN-01-2024') {
    return '英国食品标准局通报，美赞臣母公司利洁时因潜在克罗诺杆菌风险，预防性召回英国药房销售的 400g 罐装安敏健特定 3 个批次（1段批次 ZL3F7D，2段批次 ZL3FAA 与 ZL3FDM）。';
  }
  if (rec.recall_id === 'FDA-F-0732-2023') {
    return '美国 FDA 通报嘉宝代工商百利高（Perrigo）自愿召回美国市场 13 个特定批次适度水解奶粉，原因为潜在克罗诺杆菌污染可能，涉及规格 351g、867g 与 550g，产品未在中国大陆一般贸易渠道销售。';
  }
  if (rec.recall_id === 'FDA-ABBOTT-STURGIS-2022') {
    return '美国 FDA 与中国海关总署、市场监管总局发布联合预警：雅培密歇根工厂生产的特医配方“喜康宝贝添”及美版心美力（Similac）部分批次存在致病菌污染风险，海关提醒家长暂停食用相关批次。';
  }
  return rec.translated_summary || rec.recall_reason || '暂无详细描述';
}

// 将 API JSON 接口地址映射为对应的权威监管机构人类可读网页（优先直达单条公告详情页，方便家长点击直接阅读）
export function getHumanReadableOfficialUrl(rec: RecallRecord): string {
  if (rec.recall_id === 'FDA-H-1137-2026') {
    return 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/nara-organics-recalls-all-lots-nara-infant-formula-because-possible-health-risk';
  }
  if (rec.recall_id === 'FDA-H-0891-2026') {
    return 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/a2-platinum-usa-label-infant-formula-recalled-because-possible-health-risk';
  }
  if (rec.recall_id === 'FDA-H-0249-2026') {
    return 'https://www.fda.gov/food/outbreaks-foodborne-illness/outbreak-investigation-infant-botulism-infant-formula-november-2025';
  }
  if (rec.recall_id === 'FDA-F-0809-2024') {
    return 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/reckittmead-johnson-nutrition-voluntarily-recalls-select-batches-nutramigen-hypoallergenic-infant';
  }
  if (rec.recall_id === 'FDA-F-0732-2023') {
    return 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/perrigo-announces-voluntary-recall-limited-quantity-gerberr-good-startr-sootheprotm-powdered-infant';
  }
  if (rec.source_url.startsWith('https://api.fda.gov/')) {
    return 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts';
  }
  if (rec.source_url.startsWith('https://data.food.gov.uk/')) {
    const notationMatch = rec.source_url.match(/\/food-alerts\/id\/([A-Za-z0-9-]+?)(?:\.json)?(?:[?#]|$)/i);
    if (notationMatch?.[1]) {
      return `https://www.food.gov.uk/news-alerts/alert/${notationMatch[1].toLowerCase()}`;
    }
    return 'https://www.food.gov.uk/news-alerts/search/alerts';
  }
  return rec.source_url;
}

// 四级法定风险定性标签（严格遵循合规避坑指南与 UI v1.0 Tag 规范）
export function getStatutoryCategoryBadge(
  category?: RecallStatutoryCategory
): {
  label: string;
  className: string;
} {
  switch (category) {
    case 'LEVEL_1_MANDATORY_OR_CRIMINAL':
      return {
        label: '监管一级紧急召回',
        className: 'spec-tag spec-tag-red'
      };
    case 'SAMPLING_NONCONFORMITY':
      return {
        label: '监督抽检不合格 / 二三级召回',
        className: 'spec-tag spec-tag-amber'
      };
    case 'PORT_ENTRY_REJECTED':
      return {
        label: '海关口岸未准入境',
        className: 'spec-tag spec-tag-slate'
      };
    case 'PRECAUTIONARY_RECALL':
    default:
      return {
        label: '企业预防性自愿回收',
        className: 'spec-tag spec-tag-amber'
      };
  }
}

// 结果页四类标准判读状态配置（严格采用 UI v1.0 规范的四态三元组：s-recall / s-review / s-clear / s-unknown）
export function getResultStatusPresentation(
  result: Pick<VerificationResult, 'status' | 'rawInput'>
): {
  stateVariant: 's-recall' | 's-review' | 's-clear' | 's-unknown';
  badgeLabel: string;
  title: string;
  subtitle: string;
} {
  switch (result.status) {
    case 'FOUND_MATCH':
      return {
        stateVariant: 's-recall',
        badgeLabel: '命中召回',
        title: '发现召回记录（这一罐命中召回批号）',
        subtitle:
          '找到了与当前产品及批次匹配的官方召回公告。建议立即暂停喂食，拍照留存罐底喷码，并对照下方官方公告联系渠道退换。'
      };
    case 'POSSIBLE_MATCH':
      return {
        stateVariant: 's-review',
        badgeLabel: '待确认',
        title: '发现相关召回信息，请核对批次',
        subtitle: !result.rawInput.batchNumber
          ? '该品牌或产品存在相关召回记录，但您尚未提供具体批次号，当前无法确认您手中的奶粉是否在召回范围内。请对照罐底补充或核对批次号。'
          : '该品牌或产品存在相关召回或澄清公告，但因销售市场版本差异、包装规格差异或批次范围需进一步比对，请对照罐身信息与下方官方公告原文核实。'
      };
    case 'NO_MATCH_FOUND':
      return {
        stateVariant: 's-clear',
        badgeLabel: '未命中',
        title: '暂未发现匹配的召回记录',
        subtitle:
          '在当前已查询的可用官方数据源中，未发现与该产品及批次匹配的召回记录。请注意：这不代表产品绝对安全，也不排除存在未收录的召回公告。'
      };
    case 'CHECK_INCOMPLETE':
    default:
      return {
        stateVariant: 's-unknown',
        badgeLabel: '无法核查',
        title: '暂时无法完成核查（未收录记录）',
        subtitle:
          '因缺少必要的品牌/产品信息、关键识别字段尚未确认，或目标官方数据源当前不可用/未完成最新更新，本次核查尚未完成（不能视为已通过安全核查）。'
      };
  }
}

// 计算指定年月的日历网格（前置空白格数、当月天数及格式化日期列表）
export function buildCalendarMonthGrid(
  year: number,
  month: number
): {
  leadingEmptyCount: number;
  daysInMonth: number;
  days: Array<{ day: number; formatted: string }>;
} {
  const firstDayWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const days: Array<{ day: number; formatted: string }> = [];
  for (let d = 1; d <= daysInMonth; d++) {
    days.push({
      day: d,
      formatted: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    });
  }
  return {
    leadingEmptyCount: firstDayWeekday,
    daysInMonth,
    days
  };
}

export type CascadingCatalogOptionsResult = ReturnType<
  typeof getCascadingCatalogOptions
>;

// 根据当前渐进式目录选择构建查询输入（纯函数）
export function buildQueryInputFromCatalogSelection(params: {
  cascadingOptions: CascadingCatalogOptionsResult;
  isManualBrandMode: boolean;
  manualBrandName: string;
  manualProductName: string;
  selectedSubBrandId: string;
  selectedProductLineId: string;
  selectedStage: string;
  selectedSkuId: string;
  homeBatchInput: string;
  homeProdDateInput: string;
  homeBestBeforeInput: string;
}): VerificationQueryInput | null {
  const {
    cascadingOptions,
    isManualBrandMode,
    manualBrandName,
    manualProductName,
    selectedSubBrandId,
    selectedProductLineId,
    selectedStage,
    selectedSkuId,
    homeBatchInput,
    homeProdDateInput,
    homeBestBeforeInput
  } = params;

  const selectedBrandNode: CatalogBrandNode | null =
    cascadingOptions.selectedBrand;

  if (isManualBrandMode && manualBrandName.trim()) {
    const cleanBrand = manualBrandName.trim();
    const cleanProd = manualProductName.trim() || `${cleanBrand}配方奶粉`;
    const isAdultManual =
      /孕产妇|孕妇|妈妈|中老年|老年|成人|全脂|脱脂|蓝胖子|德运|安佳/i.test(
        `${cleanBrand} ${cleanProd} ${selectedStage}`
      );
    return {
      brand: cleanBrand,
      productName: cleanProd,
      ageStage: selectedStage || '1段（0—6月龄）',
      manufacturer: '',
      productType:
        selectedStage === '特医配方'
          ? 'SPECIAL_MEDICAL'
          : isAdultManual
            ? 'ADULT_MILK_POWDER'
            : 'INFANT_FORMULA',
      countryOrMarket: 'CN',
      batchNumber: homeBatchInput.trim(),
      productionDate: homeProdDateInput.trim(),
      bestBeforeDate: homeBestBeforeInput.trim(),
      packageSize: '',
      includeDemoRecords: false
    };
  }

  if (!selectedBrandNode) {
    return null;
  }

  const selectedMarketVersion = cascadingOptions.marketVersions.find(
    (mv) => mv.version_id === selectedSubBrandId
  );
  const selectedStageObj = cascadingOptions.stages.find(
    (st) => st.stage === selectedStage
  );
  const selectedPl =
    cascadingOptions.productLines.find(
      (pl) => pl.product_line_id === selectedProductLineId
    ) ||
    (selectedSubBrandId && cascadingOptions.productLines.length === 1
      ? cascadingOptions.productLines[0]
      : undefined);
  const selectedSkuObj =
    cascadingOptions.skus.find((sk) => sk.sku_id === selectedSkuId) ||
    (selectedStage && cascadingOptions.skus.length === 1
      ? cascadingOptions.skus[0]
      : selectedStageObj && selectedStageObj.skus.length === 1
        ? selectedStageObj.skus[0]
        : undefined);

  const rawCatalogMarket =
    selectedSkuObj?.market ||
    selectedPl?.market ||
    selectedMarketVersion?.market ||
    selectedBrandNode.market ||
    'CN';
  const resolvedMarket =
    rawCatalogMarket === 'OTHER' ? 'CN' : rawCatalogMarket;

  const isPureAdultBrand =
    selectedBrandNode.target_groups &&
    selectedBrandNode.target_groups.length > 0 &&
    selectedBrandNode.target_groups.every(
      (g) => g === 'ADULT_FAMILY' || g === 'SENIOR_HEALTH' || g === 'MATERNAL'
    );

  const isAdultOrMaternalSelection =
    Boolean(
      selectedPl?.target_group === 'MATERNAL' ||
        selectedPl?.target_group === 'ADULT_FAMILY' ||
        selectedPl?.target_group === 'SENIOR_HEALTH'
    ) ||
    ['孕产妇配方', '中老年配方', '成人全脂', '成人脱脂'].includes(selectedStage) ||
    Boolean(isPureAdultBrand);

  const resolvedProductName =
    selectedSkuObj?.sku_name ||
    (selectedPl
      ? `${selectedBrandNode.aliases[0] || selectedBrandNode.brand_name} ${selectedPl.product_line_name}${selectedStage ? ` ${selectedStage}` : ''}`
      : `${selectedBrandNode.aliases[0] || selectedBrandNode.brand_name}${selectedMarketVersion ? ` ${selectedMarketVersion.label}` : ''}${selectedStage ? ` ${selectedStage}` : ''} ${isAdultOrMaternalSelection ? '调制乳粉' : '婴幼儿配方奶粉'}`);

  return {
    brand: selectedBrandNode.aliases[0] || selectedBrandNode.brand_name,
    productName: resolvedProductName,
    ageStage:
      selectedStageObj?.stage_label ||
      selectedStage ||
      (isPureAdultBrand
        ? cascadingOptions.stages[0]?.stage_label || '成人全脂'
        : '1段（0—6月龄）'),
    manufacturer: selectedBrandNode.manufacturer_name || '',
    productType:
      selectedStage === '特医配方'
        ? 'SPECIAL_MEDICAL'
        : isAdultOrMaternalSelection
          ? 'ADULT_MILK_POWDER'
          : 'INFANT_FORMULA',
    countryOrMarket: resolvedMarket,
    batchNumber: homeBatchInput.trim(),
    productionDate: homeProdDateInput.trim(),
    bestBeforeDate: homeBestBeforeInput.trim(),
    packageSize: selectedSkuObj?.specification || '',
    brandId: selectedBrandNode.brand_id,
    subBrandId: selectedSubBrandId || null,
    productLineId:
      selectedPl?.product_line_id || selectedProductLineId || null,
    skuId: selectedSkuObj?.sku_id || selectedSkuId || null,
    includeDemoRecords: false
  };
}

export interface CompactProductInfoField {
  key: 'batchNumber' | 'bestBeforeDate' | 'ageStage' | 'productionDate' | 'manufacturer';
  label: string;
  value: string;
  isMono?: boolean;
  isEmphasized?: boolean;
  isEmpty?: boolean;
  fullWidth?: boolean;
}

export interface CompactProductSummary {
  brand: string;
  headline: string;
  fields: CompactProductInfoField[];
}

// 将用户录入的产品基本信息精简为适合手机/小程序首屏阅读的紧凑摘要（默认展示批号与保质期，其余可选字段仅在已填时呈现）
export function buildCompactProductSummary(input: {
  brand?: string;
  productName?: string;
  ageStage?: string;
  batchNumber?: string;
  bestBeforeDate?: string;
  productionDate?: string;
  manufacturer?: string;
}): CompactProductSummary {
  const brand = (input.brand || '').trim();
  const productName = (input.productName || '').trim();
  const ageStage = (input.ageStage || '').trim();
  const batchNumber = (input.batchNumber || '').trim();
  const bestBeforeDate = (input.bestBeforeDate || '').trim();
  const productionDate = (input.productionDate || '').trim();
  const manufacturer = (input.manufacturer || '').trim();

  let headline = '未填写产品信息';
  if (brand && productName) {
    const brandTokens = brand
      .split(/[\s/·]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    const normalizedProd = productName.toLowerCase();
    const fullBrandInProd = normalizedProd.includes(brand.toLowerCase());
    if (fullBrandInProd) {
      headline = productName;
    } else {
      const remainingTokens = brandTokens.filter(
        (t) => !normalizedProd.includes(t.toLowerCase())
      );
      if (remainingTokens.length === 0) {
        headline = productName;
      } else {
        headline = `${remainingTokens.join(' ')} · ${productName}`;
      }
    }
  } else if (productName) {
    headline = productName;
  } else if (brand) {
    headline = brand;
  }

  const fields: CompactProductInfoField[] = [
    {
      key: 'batchNumber',
      label: '罐底批号',
      value: batchNumber || '未填写',
      isMono: true,
      isEmphasized: Boolean(batchNumber),
      isEmpty: !batchNumber
    },
    {
      key: 'bestBeforeDate',
      label: '保质期',
      value: bestBeforeDate || '未填写',
      isMono: true,
      isEmpty: !bestBeforeDate
    }
  ];

  if (ageStage) {
    fields.push({
      key: 'ageStage',
      label: '段位',
      value: ageStage
    });
  }

  if (productionDate) {
    fields.push({
      key: 'productionDate',
      label: '生产日期',
      value: productionDate,
      isMono: true
    });
  }

  if (manufacturer) {
    // 仅当放在新一行（当前字段数为偶数）时才跨两列，避免上一行右侧留白
    fields.push({
      key: 'manufacturer',
      label: '生产企业',
      value: manufacturer,
      fullWidth: fields.length % 2 === 0
    });
  }

  return {
    brand: brand || '未填写品牌',
    headline,
    fields
  };
}

// 面向家长精简匹配引擎内部规则前缀（如【海外召回防误判规则·...】），保留全部事实核对要点
export function formatConciseCheckNote(note: string): string {
  return note
    .replace(/^【[^】]*(?:规则|机制|策略)[^】]*】\s*/u, '')
    .replace(/（不能因为进口品牌在海外发生召回就直接认定中国大陆同品牌产品也属召回范围）/gu, '')
    .trim();
}

export interface CompactResultVerdict {
  stateVariant: 's-recall' | 's-review' | 's-clear' | 's-unknown';
  inRecallLabel: string;
  shortStatus: string;
  guidance: string;
}

// 面向手机端/小程序卡片的四态强语义颜色判读文案（一眼区分「是否在召回记录当中」）
export function getCompactResultVerdict(
  result: Pick<VerificationResult, 'status' | 'rawInput'>
): CompactResultVerdict {
  const hasBatch = Boolean((result.rawInput.batchNumber || '').trim());

  switch (result.status) {
    case 'FOUND_MATCH':
      return {
        stateVariant: 's-recall',
        inRecallLabel: '在召回记录中',
        shortStatus: '命中官方召回批次',
        guidance:
          '请立即暂停喂食，拍照留存罐底喷码，并对照下方官方公告联系渠道退换。'
      };
    case 'POSSIBLE_MATCH':
      return {
        stateVariant: 's-review',
        inRecallLabel: '存在相关召回记录',
        shortStatus: hasBatch ? '需进一步核对版本与批次' : '未填批号，请核对罐底批次',
        guidance: hasBatch
          ? '同品牌或系列存在公开召回通告，因销售版本或批次范围差异，请对照下方公告逐项核对。'
          : '该品牌/系列存在相关召回记录，补充罐底批号或保质期即可完成精准比对。'
      };
    case 'NO_MATCH_FOUND':
      return {
        stateVariant: 's-clear',
        inRecallLabel: '未在召回记录中',
        shortStatus: '暂未命中公开召回名单',
        guidance:
          '在当前已收录的多国官方公开召回记录中，未发现与该产品及批次匹配的召回通告。'
      };
    case 'CHECK_INCOMPLETE':
    default:
      return {
        stateVariant: 's-unknown',
        inRecallLabel: '暂无法完成核查',
        shortStatus: '信息不足或数据源暂不可用',
        guidance:
          '缺少关键产品信息或官方数据源暂未就绪，本次核查未完成，不能视为已通过安全核查。'
      };
  }
}



