/**
 * 标准化召回公告数据模型与核验状态类型定义
 * 严格遵循“检索优先、规则核验、AI 解释”原则，深度适配中国大陆婴幼儿配方奶粉市场
 */

export type SourceType =
  | 'REGULATOR'             // 国家级市场监管部门（如国家市场监督管理总局 SAMR、美国 FDA、英国 FSA）
  | 'LOCAL_REGULATOR'       // 省、市级市场监督管理部门（食品召回、风险提示和抽检公告）
  | 'BRAND_OFFICIAL'        // 奶粉生产企业中国大陆官方网站发布的召回与消费者通知
  | 'MEDIA_CLUE';           // 媒体线索（不可单独作为官方召回依据）

export type SalesRegionType =
  | 'MAINLAND_CHINA'        // 中国大陆（国行 / 一般贸易）
  | 'HK_MO_TW'              // 中国港澳台地区
  | 'OTHER_OVERSEAS';       // 其他国家/地区（海外本土或跨境海淘）

export type ProductType =
  | 'INFANT_FORMULA'        // 婴儿配方食品 (0–6月龄 / 1段)
  | 'FOLLOW_ON_FORMULA'     // 较大婴儿及幼儿配方食品 (6–12月龄 2段 / 12–36月龄 3段)
  | 'SPECIAL_MEDICAL'       // 特殊医学用途婴儿配方食品 (水解/氨基酸/早产儿等)
  | 'ADULT_MILK_POWDER'     // 成人奶粉/营养粉 (扩展支持)
  | 'OTHER';                // 其他

export type RecallStatus =
  | 'ACTIVE'                // 进行中召回
  | 'EXPANDED'              // 扩大范围召回
  | 'UPDATED'               // 公告已更新
  | 'TERMINATED';           // 已结束召回

/**
 * 四级法定风险定性分类（严格遵循《食品安全法》《食品召回管理办法》与海关总署信息口径，禁用“毒奶粉”等非法定词汇）
 */
export type RecallStatutoryCategory =
  | 'PRECAUTIONARY_RECALL'          // 企业预防性自愿回收（如雀巢/达能 ARA 原料排查预防性回收）
  | 'SAMPLING_NONCONFORMITY'        // 监督抽检不合格 / 二三级召回（原样展示 不合格项目║检验结果║标准值）
  | 'PORT_ENTRY_REJECTED'           // 海关口岸未准入境（口岸检验检疫退运/销毁，未进入国内一般贸易流通）
  | 'LEVEL_1_MANDATORY_OR_CRIMINAL';// 监管一级紧急召回 / 司法查处假冒伪劣（如 FDA Class I 致病菌风险）

/**
 * 五种异构批号与保质期匹配规则模式（四步瀑布流规则引擎）
 */
export type BatchMatchMode =
  | 'ALL_LOTS'              // 全批次召回（如 ByHeart / Nara 全批次）
  | 'EXACT_BATCH'           // 精确单批次列表匹配
  | 'BATCH_RANGE'           // 连续起止批次区间匹配（如 Gerber 300357651Z - 301557652Z）
  | 'REGEX_MULTI'           // 多重位点正则 + 保质期阈值组合规则（如雅培 Sturgis 工厂前两位 22-37 + 含 K8/SH/Z2）
  | 'DATE_WINDOW';          // 纯保质期时间窗召回（如 2026-02 英国 FSA 达能爱他美/牛栏 2026-06-10 至 2027-01-25 区间无批号召回）

export interface RecallBatchRule {
  rule_id: string;
  match_mode: BatchMatchMode;
  batch_start?: string;
  batch_end?: string;
  batch_regex?: string;
  exp_date_start?: string;
  exp_date_end?: string;
  description?: string;
}

/**
 * 官方白名单排除声明（“官方定心丸”机制：当官方公告明确某国行/跨境产线不受海外事件影响时提供权威安抚）
 */
export interface OfficialWhitelistDeclaration {
  brand_id: string;
  title: string;
  announcement_date: string;
  source_name: string;
  source_url: string;
  unaffected_series_keywords: string[];
  reassurance_message: string;
  official_hotline: string;
}

