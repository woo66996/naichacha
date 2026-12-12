/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Barcode,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Filter,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  Package,
  PhoneCall,
  QrCode,
  RefreshCw,
  RotateCcw,
  Scan,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Tag,
  X
} from 'lucide-react';
import {
  BarcodeLookupResult,
  BatchGuideInfo,
  CatalogBrandNode,
  DataSourceConfig,
  FilteredRecallItem,
  OcrExtractionResult,
  ProductType,
  RecallRecord,
  RecallStatutoryCategory,
  VerificationQueryInput,
  VerificationResult
} from './types/recall';
import {
  DEMO_MAINLAND_CHINA_RECORDS,
  INITIAL_DATA_SOURCES,
  INITIAL_RECALL_RECORDS
} from './data/officialRecalls';
import {
  PRODUCT_CATALOG_ENTRIES,
  buildCatalogBrandTree,
  filterLatestRecallRecords,
  findCatalogBrandByExactOrAlias,
  getCascadingCatalogOptions,
  searchCatalogBrands
} from './data/productCatalog';
import { lookupBarcode } from './data/barcodeLookup';
import {
  getBatchGuideForBrand,
  BRAND_BATCH_GUIDES,
  DEFAULT_BATCH_GUIDE
} from './data/batchGuides';
import {
  computeLatestDataCutoffDate,
  evaluateRecallCheck,
  parseUnifiedSearchQuery
} from './utils/matchingEngine';

type AppPage = 'HOME' | 'CONFIRM' | 'RESULT' | 'RECALL_DETAIL';

const DEFAULT_LATEST_RECALLS_LIMIT = 20;

// 提取召回日期为 MM-DD 格式
function getRecallMmDd(rawDate?: string): string {
  if (!rawDate) return '--';
  const clean = rawDate.split('T')[0];
  const parts = clean.split('-');
  if (parts.length >= 3) {
    return `${parts[1]}-${parts[2]}`;
  }
  return clean.slice(5, 10) || clean;
}

// 格式化「涉事批号 / 涉事效期」核心核对信息（批号本身采用浅暖色无描边内联底色高亮，多个批号以 / 分隔）
function getRecallProminentBatchInfo(rec: RecallRecord): {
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
  if (rec.recall_scope) {
    const parenMatch = rec.recall_scope.match(/（([^）]+)）/);
    if (parenMatch && parenMatch[1]) {
      return {
        label: rec.recall_scope.includes('保质期') ? '涉事效期' : '涉事批号',
        value: parenMatch[1]
      };
    }
  }
  return {
    label: '涉事批号',
    value: '详见公告内文批次清单'
  };
}