export type VerificationRecordStatus =
  | 'VERIFIED_OFFICIAL'     // 已核验监管机构原始公告
  | 'BRAND_SUPPLEMENT'      // 生产企业中国大陆官网公告补充证据
  | 'MANUAL_CURATED'        // 人工录入并经双步审核确认的公告
  | 'CONFLICTING_SOURCES'   // 多个官方来源存在信息不一致
  | 'DEMO_SIMULATION'       // 原型阶段明确标注的“演示数据”（严禁与真实公告混同）
  | 'UNVERIFIED_CLUE';      // 仅媒体线索，不可单独作为官方召回依据

export interface RecallChangeLog {
  updated_at: string;
  summary: string;
  previous_hash: string;
  added_batches?: string[];
}

export interface ConflictingSourceDetail {
  secondary_source_name: string;
  secondary_source_url: string;
  secondary_published_at: string;
  discrepancy_summary: string;
}

/**
 * 标准化召回公告数据模型（涵盖中国大陆市场专项字段与完整原始证据链）
 */
export interface RecallRecord {
  recall_id: string;
  source_name: string;
  source_type: SourceType;
  source_url: string;
  source_published_at: string;
  source_updated_at: string;
  last_checked_at: string;
  country_or_market: string; // 'CN' | 'HK' | 'TW' | 'US' | 'UK' | 'EU' | 'AU'

  // 中国大陆市场扩展核心字段（第 2 节要求）
  sales_region?: SalesRegionType; // 销售地区：大陆 (MAINLAND_CHINA)、港澳台 (HK_MO_TW) 或其他国家/地区 (OTHER_OVERSEAS)
  product_name_zh?: string;       // 产品中文名称
  product_name_original?: string; // 产品原文名称
  manufacturer_name?: string;     // 生产企业名称（及原产国/工厂信息）
  registration_number?: string;   // 国食注字号（如 国食注字YP2023XXXX）或跨境备案编号
  formula_category_and_stage?: string; // 婴幼儿配方食品类别及适用年龄阶段（如 "婴儿配方食品（0—6月龄，1段）"）
  production_dates?: string[];    // 生产日期列表（YYYY-MM-DD）
  mainland_china_sales_scope?: string; // 中国大陆销售范围说明
  explicitly_involves_mainland_china?: 'YES' | 'NO' | 'UNCERTAIN'; // 是否明确涉及中国大陆销售产品
  recall_scope_description?: string; // 公告中的召回范围原文描述
  batch_or_date_ambiguity?: boolean; // 公告中的批次号、日期格式或产品规格是否存在歧义（若 true 则转人工核验）
  ambiguity_explanation?: string;    // 歧义原因说明

  // 基础通用字段
  product_brand: string;
  product_name: string;
  product_aliases: string[];
  product_type: ProductType;
  package_size: string;
  affected_batch_numbers: string[];
  affected_date_codes: string[];
  affected_best_before_dates: string[];
  hazard_description: string;
  recall_reason: string;
  official_consumer_instructions: string;
  recall_status: RecallStatus;
  original_language: string;
  translated_summary: string;
  verification_status: VerificationRecordStatus;
  content_hash: string;

  // 法定风险分级、退换货热线、抽检三联字段与结构化批号规则（P0 核心能力）
  statutory_category?: RecallStatutoryCategory;
  official_hotline?: string;
  sampling_inspection_detail?: string; // 格式：不合格项目║检验结果║标准值
  batch_rules?: RecallBatchRule[];
  lifecycle_note?: string;

  // 扩展确定性核验与隔离元数据
  batch_list_complete: boolean; // 若公告未列出全部批次，设为 false
  original_title: string;
  change_history?: RecallChangeLog[];
  conflicting_source_detail?: ConflictingSourceDetail;
  is_test_fixture?: boolean;    // 内部单元测试隔离夹具
  is_demo_record?: boolean;     // 原型阶段明确标注的“演示数据”，UI 必须显著显示“演示数据”标签

  // 产品目录与召回公告可追踪关联字段（五级目录与公告联动）
  brand_id?: string;
  related_sub_brand_ids?: string[];
  related_product_line_ids?: string[];
  related_sku_ids?: string[];
  affected_stages?: string[];   // 如 ['1段']、['1段', '2段']；若公告未明确段数则为空数组 []
  affected_batches?: string[];  // 与 affected_batch_numbers 同步
  affected_date_range?: string; // 涉及生产日期/保质期范围，未明确则为 "公告未明确"
  market?: string;              // 'CN' | 'HK' | 'US' | 'UK' | 'OTHER'
  recall_title?: string;        // 召回公告标题
  recall_scope?: string;        // 召回范围摘要
  announcement_date?: string;   // 公告发布日期 (YYYY-MM-DD 或 ISO)
  collected_at?: string;        // 数据采集/最近核验时间
  last_verified_at?: string;    // 最近一次官方源核验确认时间 (ISO)
  ai_normalized_at?: string;    // 最近一次 AI 中文标题与摘要标准化时间 (ISO)
  ai_normalization_version?: string; // AI 标准化版本标记（如 'v1'），用于跳过已处理记录
}

/**
 * 奶粉品牌与 SKU 产品目录验证状态
 * 严禁把未经官方核实的公开商品目录伪称为官方监管数据，演示数据必须明确标注为 DEMO
 */
export type CatalogVerificationStatus =
  | 'VERIFIED_REGULATORY_NOTICE' // 来自官方监管召回公告（FDA / UK FSA）中已核实的产品条目
  | 'PUBLIC_CATALOG_CURATED'     // 基于品牌公开产品资料整理的目录（仅供快捷选择，非官方监管数据库）
  | 'UNVERIFIED_MANUAL'          // 用户手动输入（目录外品牌/产品）
  | 'DEMO';                      // 演示/模拟产品目录条目

export type TargetConsumerGroup =
  | 'INFANT_TODDLER'        // 婴幼儿配方（0-36月龄：1段、2段、3段、特医配方）
  | 'CHILD_GROWTH'          // 儿童/学生成长（3岁以上：4段、儿童成长奶粉）
  | 'MATERNAL'              // 孕产妇/哺乳期妈妈营养配方
  | 'ADULT_FAMILY'          // 成人/全家营养乳粉（全脂、脱脂、全家高钙）
  | 'SENIOR_HEALTH';        // 中老年健康配方乳粉（中老年高钙、低GI、欣活、悠瑞、怡养等）

/**
 * 扁平化/标准化的五级奶粉产品目录条目数据结构
 * Brand（品牌） → Sub-brand（子品牌，可选） → Product Line（产品系列，可选） → Stage（奶粉段数/适用人群） → SKU（具体商品规格或产品编码）
 */
export interface ProductCatalogEntry {
  brand_id: string;
  brand_name: string;
  aliases: string[];
  sub_brand_id: string | null;
  sub_brand_name: string | null;
  product_line_id: string | null;
  product_line_name: string | null;
  stage: string;                // 如 '1段' | '2段' | '3段' | '4段' | '特医配方' | '孕产妇配方' | '中老年配方' | '成人全脂' | '成人脱脂'
  stage_label?: string;         // 如 '1段（0—6月龄）' | '孕产妇配方（孕期及哺乳期）' | '中老年配方（50岁+高钙营养）'
  target_group?: TargetConsumerGroup; // 适用人群分类（未显式指定时按段位自动推导）
  sku_id: string;
  sku_name: string;
  specification: string;        // 如 '800g' | '750g' | '900g' | '400g' | '1kg'
  barcode?: string;
  manufacturer_name?: string;
  market: 'CN' | 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER';
  source_url: string;
  last_verified_at: string;
  verification_status: CatalogVerificationStatus;
  is_hot_brand?: boolean;
  is_demo?: boolean;
}

export interface CatalogSkuOption {
  sku_id: string;
  sku_name: string;
  specification: string;
  barcode?: string;
  market: 'CN' | 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER';
  source_url: string;
  last_verified_at: string;
  verification_status: CatalogVerificationStatus;
}

export interface CatalogStageNode {
  stage: string;
  stage_label: string;
  skus: CatalogSkuOption[];
}

export interface CatalogProductLineNode {
  product_line_id: string;
  product_line_name: string;
  sub_brand_id: string | null;
  sub_brand_name: string | null;
  market: 'CN' | 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER';
  target_group?: TargetConsumerGroup;
  stages: CatalogStageNode[];
}

export interface CatalogSubBrandNode {
  sub_brand_id: string;
  sub_brand_name: string;
  product_lines: CatalogProductLineNode[];
}