// 将中英混杂的品牌字段统一为国内通用中文品牌名
function getUnifiedChineseBrandName(rawBrand?: string): string {
  if (!rawBrand) return '公告未明确';
  const b = rawBrand.toLowerCase();
  if (b.includes('爱他美') || b.includes('aptamil') || b.includes('danone') || b.includes('nutricia')) {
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
  if (b.includes('雀巢') || b.includes('nestl') || b.includes('sma') || b.includes('beba') || b.includes('alfamino')) {
    return '雀巢';
  }
  if (b.includes('美赞臣') || b.includes('enfamil') || b.includes('nutramigen') || b.includes('mead johnson') || b.includes('reckitt')) {
    return '美赞臣';
  }
  if (b.includes('嘉宝') || b.includes('gerber')) {
    return '嘉宝';
  }
  if (b.includes('雅培') || b.includes('abbott') || b.includes('similac') || b.includes('elecare') || b.includes('alimentum')) {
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
  if (b.includes('百利高') || b.includes('pbm nutritionals') || b.includes('perrigo')) {
    return '百利高';
  }
  if (b.includes('美国乳品制造') || b.includes('dairy manufacturers')) {
    return '美国乳品制造';
  }
  if (b.includes('a2')) {
    return 'a2';
  }
  return rawBrand.split('/')[0].trim();
}

// 格式化一目了然的产品标题（在标题中一次性讲清「销售版本 · 品牌系列 · 段位与规格」，避免副标重复）
function getRecallCleanTitle(rec: RecallRecord): string {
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
function getRecallReadableNarrative(rec: RecallRecord): string {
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

// 将 API JSON 接口地址映射为对应的权威监管机构人类可读网页（方便家长点击直接阅读官网网页公告）
function getHumanReadableOfficialUrl(rec: RecallRecord): string {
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
    return 'https://www.food.gov.uk/news-alerts/search/alerts';
  }
  return rec.source_url;
}

export default function App() {
  // 页面路由状态：首页 (HOME) | 产品信息确认 (CONFIRM) | 召回查询结果 (RESULT) | 召回详情页 (RECALL_DETAIL)
  const [currentPage, setCurrentPage] = useState<AppPage>('HOME');
  const [previousPageBeforeDetail, setPreviousPageBeforeDetail] =
    useState<AppPage>('HOME');

  // 核心数据状态（全部来自权威监管平台并持久化缓存，彻底移除虚拟 DEMO 数据）
  const [records, setRecords] = useState<RecallRecord[]>(INITIAL_RECALL_RECORDS);
  const [demoRecords, setDemoRecords] = useState<RecallRecord[]>([]);
  const [dataSources, setDataSources] =
    useState<DataSourceConfig[]>(INITIAL_DATA_SOURCES);

  // =========================================================================
  // 渐进式四步奶粉目录选择状态：
  // 1. 选择品牌 (Brand) → 2. 选择版本/国家 (Version/Market) → 3. 选择系列 (Series) → 4. 选择段位 (Stage)
  // =========================================================================
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [selectedSubBrandId, setSelectedSubBrandId] = useState<string>('');
  const [selectedProductLineId, setSelectedProductLineId] = useState<string>('');
  const [selectedStage, setSelectedStage] = useState<string>('');
  const [selectedSkuId, setSelectedSkuId] = useState<string>('');

  // 品牌搜索词与目录外手动输入品牌模式
  const [brandSearchKeyword, setBrandSearchKeyword] = useState<string>('');
  const [isManualBrandMode, setIsManualBrandMode] = useState<boolean>(false);
  const [manualBrandName, setManualBrandName] = useState<string>('');
  const [manualProductName, setManualProductName] = useState<string>('');

  // 首页批次号、保质期/最佳食用期、生产日期与快速搜索框
  const [homeBatchInput, setHomeBatchInput] = useState<string>('');
  const [homeBestBeforeInput, setHomeBestBeforeInput] = useState<string>('');
  const [homeProdDateInput, setHomeProdDateInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [homeHint, setHomeHint] = useState<string | null>(null);

  // P1: 条形码反查与品牌/渠道版本自动锁定状态
  const [showBarcodeModal, setShowBarcodeModal] = useState<boolean>(false);
  const [barcodeInput, setBarcodeInput] = useState<string>('');

  // P1: 品牌专属罐底喷码图文指引与日期格式对照状态
  const [showBatchGuideModal, setShowBatchGuideModal] = useState<boolean>(false);
  const [guideBrandId, setGuideBrandId] = useState<string>('');

  // P1/P2: 强制性食品安全免责与医疗健康指引合规专区展开状态
  const [isComplianceExpanded, setIsComplianceExpanded] = useState<boolean>(false);

  // 首页「全部品牌」胶囊展开状态与「最新召回记录」展开状态
  const [showAllBrands, setShowAllBrands] = useState<boolean>(false);
  const [showAllLatestRecalls, setShowAllLatestRecalls] =
    useState<boolean>(false);
  const [selectedRecallForDetail, setSelectedRecallForDetail] =
    useState<FilteredRecallItem | null>(null);

  // 页面 2（产品信息确认）与核查核心字段
  const [brand, setBrand] = useState('');
  const [productName, setProductName] = useState('');
  const [ageStage, setAgeStage] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [productionDate, setProductionDate] = useState('');
  const [bestBeforeDate, setBestBeforeDate] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [packageSize, setPackageSize] = useState('');
  const [productType, setProductType] = useState<ProductType>('INFANT_FORMULA');
  const [countryOrMarket, setCountryOrMarket] = useState('CN');
  const [includeDemoRecords] = useState(false);

  // 数据加载、OCR 与核查状态
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [canBottomOcrSuccess, setCanBottomOcrSuccess] = useState<string | null>(
    null
  );
  const [confirmReason, setConfirmReason] = useState<string | null>(null);
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] =
    useState<VerificationResult | null>(null);

  const fileInputHomeRef = useRef<HTMLInputElement | null>(null);
  const fileInputConfirmRef = useRef<HTMLInputElement | null>(null);
  const fileInputBarcodeRef = useRef<HTMLInputElement | null>(null);

  // 加载后端本地持久化高速仓库数据状态
  useEffect(() => {
    let isMounted = true;
    setIsDataLoading(true);
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!isMounted || !data) return;
        if (Array.isArray(data.records) && data.records.length > 0) {
          setRecords(data.records);
        }
        if (Array.isArray(data.demoRecords)) {
          setDemoRecords(data.demoRecords);
        }
        if (Array.isArray(data.dataSources) && data.dataSources.length > 0) {
          setDataSources(data.dataSources);
        }
      })
      .catch(() => {
        // 离线时使用本地内置权威记录
      })
      .finally(() => {
        if (isMounted) {
          setIsDataLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // 计算产品目录树与当前渐进式级联可选项（仅真实品牌与规格，不含虚拟 DEMO）
  const allCatalogBrands = useMemo(
    () => buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, false),
    []
  );

  const hotBrands = useMemo(
    () => allCatalogBrands.filter((b) => b.is_hot_brand),
    [allCatalogBrands]
  );

  const searchedBrands = useMemo(
    () => searchCatalogBrands(brandSearchKeyword, allCatalogBrands),
    [brandSearchKeyword, allCatalogBrands]
  );

  const cascadingOptions = useMemo(
    () =>
      getCascadingCatalogOptions({
        brandId: selectedBrandId || null,
        subBrandId: selectedSubBrandId || null,
        productLineId: selectedProductLineId || null,
        stage: selectedStage || null,
        includeDemo: false
      }),
    [selectedBrandId, selectedSubBrandId, selectedProductLineId, selectedStage]
  );

  // 仅使用真实权威官方召回记录
  const allAvailableRecords = useMemo(
    () => (includeDemoRecords ? [...records, ...demoRecords] : [...records]),
    [records, demoRecords, includeDemoRecords]
  );

  // 控制「已收录的召回公告」是否仅锁定当前所选品牌（默认 false：全显所有公告，用户可主动点击“只看该品牌”或“清除筛选”）
  const [onlyShowSelectedBrandRecalls, setOnlyShowSelectedBrandRecalls] =
    useState<boolean>(false);

  // 保质期日历选择器弹窗状态
  const [showExpiryCalendarPopover, setShowExpiryCalendarPopover] =
    useState<boolean>(false);
  const [calendarYear, setCalendarYear] = useState<number>(2026);
  const [calendarMonth, setCalendarMonth] = useState<number>(11);

  const hasActiveCatalogFilter = Boolean(
    selectedBrandId ||
      selectedSubBrandId ||
      selectedProductLineId ||
      selectedStage ||
      selectedSkuId ||
      (isManualBrandMode && manualBrandName.trim())
  );

  // 全量召回公告列表（默认全显）
  const allLatestRecallItems = useMemo(() => {
    return filterLatestRecallRecords(allAvailableRecords, {
      includeDemo: false
    });
  }, [allAvailableRecords]);

  // 针对当前所选品牌/版本/系列/段位的筛选结果
  const brandFilteredRecallItems = useMemo(() => {
    return filterLatestRecallRecords(allAvailableRecords, {
      brandId: selectedBrandId || null,
      manualBrandQuery: isManualBrandMode ? manualBrandName.trim() : null,
      subBrandId: selectedSubBrandId || null,
      productLineId: selectedProductLineId || null,
      stage: selectedStage || null,
      skuId: selectedSkuId || null,
      includeDemo: false
    });
  }, [
    allAvailableRecords,
    selectedBrandId,
    isManualBrandMode,
    manualBrandName,
    selectedSubBrandId,
    selectedProductLineId,
    selectedStage,
    selectedSkuId
  ]);

  // 首页「已收录的召回公告」展示列表：默认全显，仅当用户开启「只看该品牌」时按所选品牌过滤
  const filteredLatestRecallItems = useMemo(() => {
    if (onlyShowSelectedBrandRecalls && hasActiveCatalogFilter) {
      return brandFilteredRecallItems;
    }
    return allLatestRecallItems;
  }, [
    onlyShowSelectedBrandRecalls,
    hasActiveCatalogFilter,
    brandFilteredRecallItems,
    allLatestRecallItems
  ]);

  const currentSelectedBrandShortLabel = useMemo(() => {
    if (isManualBrandMode && manualBrandName.trim()) {
      return manualBrandName.trim();
    }
    if (cascadingOptions.selectedBrand) {
      return cascadingOptions.selectedBrand.brand_name
        .replace(/\s*\(.*?\)\s*/g, '')
        .trim();
    }
    return '所选品牌';
  }, [isManualBrandMode, manualBrandName, cascadingOptions.selectedBrand]);

  const currentRecallFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (currentSelectedBrandShortLabel) {
      parts.push(currentSelectedBrandShortLabel);
    }
    if (selectedSubBrandId) {
      const matchedVer = cascadingOptions.marketVersions.find(
        (v) => v.version_id === selectedSubBrandId
      );
      if (matchedVer) {
        parts.push(matchedVer.label.replace(/\s*\(.*?\)\s*/g, '').trim());
      }
    }
    if (selectedProductLineId) {
      const matchedLine = cascadingOptions.productLines.find(
        (pl) => pl.product_line_id === selectedProductLineId
      );
      if (matchedLine) {
        parts.push(
          matchedLine.product_line_name.replace(/\s*\(.*?\)\s*/g, '').trim()
        );
      }
    }
    if (selectedStage) {
      parts.push(selectedStage);
    }
    return parts.join(' · ');
  }, [
    currentSelectedBrandShortLabel,
    selectedSubBrandId,
    selectedProductLineId,
    selectedStage,
    cascadingOptions.marketVersions,
    cascadingOptions.productLines
  ]);

  const displayedLatestRecallItems = useMemo(() => {
    if (showAllLatestRecalls) {
      return filteredLatestRecallItems;
    }
    return filteredLatestRecallItems.slice(0, DEFAULT_LATEST_RECALLS_LIMIT);
  }, [filteredLatestRecallItems, showAllLatestRecalls]);

  const distinctBrandsCount = useMemo(() => {
    const brandSet = new Set<string>();
    filteredLatestRecallItems.forEach((item) => {
      const rawBrand = item.record.product_brand.split('/')[0].trim();
      if (rawBrand) brandSet.add(rawBrand);
    });
    return Math.max(brandSet.size, 1);
  }, [filteredLatestRecallItems]);

  const latestDataCutoffDate = useMemo(
    () => computeLatestDataCutoffDate(allAvailableRecords, dataSources),
    [allAvailableRecords, dataSources]
  );

  const groupedRecallsByYear = useMemo(() => {
    const map = new Map<string, FilteredRecallItem[]>();
    displayedLatestRecallItems.forEach((item) => {
      const rawDate =
        item.record.announcement_date ||
        (item.record.source_published_at
          ? item.record.source_published_at.slice(0, 10)
          : '2026-01-01');
      const year = rawDate.slice(0, 4) || '2026';
      if (!map.has(year)) {
        map.set(year, []);
      }
      map.get(year)!.push(item);
    });
    const sortedYears = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));
    return sortedYears.map((year) => ({
      year,
      items: map.get(year)!
    }));
  }, [displayedLatestRecallItems]);

  // 渐进式级联交互处理：修改上级选项时，自动重置所有下级选项；若该品牌仅有一个版本，无需用户选择版本，自动选中并直达系列选择
  const handleSelectBrand = (brandId: string) => {
    setHomeHint(null);
    if (brandId === '__MANUAL__') {
      setIsManualBrandMode(true);
      setSelectedBrandId('');
      setSelectedSubBrandId('');
      setSelectedProductLineId('');
      setSelectedStage('');
      setSelectedSkuId('');
      return;
    }

    setIsManualBrandMode(false);
    setManualBrandName('');
    setManualProductName('');
    setLockedByBarcode(null);
    setSelectedBrandId(brandId);

    if (brandId) {
      const nextBrandOpts = getCascadingCatalogOptions({
        brandId,
        includeDemo: false
      });
      setSelectedSubBrandId(nextBrandOpts.autoSelectedVersionId || '');
    } else {
      setSelectedSubBrandId('');
    }

    // 重置下级：系列、段位与 SKU
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
  };

  const handleSelectSubBrand = (subBrandId: string) => {
    setHomeHint(null);
    setSelectedSubBrandId((prev) => (prev === subBrandId ? '' : subBrandId));
    // 重置下级：产品系列、段位与 SKU
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
  };

  const handleSelectProductLine = (productLineId: string) => {
    setHomeHint(null);
    setSelectedProductLineId((prev) =>
      prev === productLineId ? '' : productLineId
    );
    // 重置下级：段位与 SKU
    setSelectedStage('');
    setSelectedSkuId('');
  };

  const handleSelectStage = (stageVal: string) => {
    setHomeHint(null);
    setSelectedStage((prev) => (prev === stageVal ? '' : stageVal));
    // 重置下级 SKU
    setSelectedSkuId('');
  };

  const handleSelectSku = (skuId: string) => {
    setHomeHint(null);
    setSelectedSkuId(skuId);
  };

  // 记录当前品牌/版本是否由某个条形码自动锁定（当用户改输/改扫另一个条码时自动解除旧锁定，防止旧品牌残留误导）
  const [lockedByBarcode, setLockedByBarcode] = useState<string | null>(null);
  const [isRemoteBarcodeLoading, setIsRemoteBarcodeLoading] =
    useState<boolean>(false);

  // 远程 OpenFoodFacts / UPCitemdb / Google Search Grounding 实时条形码补充缓存
  const [remoteBarcodeCache, setRemoteBarcodeCache] = useState<
    Record<string, BarcodeLookupResult>
  >({});

  // P1: 条形码反查与商品/渠道版本自动回填
  const currentBarcodeResult = useMemo(() => {
    if (!barcodeInput.trim()) return null;
    const localRes = lookupBarcode(barcodeInput.trim());
    if (localRes.barcode && remoteBarcodeCache[localRes.barcode]) {
      return remoteBarcodeCache[localRes.barcode];
    }
    return localRes;
  }, [barcodeInput, remoteBarcodeCache]);

  // 首页主搜索框实时条形码智能感知（当输入 8~14 位纯数字或标准条码格式时触发）
  const detectedSearchBarcode = useMemo(() => {
    const raw = searchQuery.trim();
    if (!raw) return null;
    const digitsOnly = raw.replace(/\D/g, '');
    if (
      digitsOnly.length >= 8 &&
      digitsOnly.length <= 14 &&
      (raw === digitsOnly || /^\d[\d\s-]+\d$/.test(raw))
    ) {
      if (remoteBarcodeCache[digitsOnly]) {
        return remoteBarcodeCache[digitsOnly];
      }
      const res = lookupBarcode(digitsOnly);
      if (res && res.found) {
        return res;
      }
    }
    return null;
  }, [searchQuery, remoteBarcodeCache]);

  // 当本地条形码仅命中前缀规则 (PREFIX_RULES) 时，自动调用后端 /api/barcode/lookup 四级联网反查
  useEffect(() => {
    const candidateCode =
      (currentBarcodeResult?.source === 'PREFIX_RULES'
        ? currentBarcodeResult.barcode
        : '') ||
      (detectedSearchBarcode?.source === 'PREFIX_RULES'
        ? detectedSearchBarcode.barcode
        : '');

    if (
      !candidateCode ||
      candidateCode.length < 8 ||
      remoteBarcodeCache[candidateCode]
    ) {
      setIsRemoteBarcodeLoading(false);
      return;
    }

    let cancelled = false;
    setIsRemoteBarcodeLoading(true);
    fetch(`/api/barcode/lookup?code=${encodeURIComponent(candidateCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BarcodeLookupResult | null) => {
        if (!cancelled) {
          setRemoteBarcodeCache((prev) => ({
            ...prev,
            [candidateCode]:
              data && data.found ? data : lookupBarcode(candidateCode)
          }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRemoteBarcodeCache((prev) => ({
            ...prev,
            [candidateCode]: lookupBarcode(candidateCode)
          }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRemoteBarcodeLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentBarcodeResult, detectedSearchBarcode, remoteBarcodeCache]);

  const clearLockedBrandSelection = () => {
    setSelectedBrandId('');
    setSelectedSubBrandId('');
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
    setLockedByBarcode(null);
  };

  const handleApplyBarcodeResult = (res: BarcodeLookupResult) => {
    if (!res || !res.found) return;
    setBrandSearchKeyword('');
    if (res.brand_id) {
      setIsManualBrandMode(false);
      setLockedByBarcode(res.barcode);
      setSelectedBrandId(res.brand_id);

      // 1. 校验并解析国家版本（sub_brand_id）
      const brandOpts = getCascadingCatalogOptions({
        brandId: res.brand_id,
        includeDemo: false
      });
      let resolvedSubBrandId = res.sub_brand_id || '';
      if (
        resolvedSubBrandId &&
        !brandOpts.marketVersions.some((v) => v.version_id === resolvedSubBrandId)
      ) {
        const byMarket = res.market
          ? brandOpts.marketVersions.find((v) => v.market === res.market)
          : undefined;
        resolvedSubBrandId =
          byMarket?.version_id || brandOpts.autoSelectedVersionId || '';
      } else if (!resolvedSubBrandId) {
        const byMarket = res.market
          ? brandOpts.marketVersions.find((v) => v.market === res.market)
          : undefined;
        resolvedSubBrandId =
          byMarket?.version_id || brandOpts.autoSelectedVersionId || '';
      }
      setSelectedSubBrandId(resolvedSubBrandId);

      // 2. 校验并解析具体产品系列（product_line_id）
      const versionOpts = getCascadingCatalogOptions({
        brandId: res.brand_id,
        subBrandId: resolvedSubBrandId || undefined,
        includeDemo: false
      });
      let resolvedProductLineId = res.product_line_id || '';
      if (
        resolvedProductLineId &&
        !versionOpts.productLines.some(
          (pl) => pl.product_line_id === resolvedProductLineId
        )
      ) {
        resolvedProductLineId =
          versionOpts.productLines.length === 1
            ? versionOpts.productLines[0].product_line_id
            : '';
      } else if (
        !resolvedProductLineId &&
        versionOpts.productLines.length === 1
      ) {
        resolvedProductLineId = versionOpts.productLines[0].product_line_id;
      }
      setSelectedProductLineId(resolvedProductLineId);

      // 3. 校验并自动匹配适用段位（stage）
      const lineOpts = getCascadingCatalogOptions({
        brandId: res.brand_id,
        subBrandId: resolvedSubBrandId || undefined,
        productLineId: resolvedProductLineId || undefined,
        includeDemo: false
      });
      let resolvedStage = res.stage || '';
      if (!resolvedStage && res.product_name) {
        const m = res.product_name.match(/(Pre段|[1-6]段|特医配方|全阶段)/i);
        if (m) {
          resolvedStage = m[1].replace(/^pre段$/i, 'Pre段');
        }
      }
      if (
        resolvedStage &&
        !lineOpts.stages.some((s) => s.stage === resolvedStage)
      ) {
        const fuzzyStage = lineOpts.stages.find(
          (s) =>
            s.stage.toLowerCase() === resolvedStage.toLowerCase() ||
            s.stage.includes(resolvedStage) ||
            resolvedStage.includes(s.stage)
        );
        resolvedStage = fuzzyStage ? fuzzyStage.stage : res.stage || '';
      }
      setSelectedStage(resolvedStage);

      if (res.sku_id) {
        setSelectedSkuId(res.sku_id);
      } else {
        setSelectedSkuId('');
      }
      setHomeHint(
        `✅ 条形码反查成功：已自动锁定【${res.brand_name}】${res.market_label ? `（${res.market_label}）` : ''}${res.product_name ? ` · ${res.product_name}` : ''}${resolvedStage ? ` · ${resolvedStage}` : ''}`
      );
    } else {
      // 未能匹配到具体品牌时，强制清除上一次残留的品牌/系列锁定状态，严防“张冠李戴”
      const hadPreviousSelection = Boolean(
        selectedBrandId ||
          selectedSubBrandId ||
          selectedProductLineId ||
          selectedStage ||
          selectedSkuId
      );
      clearLockedBrandSelection();
      setHomeHint(
        hadPreviousSelection
          ? `⚠️ 未能自动匹配条码 [${res.barcode}] 的具体奶粉品牌（仅识别出属【${res.market_label || '海外渠道'}】），已为您清空上一条产品的品牌与系列锁定，请在下方手动选择品牌。`
          : `⚠️ 条形码识别提示：条码 [${res.barcode}] 暂未匹配到具体品牌（仅识别出属【${res.market_label || '海外渠道'}】），请在下方手动选择具体品牌与系列。`
      );
    }
    setShowBarcodeModal(false);
    setTimeout(() => {
      const targetElem =
        document.getElementById('step-brand') ||
        document.getElementById('home-query-card');
      targetElem?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
  };

  // P1: 品牌专属罐底喷码图文指引
  const activeBatchGuide = useMemo(() => {
    const targetBrand = guideBrandId || selectedBrandId;
    return getBatchGuideForBrand(targetBrand);
  }, [guideBrandId, selectedBrandId]);

  // 清除所有目录筛选条件，恢复展示全部召回记录
  const handleClearCatalogFilters = () => {
    setSelectedBrandId('');
    setSelectedSubBrandId('');
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
    setLockedByBarcode(null);
    setBrandSearchKeyword('');
    setIsManualBrandMode(false);
    setManualBrandName('');
    setManualProductName('');
    setHomeBatchInput('');
    setHomeBestBeforeInput('');
    setHomeProdDateInput('');
    setSearchQuery('');
    setHomeHint(null);
    setOnlyShowSelectedBrandRecalls(false);
  };

  // 执行召回核验并进入结果页
  const runVerificationAndShowResult = async (
    queryInput: VerificationQueryInput,
    options?: {
      simulateSourceUnavailable?: boolean;
      simulateStaleData?: boolean;
    }
  ) => {
    setIsVerifying(true);
    const shouldUseDemo = false;

    try {
      const resp = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: {
            ...queryInput,
            includeDemoRecords: shouldUseDemo
          },
          includeDemoRecords: shouldUseDemo,
          simulateSourceUnavailable: options?.simulateSourceUnavailable,
          simulateStaleData: options?.simulateStaleData
        })
      });

      if (resp.ok) {
        const resultData = (await resp.json()) as VerificationResult;
        setVerificationResult(resultData);
        if (Array.isArray(resultData.coveredSources)) {
          setDataSources(resultData.coveredSources);
        }
      } else {
        const fallback = evaluateRecallCheck(
          queryInput,
          allAvailableRecords,
          dataSources,
          {
            simulateSourceUnavailable: options?.simulateSourceUnavailable,
            simulateStaleData: options?.simulateStaleData
          }
        );
        setVerificationResult(fallback);
      }
    } catch {
      const fallback = evaluateRecallCheck(
        queryInput,
        allAvailableRecords,
        dataSources,
        {
          simulateSourceUnavailable: options?.simulateSourceUnavailable,
          simulateStaleData: options?.simulateStaleData
        }
      );
      setVerificationResult(fallback);
    } finally {
      setIsVerifying(false);
      setCurrentPage('RESULT');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // 将结构化输入同步到组件状态
  const syncFieldsFromInput = (input: VerificationQueryInput) => {
    setBrand(input.brand || '');
    setProductName(input.productName || '');
    setAgeStage(input.ageStage || '');
    setManufacturer(input.manufacturer || '');
    setProductionDate(input.productionDate || '');
    setBestBeforeDate(input.bestBeforeDate || '');
    setBatchNumber(input.batchNumber || '');
    setPackageSize(input.packageSize || '');
    setProductType(input.productType || 'INFANT_FORMULA');
    setCountryOrMarket(input.countryOrMarket || 'CN');
  };

  // 根据当前渐进式目录选择构建查询输入
  const buildQueryInputFromCatalogSelection = (): VerificationQueryInput | null => {
    const selectedBrandNode: CatalogBrandNode | null =
      cascadingOptions.selectedBrand;

    if (isManualBrandMode && manualBrandName.trim()) {
      const cleanBrand = manualBrandName.trim();
      const cleanProd =
        manualProductName.trim() || `${cleanBrand}配方奶粉`;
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
  };

  // 页面 1（首页）：点击「查询召回记录」
  const handleHomeSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHomeHint(null);
    setOcrError(null);

    const trimmedSearch = searchQuery.trim();

    // 优先检查：如果顶部快速搜索框输入的是纯条形码（8~14位数字且已识别到商品）
    if (detectedSearchBarcode && detectedSearchBarcode.found) {
      let resolvedBarcode = detectedSearchBarcode;
      if (
        resolvedBarcode.source === 'PREFIX_RULES' &&
        !resolvedBarcode.brand_id &&
        resolvedBarcode.barcode.length >= 8
      ) {
        setIsRemoteBarcodeLoading(true);
        try {
          const resp = await fetch(
            `/api/barcode/lookup?code=${encodeURIComponent(resolvedBarcode.barcode)}`
          );
          if (resp.ok) {
            const remoteData = (await resp.json()) as BarcodeLookupResult;
            if (remoteData && remoteData.found) {
              resolvedBarcode = remoteData;
              setRemoteBarcodeCache((prev) => ({
                ...prev,
                [resolvedBarcode.barcode]: remoteData
              }));
            }
          }
        } catch {
          // 忽略网络异常，保留本地前缀推断结果
        } finally {
          setIsRemoteBarcodeLoading(false);
        }
      }

      handleApplyBarcodeResult(resolvedBarcode);
      // 若该条形码仅识别出国家/渠道前缀但未匹配到具体品牌，已清空旧品牌锁定并提示用户手动选择品牌，不直接发起模糊查询
      if (!resolvedBarcode.brand_id) {
        return;
      }
      const matchedBrandNode = allCatalogBrands.find(
        (b) => b.brand_id === resolvedBarcode.brand_id
      );
      const brandName =
        matchedBrandNode?.aliases[0] ||
        matchedBrandNode?.brand_name ||
        resolvedBarcode.brand_name;
      const isAdultBarcode =
        ['孕产妇配方', '中老年配方', '成人全脂', '成人脱脂'].includes(
          resolvedBarcode.stage || ''
        ) ||
        ['MATERNAL', 'ADULT_FAMILY', 'SENIOR_HEALTH'].includes(
          resolvedBarcode.matchedCatalogEntry?.target_group || ''
        );
      const queryInput: VerificationQueryInput = {
        brand: brandName,
        productName: resolvedBarcode.product_name,
        ageStage: resolvedBarcode.stage || '1段（0—6月龄）',
        manufacturer: matchedBrandNode?.manufacturer_name || '',
        productType:
          resolvedBarcode.stage === '特医配方'
            ? 'SPECIAL_MEDICAL'
            : isAdultBarcode
              ? 'ADULT_MILK_POWDER'
              : 'INFANT_FORMULA',
        countryOrMarket:
          resolvedBarcode.market === 'OTHER'
            ? 'CN'
            : resolvedBarcode.market,
        batchNumber: homeBatchInput.trim(),
        productionDate: homeProdDateInput.trim(),
        bestBeforeDate: homeBestBeforeInput.trim(),
        packageSize: resolvedBarcode.specification || '',
        brandId: resolvedBarcode.brand_id,
        subBrandId: resolvedBarcode.sub_brand_id || null,
        productLineId: resolvedBarcode.product_line_id || null,
        skuId: resolvedBarcode.sku_id || null,
        includeDemoRecords: false
      };
      syncFieldsFromInput(queryInput);
      await runVerificationAndShowResult(queryInput);
      return;
    }

    // 检查：如果用户在渐进式选择器中选择了品牌（或目录外手动输入了品牌）
    const catalogQueryInput = buildQueryInputFromCatalogSelection();
    if (catalogQueryInput && !trimmedSearch) {
      syncFieldsFromInput(catalogQueryInput);
      await runVerificationAndShowResult(catalogQueryInput);
      return;
    }

    // 如果用户在快速搜索框输入了文本（也可能同时选了品牌或输入了批次号）
    if (trimmedSearch) {
      const combinedQuery = [
        catalogQueryInput?.brand || '',
        trimmedSearch,
        homeBatchInput.trim()
      ]
        .filter(Boolean)
        .join(' ');

      const matchedBrandFromSearch = findCatalogBrandByExactOrAlias(
        trimmedSearch,
        allCatalogBrands
      );
      if (matchedBrandFromSearch && !selectedBrandId) {
        setSelectedBrandId(matchedBrandFromSearch.brand_id);
      }

      const parsed = parseUnifiedSearchQuery(
        combinedQuery,
        allAvailableRecords,
        false
      );

      if (homeProdDateInput.trim() && !parsed.input.productionDate) {
        parsed.input.productionDate = homeProdDateInput.trim();
      }
      if (homeBestBeforeInput.trim() && !parsed.input.bestBeforeDate) {
        parsed.input.bestBeforeDate = homeBestBeforeInput.trim();
      }
      if (matchedBrandFromSearch) {
        parsed.input.brandId = matchedBrandFromSearch.brand_id;
      }

      syncFieldsFromInput(parsed.input);

      if (parsed.needsConfirmation) {
        setConfirmReason(
          parsed.uncertaintyReason ||
            '请补充或确认奶粉品牌与产品名称，以便核对官方召回记录。'
        );
        setOcrWarnings([]);
        setCurrentPage('CONFIRM');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      await runVerificationAndShowResult(parsed.input);
      return;
    }

    // 如果只填了批次号但未选品牌也未填搜索词 -> 进入确认页提示补充品牌
    if (homeBatchInput.trim()) {
      const parsed = parseUnifiedSearchQuery(
        homeBatchInput.trim(),
        allAvailableRecords,
        false
      );
      syncFieldsFromInput(parsed.input);
      if (parsed.needsConfirmation) {
        setConfirmReason(
          parsed.uncertaintyReason ||
            '您输入了批次号，请补充奶粉品牌或产品名称后完成核查。'
        );
        setOcrWarnings([]);
        setCurrentPage('CONFIRM');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      await runVerificationAndShowResult(parsed.input);
      return;
    }

    setHomeHint(
      '请先选择奶粉品牌（或直接输入品牌/产品名称/批次号，或上传奶粉包装照片）。'
    );
  };

  // 将 OCR 识别结果填入状态，并进入确认页供用户核对或修改
  const handleOcrResultReceived = async (
    ocrData: OcrExtractionResult,
    sourceDescription: string
  ) => {
    const cleanVal = (v?: string) => (!v || v === '未能识别' ? '' : v.trim());

    const rawBrand = ocrData.fields.brand?.value?.trim() || '';
    const rawProduct = ocrData.fields.productName?.value?.trim() || '';
    const rawStage = ocrData.fields.ageStage?.value?.trim() || '';
    const rawMfg = ocrData.fields.manufacturer?.value?.trim() || '';
    const rawProdDate = ocrData.fields.productionDate?.value?.trim() || '';
    const rawBestBefore = ocrData.fields.bestBeforeDate?.value?.trim() || '';
    const rawBatch = ocrData.fields.batchNumber?.value?.trim() || '';
    const rawSize = cleanVal(ocrData.fields.packageSize?.value);
    const rawType = ocrData.fields.productType?.value || 'INFANT_FORMULA';
    const rawMarket = ocrData.fields.countryOrMarket?.value || 'CN';

    setBrand(rawBrand === '未能识别' ? '' : rawBrand);
    setProductName(rawProduct === '未能识别' ? '' : rawProduct);
    setAgeStage(rawStage === '未能识别' ? '' : rawStage);
    setManufacturer(rawMfg === '未能识别' ? '' : rawMfg);
    setProductionDate(rawProdDate === '未能识别' ? '' : rawProdDate);
    setBestBeforeDate(rawBestBefore === '未能识别' ? '' : rawBestBefore);
    setBatchNumber(rawBatch === '未能识别' ? '' : rawBatch);
    setPackageSize(rawSize);
    setProductType(rawType);
    setCountryOrMarket(rawMarket);

    // 若 OCR 识别出已知品牌，也同步联动首页品牌选择
    const matchedBrandNode = findCatalogBrandByExactOrAlias(
      rawBrand,
      allCatalogBrands
    );
    if (matchedBrandNode) {
      setSelectedBrandId(matchedBrandNode.brand_id);
    }

    const hasUncertainOrMissingKeyField =
      ocrData.overallConfidence !== 'HIGH' ||
      !rawBrand ||
      rawBrand === '未能识别' ||
      !rawProduct ||
      rawProduct === '未能识别' ||
      !rawBatch ||
      rawBatch === '未能识别' ||
      rawProdDate === '未能识别' ||
      ocrData.fields.batchNumber?.confidence === 'LOW';

    setOcrWarnings(ocrData.warnings || []);
    setConfirmReason(
      hasUncertainOrMissingKeyField
        ? `${sourceDescription}：部分关键信息（如罐底批次号或生产日期）需要您核对或补充。`
        : `${sourceDescription}：已自动识别以下产品与批次信息，请核对无误后点击「确认并查询」。`
    );

    setCurrentPage('CONFIRM');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 处理包装照片文件上传（用于确认页重新上传完整包装照片）
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError(null);
    setHomeHint(null);
    setCanBottomOcrSuccess(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setOcrError('仅支持上传 JPG、PNG 或 WebP 格式的奶粉包装照片。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setOcrError('照片大小不能超过 5MB。照片仅用于本次识别，不会保存。');
      return;
    }

    setIsOcrLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('读取照片失败'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '包装照片识别失败');
      }

      await handleOcrResultReceived(
        data as OcrExtractionResult,
        `已识别包装照片（${file.name}）`
      );
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : '无法识别该照片，请直接选择品牌或输入批次号查询。'
      );
    } finally {
      setIsOcrLoading(false);
      if (fileInputHomeRef.current) fileInputHomeRef.current.value = '';
      if (fileInputConfirmRef.current) fileInputConfirmRef.current.value = '';
    }
  };

  // 首页罐底喷码拍照/上传智能识别：直接回填「生产批次号」与「保质期/最佳食用期」输入框，无需跳离首页
  const handleCanBottomPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError(null);
    setHomeHint(null);
    setCanBottomOcrSuccess(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setOcrError('仅支持上传 JPG、PNG 或 WebP 格式的罐底喷码照片。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setOcrError('照片大小不能超过 5MB。照片仅用于本次识别，不会保存。');
      return;
    }

    setIsOcrLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('读取照片失败'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '罐底喷码识别失败');
      }

      const ocrData = data as OcrExtractionResult;
      const cleanVal = (v?: string) =>
        !v || v.trim() === '未能识别' ? '' : v.trim();

      const rawBatch = cleanVal(ocrData.fields.batchNumber?.value);
      const rawBestBefore = cleanVal(ocrData.fields.bestBeforeDate?.value);
      const rawProdDate = cleanVal(ocrData.fields.productionDate?.value);
      const rawBrand = cleanVal(ocrData.fields.brand?.value);
      const rawProduct = cleanVal(ocrData.fields.productName?.value);

      const extractedSummary: string[] = [];

      if (rawBatch) {
        setHomeBatchInput(rawBatch);
        setBatchNumber(rawBatch);
        extractedSummary.push(`批次号「${rawBatch}」`);
      }

      if (rawBestBefore) {
        setHomeBestBeforeInput(rawBestBefore);
        setBestBeforeDate(rawBestBefore);
        extractedSummary.push(`保质期「${rawBestBefore}」`);
      } else if (rawProdDate) {
        setHomeProdDateInput(rawProdDate);
        setProductionDate(rawProdDate);
        extractedSummary.push(`生产日期「${rawProdDate}」`);
      }

      if (rawProdDate && rawBestBefore) {
        setHomeProdDateInput(rawProdDate);
        setProductionDate(rawProdDate);
      }

      if (rawBrand) {
        const matchedBrandNode = findCatalogBrandByExactOrAlias(
          rawBrand,
          allCatalogBrands
        );
        if (matchedBrandNode && !selectedBrandId) {
          handleSelectBrand(matchedBrandNode.brand_id);
          extractedSummary.push(`品牌「${matchedBrandNode.brand_name.split(' ')[0]}」`);
        }
      }

      if (extractedSummary.length > 0) {
        setCanBottomOcrSuccess(
          `已从照片自动提取并填入：${extractedSummary.join('、')}。罐底点阵喷码易受反光影响（请注意核对 0与O、1与I、8与B），确认无误后点击下方「查询召回记录」。`
        );
      } else if (rawBrand || rawProduct) {
        if (!searchQuery.trim()) {
          setSearchQuery([rawBrand, rawProduct].filter(Boolean).join(' '));
        }
        setHomeHint(
          `已从照片识别出产品「${[rawBrand, rawProduct].filter(Boolean).join(' ')}」，但未检测到清晰的罐底批次号或保质期，请对准罐底喷码重拍或手动输入。`
        );
      } else {
        setOcrError(
          '未能从照片中清晰识别出罐底批次号或保质期，请对准罐底喷码重新拍摄，或直接手动输入。'
        );
      }
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : '无法识别该照片，请直接手动输入罐底批次号或保质期。'
      );
    } finally {
      setIsOcrLoading(false);
      if (fileInputHomeRef.current) fileInputHomeRef.current.value = '';
    }
  };

  // 处理条码弹窗拍照或上传条码图片识别
  const handleBarcodePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError(null);
    setIsOcrLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('读取照片失败'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '条码图片识别失败');
      }

      const ocrData = data as OcrExtractionResult;
      const rawBatch = ocrData.fields.batchNumber?.value || '';
      const rawText = ocrData.rawExtractedText || '';
      const barcodeMatch =
        rawText.match(/\b\d{8,14}\b/) ||
        (rawBatch.length >= 8 && rawBatch.length <= 14 ? [rawBatch] : null);

      if (barcodeMatch) {
        setBarcodeInput(barcodeMatch[0]);
      } else if (rawBatch && rawBatch !== '未能识别') {
        setHomeBatchInput(rawBatch);
      }
      if (ocrData.fields.brand?.value && ocrData.fields.brand?.value !== '未能识别') {
        const matchedBrand = findCatalogBrandByExactOrAlias(
          ocrData.fields.brand.value,
          allCatalogBrands
        );
        if (matchedBrand) {
          setSelectedBrandId(matchedBrand.brand_id);
        }
      }
      setHomeHint('已从照片中自动提取信息，请在弹窗中核对并点击应用。');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : '未能识别条码，请直接输入条码数字。');
    } finally {
      setIsOcrLoading(false);
      if (fileInputBarcodeRef.current) fileInputBarcodeRef.current.value = '';
    }
  };

  // 使用内置示例包装图进行 OCR 识别（全部采用真实权威品牌样本）
  const handleSampleOcr = async (
    samplePreset:
      | 'CLEAR_NARA_RECALL'
      | 'CN_APTAMIL_OVERSEAS_LABEL'
      | 'BLURRY_GERBER_LOT'
      | 'CN_FEIHE_NORMAL_LABEL',
    label: string
  ) => {
    setOcrError(null);
    setIsOcrLoading(true);
    try {
      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ samplePreset })
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '示例识别失败');
      }
      await handleOcrResultReceived(data as OcrExtractionResult, label);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : '示例识别失败');
    } finally {
      setIsOcrLoading(false);
    }
  };

  // 页面 2（产品信息确认）：点击「确认并查询」
  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBrand = brand.trim();
    const cleanProduct =
      productName.trim() || (cleanBrand ? `${cleanBrand}婴幼儿配方奶粉` : '');
    const cleanBatch =
      batchNumber.trim() === '未能识别' ? '' : batchNumber.trim();
    const cleanProdDate =
      productionDate.trim() === '未能识别' ? '' : productionDate.trim();
    const cleanBestBefore =
      bestBeforeDate.trim() === '未能识别' ? '' : bestBeforeDate.trim();

    const parsedFromBrand = cleanBrand
      ? parseUnifiedSearchQuery(
          `${cleanBrand} ${cleanProduct} ${cleanBatch}`.trim(),
          allAvailableRecords,
          includeDemoRecords
        )
      : null;

    const resolvedMarket =
      parsedFromBrand?.input.countryOrMarket || countryOrMarket || 'CN';

    const matchedBrandNode = findCatalogBrandByExactOrAlias(
      cleanBrand,
      allCatalogBrands
    );

    const queryInput: VerificationQueryInput = {
      brand: cleanBrand,
      productName: cleanProduct,
      ageStage: ageStage.trim(),
      manufacturer: manufacturer.trim(),
      productType,
      countryOrMarket: resolvedMarket,
      batchNumber: cleanBatch,
      productionDate: cleanProdDate,
      bestBeforeDate: cleanBestBefore,
      packageSize:
        packageSize.trim() || parsedFromBrand?.input.packageSize || '',
      brandId: matchedBrandNode?.brand_id,
      includeDemoRecords
    };

    await runVerificationAndShowResult(queryInput);
  };

  // 打开某条召回公告的「召回详情页」
  const handleOpenRecallDetail = (
    item: FilteredRecallItem,
    fromPage: AppPage = currentPage
  ) => {
    setSelectedRecallForDetail(item);
    setPreviousPageBeforeDetail(fromPage);
    setCurrentPage('RECALL_DETAIL');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 重新查询：返回首页
  const handleRestartQuery = () => {
    setSearchQuery('');
    setHomeHint(null);
    setOcrError(null);
    setCurrentPage('HOME');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 四级法定风险定性标签（严格遵循合规避坑指南与 UI v1.0 Tag 规范）
  const getStatutoryCategoryBadge = (category?: RecallStatutoryCategory) => {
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
  };

  // 结果页四类标准判读状态配置（严格采用 UI v1.0 规范的四态三元组：s-recall / s-review / s-clear / s-unknown）
  const getResultStatusPresentation = (result: VerificationResult) => {
    switch (result.status) {
      case 'FOUND_MATCH':
        return {
          stateVariant: 's-recall',
          badgeLabel: '命中召回',
          title: '发现召回记录（这一罐命中召回批号）',
          subtitle:
            '找到了与当前产品及批次匹配的官方召回公告。建议立即暂停喂食，拍照留存罐底喷码，并对照下方官方公告联系渠道退换。',
          icon: (
            <ShieldAlert
              className="w-5 h-5 text-[var(--recall-fg)] shrink-0"
              aria-hidden="true"
            />
          )
        };
      case 'POSSIBLE_MATCH':
        return {
          stateVariant: 's-review',
          badgeLabel: '待确认',
          title: '发现相关召回信息，请核对批次',
          subtitle: !result.rawInput.batchNumber
            ? '该品牌或产品存在相关召回记录，但您尚未提供具体批次号，当前无法确认您手中的奶粉是否在召回范围内。请对照罐底补充或核对批次号。'
            : '该品牌或产品存在相关召回或澄清公告，但因销售市场版本差异、包装规格差异或批次范围需进一步比对，请对照罐身信息与下方官方公告原文核实。',
          icon: (
            <AlertTriangle
              className="w-5 h-5 text-[var(--review-fg)] shrink-0"
              aria-hidden="true"
            />
          )
        };
      case 'NO_MATCH_FOUND':
        return {
          stateVariant: 's-clear',
          badgeLabel: '未命中',
          title: '暂未发现匹配的召回记录',
          subtitle:
            '在当前已查询的可用官方数据源中，未发现与该产品及批次匹配的召回记录。请注意：这不代表产品绝对安全，也不排除存在未收录的召回公告。',
          icon: (
            <CheckCircle2
              className="w-5 h-5 text-[var(--clear-fg)] shrink-0"
              aria-hidden="true"
            />
          )
        };
      case 'CHECK_INCOMPLETE':
      default:
        return {
          stateVariant: 's-unknown',
          badgeLabel: '无法核查',
          title: '暂时无法完成核查（未收录记录）',
          subtitle:
            '因缺少必要的品牌/产品信息、关键识别字段尚未确认，或目标官方数据源当前不可用/未完成最新更新，本次核查尚未完成（不能视为已通过安全核查）。',
          icon: (
            <AlertCircle
              className="w-5 h-5 text-[var(--unknown-fg)] shrink-0"
              aria-hidden="true"
            />
          )
        };
    }
  };

  // P1-3 & P2-1: 强制性食品安全免责与医疗健康指引合规专区（按 UI v1.0 规范设计，保持全部合规与官方追溯入口）
  const renderComplianceDisclaimerSection = () => {
    return (
      <section
        data-testid="compliance-disclaimer-section"
        className="spec-card !p-5 space-y-3.5 text-[13px] text-[var(--body-soft)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
          <div className="flex items-center gap-2 font-semibold text-[var(--ink)] text-[14px]">
            <ShieldCheck className="w-4 h-4 text-[var(--brand)] shrink-0" aria-hidden="true" />
            <span>法定合规声明 · 食品安全免责与医疗健康指引专区</span>
          </div>
          <button
            type="button"
            data-testid="toggle-compliance-details-btn"
            onClick={() => setIsComplianceExpanded((prev) => !prev)}
            className="spec-btn-link inline-flex items-center gap-1"
          >
            <span>{isComplianceExpanded ? '收起法定义务条款' : '展开合规声明详情'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${isComplianceExpanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* 核心三项法定警示 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
            <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-[var(--review-fg)] shrink-0" aria-hidden="true" />
              <span>未命中不代表确认绝对安全</span>
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              全球监管数据发布与同步存在客观时间差；本系统基于官方公开召回与抽检库比对，无法防范无证黑作坊灌装劣质原料假冒正品的违法行为，请务必通过官方授权正规渠道购买。
            </p>
          </div>

          <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
            <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--recall-fg)] shrink-0" aria-hidden="true" />
              <span>非医疗建议与急症就医指引</span>
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              本查询工具仅供食品安全核查参考，不可作为医疗护理决策依据。若婴幼儿食用任何奶粉后 30 分钟至 6 小时内出现呕吐、腹泻、腹部痉挛或异常嗜睡，请立即停喂并第一时间咨询医生。
            </p>
          </div>

          <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-1">
            <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" aria-hidden="true" />
              <span>市场监管总局新规过渡期提示</span>
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              依据国家市场监管总局《食品标识监督管理办法》（2027年3月16日正式实施），在此日期前生产的合法旧版包装产品可继续销售至保质期结束，请勿因新旧标签过渡产生误解。
            </p>
          </div>
        </div>

        {/* 官方权威追溯直达平台 (P2-1) */}
        <div className="p-3 rounded-[var(--r-control)] bg-[var(--surface-quiet)] border border-[var(--line)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <div className="font-semibold text-[12px] text-[var(--ink)] flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-[var(--brand)]" aria-hidden="true" />
              <span>国家级官方追溯与配方注册验证通道 (P2)</span>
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
              <strong className="text-[var(--ink)]">1. 法定定性分级原则：</strong>本系统严格遵循我国《食品安全法》与《食品召回管理办法》，客观区分“企业预防性自愿回收”、“监督抽检不合格 / 二三级召回”、“海关口岸未准入境”与“监管一级召回 / 司法查处假冒伪劣”，严禁使用非法定词汇主观贬损商品商誉。
            </p>
            <p>
              <strong className="text-[var(--ink)]">2. 存证与数据源溯源声明：</strong>本工具所有召回公告与抽检数据均来自国家市场监督管理总局、海关总署、香港食物安全中心、美国 openFDA、英国 FSA 及各品牌中国大陆官方网站。每条记录均提供原始公告超链接与存证时间戳。
            </p>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] font-sans antialiased relative">
      {/* =================================================================== */}
      {/* P1 模态弹窗：条形码 (GTIN) 识别与品牌自动锁定（采用 UI v1.0 .spec-overlay / .spec-sheet） */}
      {/* =================================================================== */}
      {showBarcodeModal && (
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
              <label
                htmlFor="barcode-modal-input"
                className="spec-field-label"
              >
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
                {[
                  { label: '美素佳儿皇家 3段', code: '8716200278775' },
                  { label: '贝拉米有机 3段', code: '9332045000198' },
                  { label: '德国爱他美 1段', code: '4008976022320' },
                  { label: 'a2美版白金 900g', code: '813267020335' },
                  { label: '飞鹤星飞帆 1段', code: '6922711021811' },
                  { label: '伊利金领冠珍护', code: '6907992633640' }
                ].map((item) => (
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
      )}

      {/* =================================================================== */}
      {/* P1 模态弹窗：品牌专属罐底/包装喷码与保质期图文指引（采用 UI v1.0 .spec-overlay / .spec-sheet） */}
      {/* =================================================================== */}
      {showBatchGuideModal && (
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
                {[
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
                ].map((b) => {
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
                <span className="truncate max-w-[60%]">{activeBatchGuide.location_summary}</span>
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
                日期格式说明：{activeBatchGuide.date_format_desc}（{activeBatchGuide.date_format_example}）
              </div>
            </div>

            {/* 形近字避坑警示 */}
            <div className="spec-banner b-imported space-y-1">
              <div className="font-semibold text-[12px]">
                形近字避坑提醒
              </div>
              <p className="text-[12px]">{activeBatchGuide.lookalike_warning}</p>
            </div>

            {/* 官方一物一码追溯提示 */}
            <div className="spec-banner b-unknown space-y-1">
              <div className="font-semibold text-[12px]">
                官方溯源验证指引
              </div>
              <p className="text-[12px]">{activeBatchGuide.trace_hint}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowBatchGuideModal(false);
                  fileInputHomeRef.current?.click();
                }}
                className="spec-btn-secondary inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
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
      )}
      {/* =================================================================== */}
      {/* 页面 1：首页 (HOME) — UI v1.0 规范单栏窄容器（720px）+ 渐进式级联胶囊 + 已收录召回公告 */}
      {/* =================================================================== */}
      {currentPage === 'HOME' && (
        <main
          data-testid="page-home"
          className="spec-page flex-1 space-y-5"
        >
          {/* 1. 顶部 Kicker + 主标题 + 导语（严格对齐 UI v1.0 截图 1） */}
          <header>
            <div className="spec-kicker">婴幼儿配方奶粉 · 召回自查</div>
            <h1 className="spec-h1">手上的奶粉，在召回名单里吗</h1>
            <p className="spec-lede">
              依次选品牌、版本、系列和段位，填罐底批号（看不清就填保质期），对照已公开的召回公告查一次。查不到不等于安全，页面会明确告诉你这次查询覆盖了什么。
            </p>
          </header>

          {/* 2. 核心查询主卡片（.spec-card） */}
          <section
            id="home-query-card"
            data-testid="home-query-card"
            className="spec-card"
          >
            <form
              onSubmit={handleHomeSearchSubmit}
              className="space-y-4"
              noValidate
            >
              {/* 第一步：品牌（搜索/条码复合输入框 + 品牌胶囊） */}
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
                          const trimmed = val.trim();
                          const digitsOnly = trimmed.replace(/\D/g, '');
                          const isBarcodeInput =
                            digitsOnly.length >= 8 &&
                            digitsOnly.length <= 14 &&
                            (trimmed === digitsOnly ||
                              /^\d[\d\s-]+\d$/.test(trimmed));
                          setBrandSearchKeyword(isBarcodeInput ? '' : val);
                          if (
                            lockedByBarcode &&
                            isBarcodeInput &&
                            digitsOnly !== lockedByBarcode
                          ) {
                            clearLockedBrandSelection();
                          }
                          if (homeHint) setHomeHint(null);
                        }}
                        placeholder={`搜品牌、拼音或条形码（共 ${allCatalogBrands.length} 个品牌）`}
                        className="spec-input !pr-24"
                      />
                      <div className="absolute right-2 flex items-center gap-1">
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
                            className="p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="barcode-scan-entry-btn"
                          onClick={() => setShowBarcodeModal(true)}
                          title="扫码 / 条形码反查"
                          aria-label="扫码 / 条形码反查"
                          className="spec-btn-inline-action"
                        >
                          <Barcode className="w-3.5 h-3.5 shrink-0 text-[var(--brand)]" aria-hidden="true" />
                          <span>扫码</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 智能条形码识别横幅（严格遵循 UI v1.0 .spec-banner b-verified / b-imported / b-unknown 规范） */}
                  {detectedSearchBarcode && detectedSearchBarcode.found && (
                    <div
                      data-testid="search-barcode-detected-banner"
                      className={`spec-banner flex flex-wrap items-center justify-between gap-2 ${
                        detectedSearchBarcode.brand_id
                          ? detectedSearchBarcode.stage
                            ? 'b-verified'
                            : 'b-imported'
                          : 'b-unknown'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Barcode className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {detectedSearchBarcode.brand_id ? (
                            <>
                              智能识别条形码：
                              <strong>{detectedSearchBarcode.brand_name}</strong>
                              （{detectedSearchBarcode.market_label}）
                              {detectedSearchBarcode.product_name}
                            </>
                          ) : isRemoteBarcodeLoading ||
                            (detectedSearchBarcode.source === 'PREFIX_RULES' &&
                              !remoteBarcodeCache[detectedSearchBarcode.barcode]) ? (
                            <>
                              正在并发检索条形码{' '}
                              <strong>{detectedSearchBarcode.barcode}</strong>...
                            </>
                          ) : (
                            <>
                              条码 <strong>{detectedSearchBarcode.barcode}</strong>{' '}
                              暂未匹配到具体品牌（属【
                              {detectedSearchBarcode.market_label}
                              】），请手动选择品牌
                            </>
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!detectedSearchBarcode.brand_id && (
                          <>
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
                            <a
                              href={`https://barcode-list.com/barcode/EN/Search.htm?barcode=${encodeURIComponent(
                                detectedSearchBarcode.barcode
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="spec-tag spec-tag-slate hover:opacity-80"
                            >
                              Barcode-List ↗
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          data-testid="apply-detected-barcode-btn"
                          onClick={() => handleApplyBarcodeResult(detectedSearchBarcode)}
                          className="spec-btn-primary !py-1 !px-2.5 !text-[12px]"
                        >
                          {detectedSearchBarcode.brand_id
                            ? '一键应用并锁定'
                            : '清空旧锁定并手动选品牌'}
                        </button>
                      </div>
                    </div>
                  )}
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
                        const compactBrands = COMPACT_BRAND_IDS.map((id) =>
                          allCatalogBrands.find((b) => b.brand_id === id)
                        ).filter((b): b is CatalogBrandNode => Boolean(b));

                        const visibleBrands = brandSearchKeyword.trim()
                          ? searchedBrands
                          : showAllBrands
                            ? allCatalogBrands
                            : (() => {
                                const base = [...compactBrands];
                                if (
                                  selectedBrandId &&
                                  !base.some((b) => b.brand_id === selectedBrandId)
                                ) {
                                  const sel = allCatalogBrands.find(
                                    (b) => b.brand_id === selectedBrandId
                                  );
                                  if (sel) base.push(sel);
                                }
                                return base;
                              })();

                        return visibleBrands.map((b) => {
                          const isSelected =
                            selectedBrandId === b.brand_id && !isManualBrandMode;
                          const shortLabel = b.aliases[0] || b.brand_name;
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
                              }`}
                            >
                              <span>{shortLabel}</span>
                            </button>
                          );
                        });
                      })()}

                      <button
                        type="button"
                        data-testid="manual-brand-mode-btn"
                        onClick={() =>
                          handleSelectBrand(
                            isManualBrandMode ? '' : '__MANUAL__'
                          )
                        }
                        className={`spec-chip ${
                          isManualBrandMode ? 'is-active' : 'is-muted'
                        }`}
                      >
                        + 其他品牌
                      </button>

                      {!brandSearchKeyword.trim() && (
                        <button
                          type="button"
                          data-testid="toggle-all-brands-btn"
                          aria-expanded={showAllBrands}
                          onClick={() => setShowAllBrands((prev) => !prev)}
                          className="spec-chip is-muted inline-flex items-center"
                        >
                          <span>{showAllBrands ? '收起品牌' : '全部品牌'}</span>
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

                    {/* 目录外手动输入品牌与产品名 */}
                    {isManualBrandMode && (
                      <div
                        data-testid="manual-brand-inputs"
                        className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] grid grid-cols-1 sm:grid-cols-2 gap-3"
                      >
                        <div>
                          <label
                            htmlFor="manual-brand-input"
                            className="spec-field-label"
                          >
                            手动输入品牌名称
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
                            placeholder="如：白金版 1段 / 星飞帆"
                            className="spec-input"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 渐进式级联展开：版本 -> 系列 -> 段位（均采用 .spec-chip 胶囊） */}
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
                          onChange={(e) =>
                            handleSelectProductLine(e.target.value)
                          }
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
                          <span className="spec-field-label !mb-0">
                            段位
                          </span>
                          {(() => {
                            const activePl = cascadingOptions.productLines.find(
                              (pl) => pl.product_line_id === selectedProductLineId
                            );
                            const isAdultOrMaternal =
                              (activePl?.target_group &&
                                ['MATERNAL', 'SENIOR_HEALTH', 'ADULT_FAMILY', 'CHILD_GROWTH'].includes(
                                  activePl.target_group
                                )) ||
                              ['孕产妇配方', '儿童成长', '成人全脂', '成人脱脂', '中老年配方'].includes(
                                selectedStage
                              ) ||
                              (cascadingOptions.selectedBrand?.target_groups &&
                                cascadingOptions.selectedBrand.target_groups.every((tg) =>
                                  ['MATERNAL', 'SENIOR_HEALTH', 'ADULT_FAMILY', 'CHILD_GROWTH'].includes(tg)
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
                                <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{stdLabel} · 与婴配粉召回独立隔离核验</span>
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

              {/* 罐底批号 + 保质期（选填）上下两行排布 + 淡色小字说明 */}
              <div className="pt-1 space-y-2.5">
                <div className="grid grid-cols-1 gap-3.5 w-full">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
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
                        className="spec-btn-link"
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
                        }}
                        placeholder="例：251261P2、525411423B"
                        className="spec-input spec-input-mono !pr-24 !text-[var(--ink)] placeholder:!text-[var(--placeholder)]"
                      />

                      <div className="absolute right-2 flex items-center gap-1">
                        {homeBatchInput && (
                          <button
                            type="button"
                            onClick={() => {
                              setHomeBatchInput('');
                              if (canBottomOcrSuccess) setCanBottomOcrSuccess(null);
                            }}
                            aria-label="清空批次号"
                            className="p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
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
                          onClick={() => fileInputHomeRef.current?.click()}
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
                    <div className="flex items-center justify-between mb-1.5">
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
                      <div className="absolute right-2.5 flex items-center gap-1">
                        {homeBestBeforeInput && (
                          <button
                            type="button"
                            onClick={() => {
                              setHomeBestBeforeInput('');
                              if (canBottomOcrSuccess) setCanBottomOcrSuccess(null);
                            }}
                            aria-label="清空保质期"
                            className="p-1 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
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
                          className="p-1.5 rounded-[var(--radius-xs)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                        >
                          <Calendar className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* 保质期日历选择浮层 */}
                    {showExpiryCalendarPopover && (
                      <div
                        data-testid="home-best-before-calendar-popover"
                        className="mt-2 p-3.5 rounded-[var(--radius-lg)] bg-[var(--card)] border border-[var(--line-strong)] shadow-lg space-y-3 z-30"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label="选择年份"
                              data-testid="calendar-year-select"
                              value={calendarYear}
                              onChange={(e) =>
                                setCalendarYear(Number(e.target.value))
                              }
                              className="px-2 py-1 text-[13px] font-medium rounded-[var(--radius-xs)] border border-[var(--line)] bg-[var(--surface-sunken)] text-[var(--ink)] cursor-pointer"
                            >
                              {Array.from(
                                { length: 11 },
                                (_, idx) => 2021 + idx
                              ).map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr} 年
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="选择月份"
                              data-testid="calendar-month-select"
                              value={calendarMonth}
                              onChange={(e) =>
                                setCalendarMonth(Number(e.target.value))
                              }
                              className="px-2 py-1 text-[13px] font-medium rounded-[var(--radius-xs)] border border-[var(--line)] bg-[var(--surface-sunken)] text-[var(--ink)] cursor-pointer"
                            >
                              {Array.from({ length: 12 }, (_, idx) => idx + 1).map(
                                (mo) => (
                                  <option key={mo} value={mo}>
                                    {mo} 月
                                  </option>
                                )
                              )}
                            </select>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="上个月"
                              onClick={() => {
                                if (calendarMonth === 1) {
                                  setCalendarYear((y) => Math.max(2021, y - 1));
                                  setCalendarMonth(12);
                                } else {
                                  setCalendarMonth((m) => m - 1);
                                }
                              }}
                              className="p-1 rounded-[var(--radius-xs)] border border-[var(--line)] hover:bg-[var(--surface-hover)] text-[var(--ink)] cursor-pointer"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="下个月"
                              onClick={() => {
                                if (calendarMonth === 12) {
                                  setCalendarYear((y) => Math.min(2031, y + 1));
                                  setCalendarMonth(1);
                                } else {
                                  setCalendarMonth((m) => m + 1);
                                }
                              }}
                              className="p-1 rounded-[var(--radius-xs)] border border-[var(--line)] hover:bg-[var(--surface-hover)] text-[var(--ink)] cursor-pointer"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--muted)] font-medium">
                          {['日', '一', '二', '三', '四', '五', '六'].map((d) => (
                            <span key={d} className="py-1">
                              {d}
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                          {(() => {
                            const firstDayWeekday = new Date(
                              calendarYear,
                              calendarMonth - 1,
                              1
                            ).getDay();
                            const daysInMonth = new Date(
                              calendarYear,
                              calendarMonth,
                              0
                            ).getDate();
                            const cells: React.ReactNode[] = [];
                            for (let i = 0; i < firstDayWeekday; i++) {
                              cells.push(<span key={`empty-${i}`} />);
                            }
                            for (let d = 1; d <= daysInMonth; d++) {
                              const formatted = `${calendarYear}-${String(
                                calendarMonth
                              ).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                              const isSelected =
                                homeBestBeforeInput.trim() === formatted;
                              cells.push(
                                <button
                                  key={d}
                                  type="button"
                                  data-testid={`calendar-day-${d}`}
                                  onClick={() => {
                                    setHomeBestBeforeInput(formatted);
                                    if (homeHint) setHomeHint(null);
                                    setShowExpiryCalendarPopover(false);
                                  }}
                                  className={`py-1.5 text-[13px] tabular-nums rounded-[var(--radius-xs)] transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-[var(--brand)] text-[var(--on-brand)] font-semibold'
                                      : 'text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            }
                            return cells;
                          })()}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[var(--line)] text-[12px]">
                          <button
                            type="button"
                            onClick={() => {
                              setHomeBestBeforeInput('');
                              setShowExpiryCalendarPopover(false);
                            }}
                            className="spec-btn-link !text-[12px] !text-[var(--muted)] hover:!text-[var(--ink)]"
                          >
                            清空日期
                          </button>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              data-testid="calendar-today-btn"
                              onClick={() => {
                                const today = '2026-11-04';
                                setHomeBestBeforeInput(today);
                                setShowExpiryCalendarPopover(false);
                              }}
                              className="spec-btn-link !text-[12px]"
                            >
                              今天
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowExpiryCalendarPopover(false)}
                              className="spec-btn-link !text-[12px] !text-[var(--body-soft)]"
                            >
                              收起
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <p
                  data-testid="batch-expiry-helper-note"
                  className="spec-field-note text-[12px] text-[var(--placeholder)] leading-[1.55]"
                >
                  两项至少填一项。批号印在罐底喷码里，能定位到具体这一罐；保质期只在公告按日期召回时才起作用。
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

              {/* 主操作 CTA 按钮（.spec-btn-primary） */}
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
                      : '查询是否在召回名单'}
                </span>
              </button>
            </form>
          </section>

          {/* 3. 已收录的召回公告卡片（默认全显，支持手动“只看该品牌”与“清除筛选”） */}
          <section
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
                      className="spec-chip !min-h-[26px] !py-0.5 !px-2.5 !text-[12px]"
                    >
                      <Filter className="w-3 h-3" aria-hidden="true" />
                      <span>
                        只看「{currentSelectedBrandShortLabel}」({brandFilteredRecallItems.length})
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="clear-recall-filter-btn"
                      onClick={() => setOnlyShowSelectedBrandRecalls(false)}
                      className="spec-chip !min-h-[26px] !py-0.5 !px-2.5 !text-[12px]"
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
                共 {filteredLatestRecallItems.length} 条 · 涉及 {distinctBrandsCount} 个品牌 · 数据截止 {latestDataCutoffDate}
              </div>
            </div>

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
                  <div key={idx} data-testid="recall-card-skeleton" className="flex gap-4 py-3 border-t border-[var(--line)]">
                    <div className="h-4 w-12 bg-[var(--surface-sunken)] rounded" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-2/3 bg-[var(--surface-sunken)] rounded" />
                      <div className="h-3.5 w-1/3 bg-[var(--surface-sunken)] rounded" />
                      <div className="h-10 w-full bg-[var(--surface-sunken)] rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : displayedLatestRecallItems.length === 0 ? (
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
                {groupedRecallsByYear.map((group) => (
                  <div key={group.year} className="space-y-1">
                    {/* 年份组行：2026 年  26 条 + 1px 横向贯穿分割线 */}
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
                        const rawDate = rec.announcement_date || rec.source_published_at;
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
                              <p className="spec-feed-narrative">
                                {narrativeText}
                              </p>
                            </div>

                            {/* 第 3 列：外链箭头 ↗ */}
                            <a
                              href={getHumanReadableOfficialUrl(rec)}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="card-official-link"
                              onClick={(e) => {
                                e.stopPropagation();
                              }}
                              className="spec-feed-go"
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
            {filteredLatestRecallItems.length > DEFAULT_LATEST_RECALLS_LIMIT && (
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

          {/* 4. 法定合规声明与国家级追溯通道专区 */}
          {renderComplianceDisclaimerSection()}

          {/* 5. 页面底部说明 */}
          <footer className="pt-1 text-center">
            <p
              data-testid="home-disclaimer-line"
              className="text-[12px] text-[var(--muted)]"
            >
              信息仅供召回记录核查参考，不构成产品安全保证。
            </p>
          </footer>
        </main>
      )}

      {/* =================================================================== */}
      {/* 召回详情页 (RECALL_DETAIL) — UI v1.0 单栏窄容器 + 完整官方公告结构 */}
      {/* =================================================================== */}
      {currentPage === 'RECALL_DETAIL' && selectedRecallForDetail && (
        <main
          data-testid="page-recall-detail"
          className="spec-page flex-1 space-y-4"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              data-testid="detail-back-btn"
              onClick={() => setCurrentPage(previousPageBeforeDetail)}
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

          {(() => {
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
              rec.affected_batch_numbers &&
              rec.affected_batch_numbers.length > 0
                ? rec.affected_batch_numbers.join('、')
                : '公告未明确';
            const reasonText = rec.recall_reason?.trim() || '公告未明确';
            const scopeText =
              rec.recall_scope?.trim() ||
              rec.recall_scope_description?.trim() ||
              '公告未明确';
            const consumerAdviceText =
              rec.official_consumer_instructions?.trim() || '公告未明确';
            const collectedAtText =
              rec.collected_at || rec.last_checked_at
                ? (rec.collected_at || rec.last_checked_at)
                    .slice(0, 19)
                    .replace('T', ' ') + ' UTC'
                : '公告未明确';

            return (
              <section className="spec-card space-y-4">
                <header className="space-y-2 border-b border-[var(--line)] pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="spec-tag spec-tag-green">
                      {getUnifiedChineseBrandName(rec.product_brand)}
                    </span>
                    {(() => {
                      const catBadge = getStatutoryCategoryBadge(
                        rec.statutory_category
                      );
                      return (
                        <span
                          data-testid="detail-statutory-category-badge"
                          className={catBadge.className}
                        >
                          {catBadge.label}
                        </span>
                      );
                    })()}
                    {rec.is_demo_record && (
                      <span className="spec-tag spec-tag-amber">
                        DEMO 演示数据（非真实召回）
                      </span>
                    )}
                    {selectedRecallForDetail.scopeNeedsVerification && (
                      <span className="spec-tag spec-tag-amber">
                        产品范围待核实
                      </span>
                    )}
                  </div>
                  <h1
                    data-testid="detail-product-title"
                    className="text-[19px] font-semibold text-[var(--ink)] leading-snug"
                  >
                    {getRecallCleanTitle(rec) || rec.recall_title || rec.original_title || prodName}
                  </h1>
                  <p className="text-[12px] text-[var(--muted)] tabular-nums">
                    发布机构：{rec.source_name || '公告未明确'}（公告编号：
                    {rec.recall_id}）
                  </p>
                </header>

                <dl className="space-y-3 text-[13px]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
                      <dt className="text-[12px] text-[var(--muted)] mb-1">
                        产品名称
                      </dt>
                      <dd
                        data-testid="detail-product-name"
                        className="font-semibold text-[var(--ink)]"
                      >
                        {prodName}
                      </dd>
                    </div>

                    <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
                      <dt className="text-[12px] text-[var(--muted)] mb-1">
                        召回企业
                      </dt>
                      <dd
                        data-testid="detail-manufacturer"
                        className="font-semibold text-[var(--ink)]"
                      >
                        {mfgName}
                      </dd>
                    </div>

                    <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
                      <dt className="text-[12px] text-[var(--muted)] mb-1">
                        发布日期
                      </dt>
                      <dd
                        data-testid="detail-announcement-date"
                        className="font-mono font-semibold text-[var(--ink)] tabular-nums"
                      >
                        {pubDate}
                      </dd>
                    </div>

                    <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]">
                      <dt className="text-[12px] text-[var(--muted)] mb-1">
                        数据采集时间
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
                            <span>查看监管机构官网网页公告 ({getHumanReadableOfficialUrl(rec)})</span>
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
                        <span data-testid="detail-official-url">
                          公告未明确
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                {/* 底部快捷动作：核查我家同款奶粉批次 */}
                <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    data-testid="detail-check-this-product-btn"
                    onClick={() => {
                      setBrand(rec.product_brand.split('/')[0].trim());
                      setProductName(rec.product_name_zh || rec.product_name);
                      setAgeStage(
                        rec.formula_category_and_stage ||
                          (rec.affected_stages && rec.affected_stages[0]) ||
                          '1段（0—6月龄）'
                      );
                      setManufacturer(rec.manufacturer_name || '');
                      setPackageSize(rec.package_size.split('/')[0].trim());
                      setCountryOrMarket(rec.country_or_market || 'CN');
                      setBatchNumber('');
                      setConfirmReason(
                        `已带入「${rec.product_name_zh || rec.product_name}」，请输入您手中奶粉罐底的批次号进行精确比对。`
                      );
                      setCurrentPage('CONFIRM');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="spec-btn-primary !py-2.5 !px-4 !text-[13px] inline-flex items-center justify-center gap-1.5"
                  >
                    <Package className="w-4 h-4" aria-hidden="true" />
                    <span>核查我家同款奶粉批次</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentPage(previousPageBeforeDetail)}
                    className="spec-btn-secondary"
                  >
                    <span>返回列表</span>
                  </button>
                </div>
              </section>
            );
          })()}
        </main>
      )}

      {/* =================================================================== */}
      {/* 页面 2：产品信息确认 (CONFIRM) — UI v1.0 单栏窄容器 + 表单卡片 */}
      {/* =================================================================== */}
      {currentPage === 'CONFIRM' && (
        <main
          data-testid="page-confirm"
          className="spec-page flex-1 space-y-4"
        >
          {/* 顶部返回导航 */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setCurrentPage(verificationResult ? 'RESULT' : 'HOME')
              }
              className="spec-btn-secondary !py-1.5 !px-3 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{verificationResult ? '返回查询结果' : '返回首页'}</span>
            </button>

            <div>
              <input
                ref={fileInputConfirmRef}
                id="confirm-photo-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={isOcrLoading || isVerifying}
                onChange={handlePhotoUpload}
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
                  <Camera className="w-3.5 h-3.5 text-[var(--brand)]" aria-hidden="true" />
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

            {/* 示例包装快速填入 */}
            <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--muted)]">
                快速载入包装识别样本：
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="sample-ocr-hit"
                  onClick={() =>
                    handleSampleOcr(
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
                    handleSampleOcr(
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
                    handleSampleOcr(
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
                    handleSampleOcr(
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

            {/* 7 个识别字段确认表单 */}
            <form
              onSubmit={handleConfirmSubmit}
              className="space-y-4"
              noValidate
            >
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
                      <label
                        htmlFor="confirm-brand"
                        className="spec-field-label"
                      >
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
                      <label
                        htmlFor="confirm-product"
                        className="spec-field-label"
                      >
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
                      <label
                        htmlFor="confirm-batch"
                        className="spec-field-label"
                      >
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
                      <label
                        htmlFor="confirm-stage"
                        className="spec-field-label"
                      >
                        婴幼儿配方段数
                      </label>
                      <input
                        id="confirm-stage"
                        data-testid="confirm-stage"
                        type="text"
                        value={ageStage}
                        onChange={(e) => setAgeStage(e.target.value)}
                        placeholder="如：1段（0—6月龄）"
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
      )}

      {/* =================================================================== */}
      {/* 页面 3：召回查询结果 (RESULT) — 严格遵循 UI v1.0 四态判读面板 (.spec-result) */}
      {/* =================================================================== */}
      {currentPage === 'RESULT' && verificationResult && (
        <main
          data-testid="page-result"
          className="spec-page flex-1 space-y-4"
        >
          {/* 顶部轻量导航 */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleRestartQuery}
              className="spec-btn-secondary !py-1.5 !px-3 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>返回首页</span>
            </button>
            <span className="spec-kicker !mb-0">
              婴幼儿配方奶粉 · 召回自查结果
            </span>
          </div>

          {/* =============================================================== */}
          {/* 第一层：查询结论（UI v1.0 四种判读状态面板 .spec-result s-recall / s-review / s-clear / s-unknown） */}
          {/* =============================================================== */}
          {(() => {
            const statusUI = getResultStatusPresentation(verificationResult);
            const primaryMatch = verificationResult.matchedRecords[0]?.record;

            return (
              <section
                data-testid="result-conclusion-card"
                data-status={verificationResult.status}
                className={`spec-result ${statusUI.stateVariant}`}
              >
                <div className="spec-result-head">
                  <span className="spec-badge">{statusUI.badgeLabel}</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1
                      data-testid="result-status-title"
                      className="spec-result-title"
                    >
                      {statusUI.title}
                    </h1>
                    {primaryMatch?.is_demo_record && (
                      <span className="spec-tag spec-tag-amber">
                        DEMO 演示样本数据
                      </span>
                    )}
                  </div>
                </div>

                <p className="spec-result-summary">{statusUI.subtitle}</p>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span
                    data-testid="regulatory-proof-snapshot-badge"
                    className="spec-tag spec-tag-slate inline-flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>官方证据链快照已核验（存证时间：{verificationResult.checkedAt.slice(0, 10)}）</span>
                  </span>
                </div>

                {/* 状态 1（发现召回记录）：命中公告卡片 .spec-result-subpanel */}
                {verificationResult.status === 'FOUND_MATCH' &&
                  primaryMatch && (
                    <div className="spec-result-subpanel space-y-2">
                      <div>
                        <span className="font-semibold">受影响批次：</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {primaryMatch.affected_batch_numbers.join('、')}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold">召回原因：</span>
                        <span>{primaryMatch.recall_reason}</span>
                      </div>
                      <div>
                        <span className="font-semibold">建议操作：</span>
                        <span>
                          {primaryMatch.official_consumer_instructions}
                        </span>
                      </div>
                      {primaryMatch.official_hotline && (
                        <div
                          data-testid="conclusion-official-hotline"
                          className="flex items-center gap-1.5 font-semibold text-[var(--recall-fg)]"
                        >
                          <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>官方退换货与客服专线：{primaryMatch.official_hotline}</span>
                        </div>
                      )}
                      <div className="pt-1 flex flex-wrap items-center gap-4">
                        <a
                          href={primaryMatch.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="conclusion-official-link"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--recall-fg)] underline hover:opacity-80"
                        >
                          <span>
                            查看官方召回公告原文（{primaryMatch.source_name}）
                          </span>
                          <ExternalLink
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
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
                          className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] underline cursor-pointer"
                        >
                          <span>查看公告完整详情</span>
                          <ChevronRight
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                  )}

                {/* 状态 2（发现相关召回信息，请核对批次） */}
                {verificationResult.status === 'POSSIBLE_MATCH' && (
                  <div className="mt-3 space-y-2.5 text-[13px]">
                    {verificationResult.crossChannelBatchWarning && (
                      <div
                        data-testid="cross-channel-warning-banner"
                        className="spec-result-subpanel space-y-1"
                      >
                        <div className="font-semibold flex items-center gap-1.5 text-[var(--review-fg)]">
                          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>跨渠道同名/同品牌批次碰撞强拦截</span>
                        </div>
                        <p className="leading-relaxed">
                          {verificationResult.crossChannelBatchWarning}
                        </p>
                      </div>
                    )}

                    {verificationResult.lookalikeBatchWarning && (
                      <div
                        data-testid="lookalike-warning-banner"
                        className="spec-result-subpanel space-y-1 !border-[var(--recall-line)]"
                      >
                        <div className="font-semibold flex items-center gap-1.5 text-[var(--recall-fg)]">
                          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>罐底点阵喷码形近字疑似命中预警（0↔O / 1↔I / 2↔Z）</span>
                        </div>
                        <p className="leading-relaxed">
                          {verificationResult.lookalikeBatchWarning}
                        </p>
                      </div>
                    )}

                    {verificationResult.dateWindowPromptWarning && (
                      <div
                        data-testid="date-window-warning-banner"
                        className="spec-result-subpanel space-y-1"
                      >
                        <div className="font-semibold text-[var(--review-fg)]">
                          需补充保质期 / 最佳食用期（Best Before Date）完成时间窗核验
                        </div>
                        <p className="leading-relaxed">
                          {verificationResult.dateWindowPromptWarning}
                        </p>
                      </div>
                    )}

                    <div className="spec-result-subpanel space-y-1.5">
                      <div className="font-semibold text-[var(--ink)]">
                        需要您进一步核对的内容：
                      </div>
                      <ul className="list-disc list-inside space-y-1">
                        {verificationResult.whyExplanation
                          .slice(0, 3)
                          .map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                      </ul>
                    </div>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setCurrentPage('CONFIRM')}
                        className="spec-btn-primary !py-2 !px-4 !text-[13px] inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>补充或修改批次 / 保质期信息</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 状态 3（暂未发现匹配的召回记录）：免责声明条 .spec-result-disclaimer */}
                {verificationResult.status === 'NO_MATCH_FOUND' && (
                  <div className="spec-result-disclaimer">
                    重要说明：未命中只代表不在本页已收录的公开召回名单里，不等于品质安全承诺。如婴幼儿饮用后出现任何不适，请立即停止喂食并就医。
                  </div>
                )}

                {/* 状态 4（暂时无法完成核查）：中性灰阶展示原因 */}
                {verificationResult.status === 'CHECK_INCOMPLETE' && (
                  <div className="mt-3 space-y-2.5">
                    <div className="spec-result-subpanel space-y-1">
                      <div className="font-semibold text-[var(--ink)]">未完成核查原因：</div>
                      {verificationResult.whyExplanation.map((reason, idx) => (
                        <p key={idx}>{reason}</p>
                      ))}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setCurrentPage('CONFIRM')}
                        className="spec-btn-primary !py-2 !px-4 !text-[13px] inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>补充产品信息重新核查</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {/* =============================================================== */}
          {/* 官方白名单定心提示（针对存在海外召回但国行官方已声明未受波及的系列） */}
          {/* =============================================================== */}
          {verificationResult.whitelistReassurance && (
            <section
              data-testid="whitelist-reassurance-card"
              className="spec-result s-clear space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="w-5 h-5 text-[var(--clear-fg)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-[var(--clear-fg)]">
                      官方白名单定心提示 · {verificationResult.whitelistReassurance.title}
                    </h2>
                    <span className="text-[12px] font-mono text-[var(--clear-fg)] opacity-85 tabular-nums">
                      声明日期：{verificationResult.whitelistReassurance.announcement_date}
                    </span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[var(--ink)]">
                    {verificationResult.whitelistReassurance.reassurance_message}
                  </p>
                  <div className="spec-result-subpanel space-y-1">
                    <div className="font-semibold text-[var(--ink)]">
                      发布来源：{verificationResult.whitelistReassurance.source_name}
                    </div>
                    <p className="font-semibold text-[var(--clear-fg)] pt-0.5 flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>官方客服热线：{verificationResult.whitelistReassurance.official_hotline}</span>
                    </p>
                  </div>
                  <div className="pt-1">
                    <a
                      href={verificationResult.whitelistReassurance.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--clear-fg)] underline hover:opacity-80"
                    >
                      <span>查看品牌中国官方说明入口</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* 第二层：产品信息 + 「修改产品信息」「重新查询」按钮 */}
          {/* =============================================================== */}
          <section
            data-testid="result-product-info-card"
            className="spec-card space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                当前核查的产品信息
              </h2>
              <span className="text-[12px] text-[var(--muted)]">
                核对有误可随时修改
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
              <div className="flex justify-between sm:block border-b sm:border-b-0 border-[var(--line)] pb-2 sm:pb-0">
                <dt className="text-[12px] text-[var(--muted)]">品牌</dt>
                <dd className="font-semibold text-[var(--ink)] mt-0.5">
                  {brand || verificationResult.rawInput.brand || '未填写'}
                </dd>
              </div>

              <div className="flex justify-between sm:block border-b sm:border-b-0 border-[var(--line)] pb-2 sm:pb-0">
                <dt className="text-[12px] text-[var(--muted)]">产品名称</dt>
                <dd className="font-semibold text-[var(--ink)] mt-0.5">
                  {productName ||
                    verificationResult.rawInput.productName ||
                    '未填写'}
                </dd>
              </div>

              <div className="flex justify-between sm:block border-b sm:border-b-0 border-[var(--line)] pb-2 sm:pb-0">
                <dt className="text-[12px] text-[var(--muted)]">段数</dt>
                <dd className="font-medium text-[var(--ink)] mt-0.5">
                  {ageStage || verificationResult.rawInput.ageStage || '未填写'}
                </dd>
              </div>

              <div className="flex justify-between sm:block border-b sm:border-b-0 border-[var(--line)] pb-2 sm:pb-0">
                <dt className="text-[12px] text-[var(--muted)]">批次</dt>
                <dd className="font-mono font-semibold text-[var(--ink)] mt-0.5 tabular-nums">
                  {batchNumber ||
                    verificationResult.rawInput.batchNumber ||
                    '未提供批次号'}
                </dd>
              </div>

              <div className="flex justify-between sm:block border-b sm:border-b-0 border-[var(--line)] pb-2 sm:pb-0">
                <dt className="text-[12px] text-[var(--muted)]">生产日期</dt>
                <dd className="font-mono text-[var(--ink)] mt-0.5 tabular-nums">
                  {productionDate ||
                    verificationResult.rawInput.productionDate ||
                    '未填写'}
                </dd>
              </div>

              <div className="flex justify-between sm:block border-b sm:border-b-0 border-[var(--line)] pb-2 sm:pb-0">
                <dt className="text-[12px] text-[var(--muted)]">保质期</dt>
                <dd className="font-mono text-[var(--ink)] mt-0.5 tabular-nums">
                  {bestBeforeDate ||
                    verificationResult.rawInput.bestBeforeDate ||
                    '未填写'}
                </dd>
              </div>

              <div className="flex justify-between sm:block sm:col-span-2">
                <dt className="text-[12px] text-[var(--muted)]">生产企业</dt>
                <dd className="text-[var(--ink)] mt-0.5">
                  {manufacturer ||
                    verificationResult.rawInput.manufacturer ||
                    '未填写'}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="edit-product-info-btn"
                onClick={() => {
                  setConfirmReason(
                    '您可以修改以下产品与批次信息，然后点击「确认并查询」。'
                  );
                  setCurrentPage('CONFIRM');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="spec-btn-primary !py-2 !px-4 !text-[13px] inline-flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>修改产品信息</span>
              </button>

              <button
                type="button"
                data-testid="restart-query-btn"
                onClick={handleRestartQuery}
                className="spec-btn-secondary inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>重新查询</span>
              </button>
            </div>
          </section>

          {/* =============================================================== */}
          {/* 第三层：官方公告依据 */}
          {/* =============================================================== */}
          <section
            data-testid="result-official-evidence-card"
            className="spec-card space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div className="flex items-center gap-2">
                <FileText
                  className="w-4 h-4 text-[var(--brand)]"
                  aria-hidden="true"
                />
                <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                  官方公告依据
                </h2>
              </div>
              <span className="text-[12px] text-[var(--muted)]">
                可点击跳转官方原文或查看完整详情
              </span>
            </div>

            {(() => {
              const allEvidenceRecords = [
                ...verificationResult.matchedRecords.map((m) => ({
                  detail: m,
                  isExcludedBatch: false
                })),
                ...verificationResult.sameBrandDifferentBatchRecords.map(
                  (m) => ({
                    detail: m,
                    isExcludedBatch: true
                  })
                )
              ];

              if (allEvidenceRecords.length === 0) {
                return (
                  <div className="space-y-3 text-[13px] text-[var(--body-soft)]">
                    <p>
                      当前已查询的官方召回公告库中，暂无与「
                      <span className="font-semibold text-[var(--ink)]">
                        {brand ||
                          verificationResult.rawInput.brand ||
                          '当前输入产品'}
                      </span>
                      」相匹配的召回通告。
                    </p>
                    <div className="p-3.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-2">
                      <div className="text-[12px] font-semibold text-[var(--ink)]">
                        官方监管机构原文检索入口：
                      </div>
                      <div className="flex flex-wrap gap-3 text-[12px]">
                        <a
                          href="https://www.samr.gov.cn/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[var(--brand)] hover:underline"
                        >
                          <span>国家市场监督管理总局 (SAMR)</span>
                          <ExternalLink
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                        </a>
                        <a
                          href="https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[var(--brand)] hover:underline"
                        >
                          <span>美国 FDA 召回公告库</span>
                          <ExternalLink
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                        </a>
                        <a
                          href="https://www.food.gov.uk/news-alerts/search/alerts"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[var(--brand)] hover:underline"
                        >
                          <span>英国 FSA 食品警报</span>
                          <ExternalLink
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {allEvidenceRecords.map(({ detail, isExcludedBatch }) => {
                    const rec = detail.record;
                    return (
                      <article
                        key={rec.recall_id}
                        data-testid="official-notice-item"
                        className="p-4 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)] space-y-2 text-[13px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ink)]">
                            {rec.product_name_zh || rec.product_name}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(() => {
                              const catBadge = getStatutoryCategoryBadge(
                                rec.statutory_category
                              );
                              return (
                                <span
                                  data-testid="notice-statutory-badge"
                                  className={catBadge.className}
                                >
                                  {catBadge.label}
                                </span>
                              );
                            })()}
                            {rec.is_demo_record && (
                              <span className="spec-tag spec-tag-amber">
                                DEMO 演示样本数据
                              </span>
                            )}
                            {isExcludedBatch && (
                              <span className="spec-tag spec-tag-green">
                                同品牌其他批次公告（您的批次不在列）
                              </span>
                            )}
                          </div>
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[12px] text-[var(--body-soft)]">
                          <div>
                            <dt className="inline font-semibold text-[var(--ink)]">
                              公告来源：
                            </dt>
                            <dd className="inline">{rec.source_name}</dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-[var(--ink)]">
                              发布日期：
                            </dt>
                            <dd className="inline font-mono tabular-nums">
                              {rec.source_published_at.slice(0, 10)}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="inline font-semibold text-[var(--ink)]">
                              召回范围：
                            </dt>
                            <dd className="inline">
                              {rec.recall_scope_description ||
                                `涉及批次：${rec.affected_batch_numbers.join('、')}`}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="inline font-semibold text-[var(--ink)]">
                              涉及批次号：
                            </dt>
                            <dd className="inline font-mono text-[var(--ink)] tabular-nums">
                              {rec.affected_batch_numbers.join('、')}
                            </dd>
                          </div>
                          {rec.official_hotline && (
                            <div className="sm:col-span-2">
                              <dt className="inline font-semibold text-[var(--brand)]">
                                官方退换货与客服热线：
                              </dt>
                              <dd className="inline font-semibold text-[var(--brand)]">
                                {rec.official_hotline}
                              </dd>
                            </div>
                          )}
                        </dl>

                        <div className="pt-1 flex flex-wrap items-center gap-4">
                          <a
                            href={rec.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="official-notice-link"
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand)] hover:underline"
                          >
                            <span>查看官方原文链接</span>
                            <ExternalLink
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </a>

                          <button
                            type="button"
                            onClick={() =>
                              handleOpenRecallDetail(
                                {
                                  record: rec,
                                  scopeNeedsVerification: Boolean(
                                    rec.batch_or_date_ambiguity ||
                                      !rec.batch_list_complete
                                  )
                                },
                                'RESULT'
                              )
                            }
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--ink)] hover:text-[var(--brand)] cursor-pointer"
                          >
                            <span>查看召回详情页</span>
                            <ChevronRight
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              );
            })()}
          </section>

          {/* =============================================================== */}
          {/* 底部折叠区域：「核查详情」（数据来源、最后更新时间、数据覆盖范围） */}
          {/* =============================================================== */}
          <details
            data-testid="verification-details-accordion"
            className="spec-card !p-4 text-[13px] text-[var(--body-soft)] group"
          >
            <summary className="flex items-center justify-between cursor-pointer font-semibold text-[var(--ink)] select-none list-none">
              <span className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--brand)]" aria-hidden="true" />
                <span>核查详情（数据来源、最后更新时间、数据覆盖范围）</span>
              </span>
              <ChevronDown
                className="w-4 h-4 text-[var(--muted)] transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="mt-3.5 pt-3.5 border-t border-[var(--line)] space-y-3.5">
              <div className="space-y-1">
                <div className="font-semibold text-[var(--ink)] text-[12px]">最后更新时间</div>
                <p className="font-mono text-[12px] text-[var(--muted)] tabular-nums">
                  本次核查时间：
                  {verificationResult.checkedAt.slice(0, 19).replace('T', ' ')}{' '}
                  UTC
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-semibold text-[var(--ink)] text-[12px]">
                  数据覆盖范围与本地高速缓存说明
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                  覆盖国家市场监督管理总局（SAMR）、海关总署（GACC）及地方市场监管部门公开食品召回通告、奶粉生产企业中国大陆官方通知，以及美国 FDA（openFDA API）、英国食品标准局（UK FSA API）公开召回记录。所有权威公告均已持久化缓存于服务端本地存储仓库（data/recall-store.json）以提供毫秒级查询响应。
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-[var(--ink)] text-[12px]">
                  已配置官方数据来源
                </div>
                <ul className="space-y-1.5 text-[12px]">
                  {dataSources
                    .filter((d) => d.is_phase_one_active)
                    .map((ds) => (
                      <li
                        key={ds.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--r-control)] bg-[var(--surface-sunken)] border border-[var(--line)]"
                      >
                        <span>
                          <strong className="text-[var(--ink)]">{ds.name}</strong>（
                          {ds.country_or_market}）
                        </span>
                        <a
                          href={ds.official_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline"
                        >
                          <span>访问官网</span>
                          <ExternalLink
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                        </a>
                      </li>
                    ))}
                </ul>
              </div>

              {/* 四种核查结果状态快速自测入口 */}
              <div className="pt-2 border-t border-[var(--line)] space-y-2">
                <div className="font-semibold text-[var(--ink)] text-[12px] flex items-center gap-1.5">
                  <RefreshCw
                    className="w-3.5 h-3.5 text-[var(--brand)]"
                    aria-hidden="true"
                  />
                  <span>核查状态快速验证：</span>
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
                    1. 发现召回记录（FDA 真实命中）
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
                    2. 发现相关召回信息，请核对批次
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
                    3. 暂未发现匹配的召回记录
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
                    4. 暂时无法完成核查（数据源异常）
                  </button>
                </div>
              </div>
            </div>
          </details>

          {/* P1-3 & P2-1: 强制性食品安全免责与医疗健康指引合规专区 */}
          {renderComplianceDisclaimerSection()}

          <footer className="pt-1 pb-6 text-center">
            <p className="text-[12px] text-[var(--muted)]">
              信息仅供召回记录核查参考，不构成产品安全保证。
            </p>
          </footer>
        </main>
      )}
    </div>
  );
}