export interface CatalogBrandNode {
  brand_id: string;
  brand_name: string;
  aliases: string[];
  market: 'CN' | 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER';
  manufacturer_name?: string;
  is_hot_brand: boolean;
  is_demo?: boolean;
  target_groups?: TargetConsumerGroup[];   // 该品牌覆盖的适用人群集合（如同时含 INFANT_TODDLER、MATERNAL、SENIOR_HEALTH）
  has_sub_brands: boolean;
  has_product_lines: boolean;
  sub_brands: CatalogSubBrandNode[];
  product_lines: CatalogProductLineNode[]; // 包含直接归属品牌的系列或子品牌下的全部系列
  direct_stages?: CatalogStageNode[];      // 当品牌无子品牌且无产品系列（跳过中间层级）时直接挂载的段数与 SKU
  source_url: string;
  last_verified_at: string;
  verification_status: CatalogVerificationStatus;
}

export interface FilteredRecallItem {
  record: RecallRecord;
  scopeNeedsVerification: boolean; // 当公告未明确段数、SKU或具体产品系列范围时为 true，必须保留并提示「产品范围待核实」
  scopeVerificationReason?: string;
}

/**
 * 数据源状态与配置结构（第 1 节与第 5 节要求）
 */
export type DataSourceHealth = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'STALE';

export interface DataSourceConfig {
  id: string;
  name: string;
  country_or_market: string;
  source_category?:
    | 'SAMR_NATIONAL'
    | 'SAMR_FOOD_SAFETY'
    | 'GACC_CUSTOMS'
    | 'PROVINCIAL_MSA'
    | 'BRAND_CN_OFFICIAL'
    | 'HK_CFS'
    | 'OVERSEAS_API';
  official_url: string;
  api_or_feed_url: string;
  fetch_method: string;
  update_frequency: string;
  has_automated_api?: boolean; // 是否具备官方公开自动 API（若无则采用人工录入审核流程，不声称实时自动同步）
  last_query_at?: string | null;   // 最近一次成功查询时间
  last_success_at: string | null;  // 最近一次成功同步/核验时间
  last_failure_at: string | null;
  last_sync_attempt_at?: string | null;
  health_status: DataSourceHealth;
  is_stale?: boolean;
  freshness_age_ms?: number | null;
  freshness_threshold_ms?: number;
  consecutive_failures?: number;
  last_retry_count?: number;
  deduplicated_count?: number;
  updated_notice_count?: number;
  error_logs: string[];
  record_count: number;
  demo_record_count?: number;
  is_phase_one_active: boolean;
}

/**
 * 无公开 API 时的人工录入与审核工单数据结构（第 1 节要求）
 */
export interface ManualRecallSubmission {
  submission_id: string;
  submitted_at: string;
  reviewed_at?: string;
  review_status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewer_note?: string;
  source_id: string;
  source_name: string;
  source_type: SourceType;
  source_url: string;
  source_published_at: string;
  sales_region: SalesRegionType;
  country_or_market: string;
  product_brand: string;
  manufacturer_name: string;
  product_name_zh: string;
  product_name_original: string;
  product_type: ProductType;
  formula_category_and_stage: string;
  package_size: string;
  production_dates: string[];
  affected_best_before_dates: string[];
  affected_batch_numbers: string[];
  mainland_china_sales_scope: string;
  explicitly_involves_mainland_china: 'YES' | 'NO' | 'UNCERTAIN';
  recall_scope_description: string;
  recall_reason: string;
  official_consumer_instructions: string;
  batch_or_date_ambiguity?: boolean;
  ambiguity_explanation?: string;
  submitted_by?: string;
  is_demo_record: boolean;
}

export interface SyncSchedulerRunRecord {
  runId: string;
  trigger: 'STARTUP' | 'SCHEDULED_TIMER' | 'MANUAL_UI' | 'EXTERNAL_CRON_WEBHOOK' | 'STALE_ON_DEMAND';
  startedAt: string;
  completedAt: string;
  durationMs: number;
  overallStatus: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED';
  sourceSummaries: Array<{
    id: string;
    status: 'SUCCESS' | 'FALLBACK_CACHE' | 'FAILED';
    attempts: number;
    insertedCount: number;
    updatedCount: number;
    deduplicatedCount: number;
    message: string;
  }>;
}

export interface SyncSchedulerStatus {
  enabled: boolean;
  intervalMs: number;
  freshnessThresholdMs: number;
  maxRetries: number;
  retryBaseDelayMs: number;
  runCount: number;
  isSyncingNow: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  recentRuns: SyncSchedulerRunRecord[];
}

/**
 * 查询表单输入（涵盖中国大陆奶粉罐身全部关键核验要素）
 */
export interface VerificationQueryInput {
  brand: string;
  productName: string;
  productType: ProductType;
  ageStage?: string;            // 适用年龄阶段（如 "1段 (0-6月龄)"、"2段 (6-12月龄)"、"3段 (12-36月龄)"、"特医配方"）
  manufacturer?: string;        // 生产企业
  countryOrMarket: string;      // 'CN' (中国大陆) | 'HK' (港澳台) | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER'
  batchNumber?: string;         // 批次号或产品编码
  productionDate?: string;      // 生产日期 (YYYY-MM-DD)
  bestBeforeDate?: string;      // 保质期 / 限期使用日期 (YYYY-MM-DD)
  packageSize?: string;         // 包装规格（如 800g、700g、400g）
  purchaseChannel?: string;     // 购买渠道（如 国行母婴店/商超、品牌官方旗舰店、跨境保税仓、个人代购海淘）
  includeDemoRecords?: boolean; // 是否包含明确标注为“演示数据”的中国大陆模拟召回记录
  // 结构化产品目录级联选择 ID（可选）
  brandId?: string;
  subBrandId?: string | null;
  productLineId?: string | null;
  skuId?: string | null;
  // OCR 核验安全门控：若来自 OCR 且用户尚未确认，或存在“未能识别”未修正，必须阻止直接输出确定结论
  fromOcr?: boolean;
  ocrConfirmedByUser?: boolean;
  ocrLowConfidenceUnconfirmed?: boolean;
  enableLiveSearchGrounding?: boolean;
}

/**
 * 四类标准核验结果状态（第 4 节要求）
 * - FOUND_MATCH: 发现匹配的召回公告
 * - POSSIBLE_MATCH: 存在相关公告，需要进一步核对
 * - NO_MATCH_FOUND: 未发现匹配记录
 * - CHECK_INCOMPLETE: 本次无法完成核验
 */
export type VerificationResultStatus =
  | 'FOUND_MATCH'
  | 'POSSIBLE_MATCH'
  | 'NO_MATCH_FOUND'
  | 'CHECK_INCOMPLETE';

export type MatchPriorityLevel =
  | 'PRIORITY_1_EXACT_BATCH'
  | 'PRIORITY_2_PRODUCT_SIZE_DATE'
  | 'PRIORITY_3_PRODUCT_MARKET'
  | 'PRIORITY_4_BRAND_OR_SIMILAR_CANDIDATE'
  | 'NONE';

export type FieldMatchQuality = 'EXACT' | 'FUZZY' | 'NONE';

export type BatchEvaluationStatus =
  | 'EXACT'
  | 'BATCH_RANGE_HIT'
  | 'REGEX_RULE_HIT'
  | 'DATE_WINDOW_HIT'
  | 'ALL_LOTS_HIT'
  | 'LOOKALIKE_WARNING'
  | 'DATE_WINDOW_NEEDS_EXPIRY'
  | 'NOT_PROVIDED'
  | 'MISMATCH'
  | 'INCOMPLETE_OFFICIAL_LIST'
  | 'AMBIGUOUS_FORMAT';

export interface MatchedRecordDetail {
  record: RecallRecord;
  matchPriority: MatchPriorityLevel;
  brandMatched: boolean;
  productMatched: boolean;
  brandMatchType?: FieldMatchQuality;
  productMatchType?: FieldMatchQuality;
  marketMatched: boolean;
  involvesMainlandMatched?: boolean;
  batchMatched: BatchEvaluationStatus;
  matchedRuleDescription?: string;
  productionDateMatched?: 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' | 'NOT_SPECIFIED_IN_NOTICE';
  dateMatched: 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' | 'NOT_SPECIFIED_IN_NOTICE';
  sizeMatched: 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH';
  stageMatched?: 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' | 'NOT_SPECIFIED_IN_NOTICE';
  reasonsWhyMatchedOrUncertain: string[];
}

export interface SearchGroundingCandidate {
  title: string;
  url: string;
  domain: string;
  sourceClassification: 'REGULATOR' | 'BRAND_OFFICIAL' | 'MEDIA_CLUE';
  snippet: string;
}

/**
 * 家长可理解的完整核验输出结构（第 6 节要求）
 */
export interface VerificationResult {
  status: VerificationResultStatus;
  statusTitle: string;
  statusSummary: string;
  checkedAt: string;
  isDataPossiblyStale?: boolean;
  dataFreshnessWarning?: string;
  hasDemoRecordMatch?: boolean;
  crossChannelBatchWarning?: string; // 跨渠道同名串味拦截强警告（如选了国行但输入的批号精确命中同品牌海外/跨境召回批次）
  lookalikeBatchWarning?: string;    // 罐底喷码形近字混淆提示（0↔O、1↔I/L、2↔Z）
  dateWindowPromptWarning?: string;  // 保质期时间窗召回要求补充保质期提示（如英国 FSA 达能爱他美按保质期区间召回）
  whitelistReassurance?: OfficialWhitelistDeclaration; // 官方白名单排除定心提示（如国行启赋/国行超启能恩明确声明不受影响）
  normalizedInput: {
    brand: string;
    productName: string;
    countryOrMarket: string;
    batchNumber: string;
    productionDate?: string;
    bestBeforeDate: string;
    packageSize: string;
    ageStage?: string;
    manufacturer?: string;
  };
  rawInput: VerificationQueryInput;
  matchedRecords: MatchedRecordDetail[];
  sameBrandDifferentBatchRecords: MatchedRecordDetail[]; // 同品牌同产品但批次明确不在召回列表中的记录（供透明对照）
  whyExplanation: string[];
  consumerActionAdvice: string[];
  limitationsAndDisclaimers: string[];
  coveredSources: DataSourceConfig[];
  searchGroundingCandidates?: SearchGroundingCandidate[];
  aiTranslatedExplanation?: string;
}

/**
 * 包装照片 OCR 提取结构（第 3 节要求：支持 7 项核心字段，模糊字符必须显示“未能识别”）
 */
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface OcrFieldExtraction {
  value: string;
  confidence: ConfidenceLevel;
  rawTextSnippet?: string;
}

export interface OcrExtractionResult {
  extractedAt: string;
  imageRetained: false; // 默认仅用于本次查询，不长期保存包装照片
  overallConfidence: ConfidenceLevel;
  rawExtractedText: string;
  fields: {
    brand: OcrFieldExtraction;
    productName: OcrFieldExtraction;
    ageStage?: OcrFieldExtraction;       // 适用年龄阶段
    manufacturer?: OcrFieldExtraction;   // 生产企业
    productType: { value: ProductType; confidence: ConfidenceLevel };
    countryOrMarket: OcrFieldExtraction;
    productionDate?: OcrFieldExtraction; // 生产日期
    bestBeforeDate: OcrFieldExtraction;  // 保质期
    batchNumber: OcrFieldExtraction;     // 批次号或产品编码
    packageSize: OcrFieldExtraction;     // 包装规格
  };
  warnings: string[];
}

/**
 * 条形码 (GTIN / EAN / UPC) 识别解析结果
 */
export interface BarcodeLookupResult {
  barcode: string;
  found: boolean;
  gtin_type: 'GTIN_8' | 'GTIN_12_UPC' | 'GTIN_13_EAN' | 'GTIN_14' | 'CUSTOM';
  brand_id?: string;
  sub_brand_id?: string;
  product_line_id?: string;
  stage?: string;
  sku_id?: string;
  brand_name: string;
  product_name: string;
  specification?: string;
  market: 'CN' | 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER';
  market_label: string;
  source: 'CATALOG_GTIN' | 'PREFIX_RULES' | 'GDS_OPENFOODFACTS_MAPPING';
  notes?: string;
  matchedCatalogEntry?: ProductCatalogEntry;
}

/**
 * 品牌专属罐底/包装喷码与保质期图文指引
 */
export interface BatchGuideInfo {
  brand_id: string;
  brand_name: string;
  location_summary: string;
  batch_format_desc: string;
  date_format_desc: string;
  date_format_example: string;
  diagram_lines: {
    line_number: number;
    label: string;
    example: string;
    explanation: string;
  }[];
  lookalike_warning: string;
  trace_hint: string;
}

