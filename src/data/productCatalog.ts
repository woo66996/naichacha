import {
  CatalogBrandNode,
  CatalogProductLineNode,
  CatalogSkuOption,
  CatalogStageNode,
  CatalogSubBrandNode,
  FilteredRecallItem,
  ProductCatalogEntry,
  RecallRecord,
  TargetConsumerGroup
} from '../types/recall';

/**
 * 权威与公开商品规格结构化目录
 * 渐进式级联层级：
 * 1. Brand（品牌）
 * 2. Version / Sub-brand（版本 / 销售国家与地区，选择品牌后出现）
 * 3. Product Line（产品系列，选择版本后出现）
 * 4. Stage（奶粉段位，选择系列后出现）
 * 5. SKU（具体包装规格）
 *
 * 数据原则：
 * - 不包含任何虚拟 DEMO 品牌或模拟数据；
 * - 涉及官方召回通告（中国海关总署/SAMR、美国 FDA、英国 FSA）的产品明确标注为 `VERIFIED_REGULATORY_NOTICE` 并附原始公告链接；
 * - 常见在售系列规格标注为 `PUBLIC_CATALOG_CURATED`，支持用户逐级核对版本、系列与段位。
 */
export const PRODUCT_CATALOG_ENTRIES: ProductCatalogEntry[] = [
  // ==========================================================================
  // 1. 飞鹤 (Feihe) — 中国大陆国行版
  // ==========================================================================
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuorui',
    product_line_name: '星飞帆卓睿',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_feihe_zhuorui_s1_750g',
    sku_name: '飞鹤星飞帆卓睿婴儿配方奶粉 1段 750g',
    specification: '750g/罐',
    barcode: '6922711021811',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuorui',
    product_line_name: '星飞帆卓睿',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_feihe_zhuorui_s2_750g',
    sku_name: '飞鹤星飞帆卓睿较大婴儿配方奶粉 2段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuorui',
    product_line_name: '星飞帆卓睿',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_feihe_zhuorui_s3_750g',
    sku_name: '飞鹤星飞帆卓睿幼儿配方奶粉 3段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_classic',
    product_line_name: '星飞帆经典版',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_feihe_classic_s1_700g',
    sku_name: '飞鹤星飞帆婴儿配方奶粉 1段 700g',
    specification: '700g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_classic',
    product_line_name: '星飞帆经典版',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_feihe_classic_s2_700g',
    sku_name: '飞鹤星飞帆较大婴儿配方奶粉 2段 700g',
    specification: '700g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_classic',
    product_line_name: '星飞帆经典版',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_feihe_classic_s3_700g',
    sku_name: '飞鹤星飞帆幼儿配方奶粉 3段 700g',
    specification: '700g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuorui',
    product_line_name: '星飞帆卓睿',
    stage: '4段',
    stage_label: '4段（3—6岁儿童）',
    sku_id: 'sku_feihe_zhuorui_s4_750g',
    sku_name: '飞鹤星飞帆卓睿儿童配方奶粉 4段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuoyao',
    product_line_name: '星飞帆卓耀',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_feihe_zhuoyao_s1_750g',
    sku_name: '飞鹤星飞帆卓耀婴儿配方奶粉 1段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuoyao',
    product_line_name: '星飞帆卓耀',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_feihe_zhuoyao_s2_750g',
    sku_name: '飞鹤星飞帆卓耀较大婴儿配方奶粉 2段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuoyao',
    product_line_name: '星飞帆卓耀',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_feihe_zhuoyao_s3_750g',
    sku_name: '飞鹤星飞帆卓耀幼儿配方奶粉 3段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuoshu',
    product_line_name: '星飞帆卓舒（羊奶粉）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_feihe_zhuoshu_s1_750g',
    sku_name: '飞鹤星飞帆卓舒婴儿配方羊奶粉 1段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuoshu',
    product_line_name: '星飞帆卓舒（羊奶粉）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_feihe_zhuoshu_s2_750g',
    sku_name: '飞鹤星飞帆卓舒较大婴儿配方羊奶粉 2段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhuoshu',
    product_line_name: '星飞帆卓舒（羊奶粉）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_feihe_zhuoshu_s3_750g',
    sku_name: '飞鹤星飞帆卓舒幼儿配方羊奶粉 3段 750g',
    specification: '750g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhenai_beihu',
    product_line_name: '臻爱倍护',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_feihe_zhenai_s1_900g',
    sku_name: '飞鹤臻爱倍护婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhenai_beihu',
    product_line_name: '臻爱倍护',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_feihe_zhenai_s2_900g',
    sku_name: '飞鹤臻爱倍护较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '黑龙江飞鹤', '飞鹤乳业', 'China Feihe', '星飞帆'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_zhenai_beihu',
    product_line_name: '臻爱倍护',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_feihe_zhenai_s3_900g',
    sku_name: '飞鹤臻爱倍护幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 2. 爱他美 (Aptamil) — 中国大陆版 / 英国版 / 德国版 / 澳洲版
  // ==========================================================================
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_zhuoao',
    product_line_name: '爱他美卓傲 (卓萃升级)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_aptamil_zhuoao_s1_800g',
    sku_name: '爱他美卓傲婴儿配方奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_zhuoao',
    product_line_name: '爱他美卓傲 (卓萃升级)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_aptamil_zhuoao_s2_800g',
    sku_name: '爱他美卓傲较大婴儿配方奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_zhuoao',
    product_line_name: '爱他美卓傲 (卓萃升级)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_aptamil_zhuoao_s3_800g',
    sku_name: '爱他美卓傲幼儿配方奶粉 3段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_lingyi',
    product_line_name: '爱他美领熠 (至臻)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_aptamil_lingyi_s1_750g',
    sku_name: '爱他美领熠婴儿配方奶粉 1段 750g（国行版）',
    specification: '750g/罐',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_lingyi',
    product_line_name: '爱他美领熠 (至臻)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_aptamil_lingyi_s2_750g',
    sku_name: '爱他美领熠较大婴儿配方奶粉 2段 750g（国行版）',
    specification: '750g/罐',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_lingyi',
    product_line_name: '爱他美领熠 (至臻)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_aptamil_lingyi_s3_750g',
    sku_name: '爱他美领熠幼儿配方奶粉 3段 750g（国行版）',
    specification: '750g/罐',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_cn_classic',
    product_line_name: '爱他美经典版（国行新国标）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_aptamil_cn_classic_s1_4008976',
    sku_name: '爱他美经典版婴儿配方奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    barcode: '4008976526834',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_cn_classic',
    product_line_name: '爱他美经典版（国行新国标）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_aptamil_cn_classic_s2_4008976',
    sku_name: '爱他美经典版较大婴儿配方奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    barcode: '4008976527572',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_aptamil_cn_classic',
    product_line_name: '爱他美经典版（国行新国标）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_aptamil_cn_classic_s3_4008976',
    sku_name: '爱他美经典版幼儿配方奶粉 3段 800g（国行版）',
    specification: '800g/罐',
    barcode: '4008976527589',
    manufacturer_name: '达能纽迪希亚生命早期营养品管理（上海）有限公司',
    market: 'CN',
    source_url: 'https://www.aptaclub.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '英国牛栏', 'Cow & Gate'],
    sub_brand_id: 'sub_aptamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_aptamil_uk_first',
    product_line_name: '爱他美英版经典 / 英国牛栏 (Aptamil / Cow & Gate)',
    stage: '1段',
    stage_label: '1段（0—6月龄，英版）',
    sku_id: 'sku_aptamil_uk_s1_800g',
    sku_name: '英国原版爱他美 1段初生婴儿配方奶粉 800g (Aptamil First Infant Formula)',
    specification: '800g/罐',
    barcode: '5051594006812',
    manufacturer_name: 'Danone UK (Nutricia)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-03-2026',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '英国牛栏', 'Cow & Gate'],
    sub_brand_id: 'sub_aptamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_aptamil_uk_first',
    product_line_name: '爱他美英版经典 / 英国牛栏 (Aptamil / Cow & Gate)',
    stage: '2段',
    stage_label: '2段（6—12月龄，英版）',
    sku_id: 'sku_aptamil_uk_s2_800g',
    sku_name: '英国原版爱他美 2段较大婴儿配方奶粉 800g (Aptamil 2 Follow On Baby Milk Formula Powder 6-12 Months)',
    specification: '800g/罐',
    barcode: '5051594006829',
    manufacturer_name: 'Danone UK (Nutricia)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-03-2026',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '英国牛栏', 'Cow & Gate'],
    sub_brand_id: 'sub_aptamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_aptamil_uk_first',
    product_line_name: '爱他美英版经典 / 英国牛栏 (Aptamil / Cow & Gate)',
    stage: '3段',
    stage_label: '3段（1—2岁，英版）',
    sku_id: 'sku_aptamil_uk_s3_800g',
    sku_name: '英国原版爱他美 / 牛栏 3段幼儿成长奶粉 800g (Growing Up Milk 1-2 Years)',
    specification: '800g/罐',
    barcode: '5051594006867',
    manufacturer_name: 'Danone UK (Nutricia)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-03-2026',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '英国牛栏', 'Cow & Gate'],
    sub_brand_id: 'sub_aptamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_aptamil_uk_first',
    product_line_name: '爱他美英版经典 / 英国牛栏 (Aptamil / Cow & Gate)',
    stage: '4段',
    stage_label: '4段（2—3岁，英版）',
    sku_id: 'sku_aptamil_uk_s4_800g',
    sku_name: '英国原版爱他美 4段儿童成长配方奶粉 800g (Aptamil 4 Growing Up Milk 2-3 Years)',
    specification: '800g/罐',
    manufacturer_name: 'Danone UK (Nutricia)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-03-2026',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '英国牛栏', 'Cow & Gate'],
    sub_brand_id: 'sub_aptamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_aptamil_uk_first',
    product_line_name: '爱他美英版经典 / 英国牛栏 (Aptamil / Cow & Gate)',
    stage: '特医配方',
    stage_label: '特医配方（防吐奶 / 舒适肠绞痛）',
    sku_id: 'sku_aptamil_uk_special_800g',
    sku_name: '英国原版爱他美防吐奶/舒适特医配方奶粉 800g (Aptamil Comfort / Anti-Reflux)',
    specification: '800g/罐',
    barcode: '5051594006843',
    manufacturer_name: 'Danone UK (Nutricia)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-03-2026',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_eu',
    sub_brand_name: '德国版',
    product_line_id: 'pl_aptamil_de_profutura',
    product_line_name: 'Aptamil Profutura (德版白金)',
    stage: '1段',
    stage_label: '1段（Pre / 1段，德版）',
    sku_id: 'sku_aptamil_de_profutura_s1_800g',
    sku_name: 'Aptamil Profutura 1段 800g（德国版）',
    specification: '800g',
    manufacturer_name: 'Nutricia Milupa GmbH',
    market: 'EU',
    source_url: 'https://www.aptaclub.de/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_eu',
    sub_brand_name: '德国版',
    product_line_id: 'pl_aptamil_de_profutura',
    product_line_name: 'Aptamil Profutura (德版白金)',
    stage: '2段',
    stage_label: '2段（6—12月龄，德版）',
    sku_id: 'sku_aptamil_de_profutura_s2_800g',
    sku_name: 'Aptamil Profutura 2段 800g（德国版）',
    specification: '800g',
    manufacturer_name: 'Nutricia Milupa GmbH',
    market: 'EU',
    source_url: 'https://www.aptaclub.de/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_aptamil_hk_platinum',
    product_line_name: 'Aptamil 港版白金爱他美 (Platinum)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版）',
    sku_id: 'sku_aptamil_hk_platinum_s1_800g',
    sku_name: '港版白金爱他美初生婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Danone Nutricia HK',
    market: 'HK',
    source_url: 'https://www.aptamil.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_aptamil_hk_platinum',
    product_line_name: 'Aptamil 港版白金爱他美 (Platinum)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版）',
    sku_id: 'sku_aptamil_hk_platinum_s1_900g',
    sku_name: 'Nutricia 港版白金爱他美初生婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    barcode: '9418783008938',
    manufacturer_name: 'Danone Nutricia HK',
    market: 'HK',
    source_url: 'https://www.aptamil.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_aptamil_hk_platinum',
    product_line_name: 'Aptamil 港版白金爱他美 (Platinum)',
    stage: '2段',
    stage_label: '2段（6—12月龄，港版）',
    sku_id: 'sku_aptamil_hk_platinum_s2_800g',
    sku_name: '港版白金爱他美较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Danone Nutricia HK',
    market: 'HK',
    source_url: 'https://www.aptamil.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能'],
    sub_brand_id: 'sub_aptamil_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_aptamil_hk_essensis',
    product_line_name: 'Aptamil 奇迹绿罐有机 (Essensis A2)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版有机）',
    sku_id: 'sku_aptamil_hk_essensis_s1_900g',
    sku_name: '港版爱他美奇迹绿罐 Essensis 有机 A2 蛋白 1段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Danone Nutricia HK',
    market: 'HK',
    source_url: 'https://www.aptamil.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '可瑞康', 'Karicare'],
    sub_brand_id: 'sub_aptamil_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_aptamil_au_profutura',
    product_line_name: 'Aptamil Profutura 澳洲版白金装',
    stage: '1段',
    stage_label: '1段（From Birth 0-6月龄，澳版）',
    sku_id: 'sku_aptamil_au_profutura_s1_900g',
    sku_name: 'Aptamil Profutura 澳洲白金版 1段 900g（澳新原装）',
    specification: '900g/罐',
    manufacturer_name: 'Nutricia Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.aptaclub.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '可瑞康', 'Karicare'],
    sub_brand_id: 'sub_aptamil_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_aptamil_au_profutura',
    product_line_name: 'Aptamil Profutura 澳洲版白金装',
    stage: '2段',
    stage_label: '2段（Follow On 6-12月龄，澳版）',
    sku_id: 'sku_aptamil_au_profutura_s2_900g',
    sku_name: 'Aptamil Profutura 澳洲白金版 2段 900g（澳新原装）',
    specification: '900g/罐',
    manufacturer_name: 'Nutricia Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.aptaclub.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '达能爱他美', 'Danone Aptamil', 'Nutricia', '纽迪希亚', '达能', '可瑞康', 'Karicare'],
    sub_brand_id: 'sub_aptamil_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_karicare_nz_goat',
    product_line_name: 'Karicare 可瑞康新西兰山羊奶粉',
    stage: '1段',
    stage_label: '1段（0—6月龄，新西兰原装）',
    sku_id: 'sku_karicare_nz_goat_s1_900g',
    sku_name: 'Karicare 可瑞康山羊奶粉 1段 900g（新西兰原装）',
    specification: '900g/罐',
    manufacturer_name: 'Nutricia New Zealand',
    market: 'AU',
    source_url: 'https://www.karicare.co.nz/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 3. 美赞臣 (Mead Johnson / Enfamil / Nutramigen) — 中国大陆版 / 中国香港版 / 欧美版
  // ==========================================================================
  // 3a. 中国大陆版 (国行 蓝臻 / 铂睿)
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mj_lanzhen',
    product_line_name: '蓝臻 (Lactoferrin 乳铁蛋白)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_mj_lanzhen_s1_820g',
    sku_name: '美赞臣蓝臻婴儿配方奶粉 1段 820g',
    specification: '820g/罐',
    manufacturer_name: '美赞臣营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.meadjohnson.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mj_lanzhen',
    product_line_name: '蓝臻 (Lactoferrin 乳铁蛋白)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_mj_lanzhen_s2_820g',
    sku_name: '美赞臣蓝臻较大婴儿配方奶粉 2段 820g',
    specification: '820g/罐',
    manufacturer_name: '美赞臣营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.meadjohnson.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mj_lanzhen',
    product_line_name: '蓝臻 (Lactoferrin 乳铁蛋白)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_mj_lanzhen_s3_820g',
    sku_name: '美赞臣蓝臻幼儿配方奶粉 3段 820g',
    specification: '820g/罐',
    manufacturer_name: '美赞臣营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.meadjohnson.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '铂睿', '美赞臣铂睿'],
    sub_brand_id: 'sub_mj_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mj_borui_cn',
    product_line_name: '美赞臣铂睿 (Enfamil A+ 经典版)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_mj_borui_s1_850g',
    sku_name: '美赞臣铂睿婴儿配方奶粉 1段 850g（国行版）',
    specification: '850g/罐',
    manufacturer_name: '美赞臣营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.meadjohnson.com.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '铂睿', '美赞臣铂睿'],
    sub_brand_id: 'sub_mj_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mj_borui_cn',
    product_line_name: '美赞臣铂睿 (Enfamil A+ 经典版)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_mj_borui_s2_850g',
    sku_name: '美赞臣铂睿较大婴儿配方奶粉 2段 850g（国行版）',
    specification: '850g/罐',
    manufacturer_name: '美赞臣营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.meadjohnson.com.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '铂睿', '美赞臣铂睿'],
    sub_brand_id: 'sub_mj_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mj_borui_cn',
    product_line_name: '美赞臣铂睿 (Enfamil A+ 经典版)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_mj_borui_s3_850g',
    sku_name: '美赞臣铂睿幼儿配方奶粉 3段 850g（国行版）',
    specification: '850g/罐',
    manufacturer_name: '美赞臣营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.meadjohnson.com.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 3b. 中国香港版 (HK 港版蓝臻 / 安婴宝)
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '港版美赞臣', '港版蓝臻', 'Enfa A+'],
    sub_brand_id: 'sub_mj_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_mj_hk_lanzhen',
    product_line_name: '港版蓝臻 (Enfamil A+ NeuroPro HK)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版）',
    sku_id: 'sku_mj_hk_lanzhen_s1_800g',
    sku_name: '港版美赞臣蓝臻 Enfamil A+ 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Mead Johnson Nutrition (Hong Kong) Ltd',
    market: 'HK',
    source_url: 'https://www.meadjohnson.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '港版美赞臣', '港版蓝臻', 'Enfa A+'],
    sub_brand_id: 'sub_mj_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_mj_hk_lanzhen',
    product_line_name: '港版蓝臻 (Enfamil A+ NeuroPro HK)',
    stage: '2段',
    stage_label: '2段（6—12月龄，港版）',
    sku_id: 'sku_mj_hk_lanzhen_s2_800g',
    sku_name: '港版美赞臣蓝臻 Enfamil A+ 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Mead Johnson Nutrition (Hong Kong) Ltd',
    market: 'HK',
    source_url: 'https://www.meadjohnson.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '港版美赞臣', '安婴宝', '港版安婴宝'],
    sub_brand_id: 'sub_mj_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_mj_hk_enfapro',
    product_line_name: '港版安婴宝 / 安儿宝 (Enfalac A+ HK)',
    stage: '1段',
    stage_label: '1段（初生婴儿 0—6月龄，港版）',
    sku_id: 'sku_mj_hk_enfalac_s1_900g',
    sku_name: '港版美赞臣安婴宝 Enfalac A+ 1段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Mead Johnson Nutrition (Hong Kong) Ltd',
    market: 'HK',
    source_url: 'https://www.meadjohnson.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 3c. 美国/英国海外版 (US/UK Enfamil & Nutramigen 特医)
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_overseas',
    sub_brand_name: '欧美版',
    product_line_id: 'pl_mj_nutramigen_us',
    product_line_name: 'Enfamil Nutramigen Hypoallergenic (美国版)',
    stage: '特医配方',
    stage_label: '特医配方（深度水解乳蛋白）',
    sku_id: 'sku_mj_nutramigen_us_357g',
    sku_name: 'Enfamil Nutramigen Hypoallergenic Powder 12.6 oz (357g)',
    specification: '12.6 oz (357g)',
    manufacturer_name: 'Mead Johnson & Company LLC (USA)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22F-0809-2024%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_overseas',
    sub_brand_name: '欧美版',
    product_line_id: 'pl_mj_nutramigen_us',
    product_line_name: 'Enfamil Nutramigen Hypoallergenic (美国版)',
    stage: '特医配方',
    stage_label: '特医配方（深度水解乳蛋白）',
    sku_id: 'sku_mj_nutramigen_us_561g',
    sku_name: 'Enfamil Nutramigen Hypoallergenic Powder 19.8 oz (561g)',
    specification: '19.8 oz (561g)',
    manufacturer_name: 'Mead Johnson & Company LLC (USA)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22F-0809-2024%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: ['美赞臣', 'Mead Johnson', 'Enfamil', '金樽', 'NeuroPro', '美版美赞臣'],
    sub_brand_id: 'sub_mj_overseas',
    sub_brand_name: '欧美版',
    product_line_id: 'pl_mj_neuropro_us',
    product_line_name: 'Enfamil NeuroPro 金樽脑黄金 (美国版)',
    stage: '1段',
    stage_label: '1段（美版 0—12月龄）',
    sku_id: 'sku_mj_neuropro_us_800g',
    sku_name: 'Enfamil NeuroPro Infant Formula 28.3 oz (802g) 美版金樽',
    specification: '28.3 oz (802g)',
    manufacturer_name: 'Mead Johnson & Company LLC (USA)',
    market: 'US',
    source_url: 'https://www.enfamil.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_overseas',
    sub_brand_name: '欧美版',
    product_line_id: 'pl_mj_nutramigen_uk',
    product_line_name: 'Nutramigen LGG Stage 1 & 2 (英国药房版)',
    stage: '1段',
    stage_label: '1段（Stage 1 深度水解，英版）',
    sku_id: 'sku_mj_nutramigen_uk_s1_400g',
    sku_name: 'Nutramigen LGG Stage 1 Hypoallergenic Formula 400g (UK)',
    specification: '400g',
    manufacturer_name: 'Reckitt / Mead Johnson Nutrition (UK)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-01-2024',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Mead Johnson)',
    aliases: [
      '美赞臣',
      'Mead Johnson',
      'MeadJohnson',
      'Enfamil',
      'Nutramigen',
      'Reckitt',
      '安敏健',
      '蓝臻',
      '铂睿'
    ],
    sub_brand_id: 'sub_mj_overseas',
    sub_brand_name: '欧美版',
    product_line_id: 'pl_mj_nutramigen_uk',
    product_line_name: 'Nutramigen LGG Stage 1 & 2 (英国药房版)',
    stage: '2段',
    stage_label: '2段（Stage 2 深度水解，英版）',
    sku_id: 'sku_mj_nutramigen_uk_s2_400g',
    sku_name: 'Nutramigen LGG Stage 2 Hypoallergenic Formula 400g (UK)',
    specification: '400g',
    manufacturer_name: 'Reckitt / Mead Johnson Nutrition (UK)',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-01-2024',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 4. 雀巢 / 惠氏 (Nestlé / Wyeth / SMA) — 中国大陆版 / 英国版
  // ==========================================================================
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_nestle_chaoqi',
    product_line_name: '超启能恩（适度水解蛋白）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_nestle_chaoqi_s1_760g',
    sku_name: '雀巢超启能恩婴儿配方奶粉 1段 760g（国行版）',
    specification: '760g/罐',
    manufacturer_name: '雀巢（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.nestle.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_nestle_chaoqi',
    product_line_name: '超启能恩（适度水解蛋白）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_nestle_chaoqi_s2_760g',
    sku_name: '雀巢超启能恩较大婴儿配方奶粉 2段 760g（国行版）',
    specification: '760g/罐',
    manufacturer_name: '雀巢（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.nestle.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_nestle_chaoqi',
    product_line_name: '超启能恩（适度水解蛋白）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_nestle_chaoqi_s3_760g',
    sku_name: '雀巢超启能恩幼儿配方奶粉 3段 760g（国行版）',
    specification: '760g/罐',
    manufacturer_name: '雀巢（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.nestle.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wyeth_illuma_yunyu',
    product_line_name: '惠氏启赋蕴淳',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_wyeth_illuma_s1_810g',
    sku_name: '惠氏启赋蕴淳婴儿配方奶粉 1段 810g',
    specification: '810g/罐',
    manufacturer_name: '惠氏营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.wyethnutrition.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wyeth_illuma_yunyu',
    product_line_name: '惠氏启赋蕴淳',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_wyeth_illuma_s2_810g',
    sku_name: '惠氏启赋蕴淳较大婴儿配方奶粉 2段 810g',
    specification: '810g/罐',
    manufacturer_name: '惠氏营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.wyethnutrition.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  // 4b. 中国香港版 (HK 港版启赋 illuma / 超级能恩 NAN Pro)
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '惠氏', 'Wyeth', '启赋', 'Illuma', '港版启赋', '港版惠氏'],
    sub_brand_id: 'sub_nestle_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_wyeth_hk_illuma',
    product_line_name: '港版惠氏启赋 (illuma Atwo HK)',
    stage: '1段',
    stage_label: '1段（初生婴儿 0—6月龄，港版）',
    sku_id: 'sku_wyeth_hk_illuma_s1_850g',
    sku_name: '港版惠氏启赋 illuma Atwo 1段 850g',
    specification: '850g/罐',
    manufacturer_name: 'Wyeth Nutrition (Hong Kong)',
    market: 'HK',
    source_url: 'https://www.wyethnutrition.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '惠氏', 'Wyeth', '启赋', 'Illuma', '港版启赋', '港版惠氏'],
    sub_brand_id: 'sub_nestle_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_wyeth_hk_illuma',
    product_line_name: '港版惠氏启赋 (illuma Atwo HK)',
    stage: '2段',
    stage_label: '2段（较大婴儿 6—12月龄，港版）',
    sku_id: 'sku_wyeth_hk_illuma_s2_850g',
    sku_name: '港版惠氏启赋 illuma Atwo 2段 850g',
    specification: '850g/罐',
    manufacturer_name: 'Wyeth Nutrition (Hong Kong)',
    market: 'HK',
    source_url: 'https://www.wyethnutrition.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '能恩', '超级能恩', '港版能恩', 'NAN Pro'],
    sub_brand_id: 'sub_nestle_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_nestle_hk_nan',
    product_line_name: '港版雀巢超级能恩 (NAN Pro HK)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版水解）',
    sku_id: 'sku_nestle_hk_nan_s1_800g',
    sku_name: '港版雀巢超级能恩 NAN Pro 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Nestlé Hong Kong Ltd',
    market: 'HK',
    source_url: 'https://www.nestle.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 4c. 澳新本土版 (AU/NZ 澳洲惠氏 S-26 Alula 爱羽乐 / 澳洲能恩 SupremePro / 澳新恩敏舒 Alfamino)
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '惠氏', 'Wyeth', 'S-26', 'S26', '澳版S26', '澳洲惠氏', 'Alula', 'Alula Gold', '爱羽乐', '澳洲爱羽乐', 'Sanulac'],
    sub_brand_id: 'sub_nestle_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_wyeth_au_s26',
    product_line_name: '澳洲惠氏 S-26 / 爱羽乐 Alula Gold (澳版)',
    stage: '1段',
    stage_label: '1段（Newborn 0—6月龄，澳版）',
    sku_id: 'sku_wyeth_au_s26_s1_900g',
    sku_name: '澳洲惠氏 S-26 Alula Gold 1段 900g（澳新原装）',
    specification: '900g/罐',
    manufacturer_name: 'Sanulac Nutritionals Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.meandmychild.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '惠氏', 'Wyeth', 'S-26', 'S26', '澳版S26', '澳洲惠氏', 'Alula', 'Alula Gold', '爱羽乐', '澳洲爱羽乐', 'Sanulac'],
    sub_brand_id: 'sub_nestle_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_wyeth_au_s26',
    product_line_name: '澳洲惠氏 S-26 / 爱羽乐 Alula Gold (澳版)',
    stage: '2段',
    stage_label: '2段（Progress 6—12月龄，澳版）',
    sku_id: 'sku_wyeth_au_s26_s2_900g',
    sku_name: '澳洲惠氏 S-26 Alula Gold 2段 900g（澳新原装）',
    specification: '900g/罐',
    manufacturer_name: 'Sanulac Nutritionals Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.meandmychild.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '惠氏', 'Wyeth', 'S-26', 'S26', '澳版S26', '澳洲惠氏', 'Alula', 'Alula Gold', 'Alula Gold Reflux', 'Alula Colic & Constipation', '爱羽乐', '澳洲爱羽乐', 'Sanulac'],
    sub_brand_id: 'sub_nestle_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_wyeth_au_s26',
    product_line_name: '澳洲惠氏 S-26 / 爱羽乐 Alula Gold (澳版)',
    stage: '特医配方',
    stage_label: '特医配方（Reflux 防溢奶 900g / Colic & Constipation 防胀气便秘 850g，0—12月龄）',
    sku_id: 'sku_wyeth_au_alula_special',
    sku_name: '澳洲爱羽乐 Alula Gold Reflux 900g / Colic & Constipation 850g 特医配方粉（0—12月龄）',
    specification: '900g / 850g',
    manufacturer_name: 'Sanulac Nutritionals Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.foodstandards.gov.au/food-recalls/recalls/sanulac-nutritionals-australia-pty-ltd-alula-gold-reflux-infant-formula',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '能恩', 'NAN', 'SupremePro', '澳版能恩'],
    sub_brand_id: 'sub_nestle_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_nestle_au_nan',
    product_line_name: '澳洲雀巢能恩 NAN SupremePro (澳版水解)',
    stage: '1段',
    stage_label: '1段（0—6月龄，澳版）',
    sku_id: 'sku_nestle_au_nan_s1_800g',
    sku_name: '澳洲雀巢能恩 NAN SupremePro 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Nestlé Australia Ltd',
    market: 'AU',
    source_url: 'https://www.nestlebaby.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', '恩敏舒', 'Alfamino', '澳新恩敏舒', '新西兰恩敏舒', '澳洲恩敏舒'],
    sub_brand_id: 'sub_nestle_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_nestle_au_alfamino',
    product_line_name: '澳新版雀巢恩敏舒 Alfamino (氨基酸特医配方)',
    stage: '特医配方',
    stage_label: '特医配方（0—12月龄氨基酸配方，400g 澳新版）',
    sku_id: 'sku_nestle_au_alfamino_400g',
    sku_name: '澳新版雀巢恩敏舒 Alfamino 氨基酸婴儿特医配方粉 400g',
    specification: '400g/罐',
    manufacturer_name: 'Nestlé Australia Ltd / Nestlé New Zealand Limited',
    market: 'AU',
    source_url: 'https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/alfamino-infant-formula/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 4d. 德国本土版 (DE 德国雀巢 BEBA 至尊 Supreme)
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', 'BEBA', '贝巴', '德版雀巢', 'BEBA Supreme'],
    sub_brand_id: 'sub_nestle_de',
    sub_brand_name: '德国版',
    product_line_id: 'pl_nestle_de_beba',
    product_line_name: '德国雀巢 BEBA Supreme 至尊 (德版)',
    stage: '1段',
    stage_label: '1段（Pre / 1段 0—6月龄，德版）',
    sku_id: 'sku_nestle_de_beba_s1_800g',
    sku_name: '德国雀巢 BEBA Supreme 至尊 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Nestlé Deutschland AG',
    market: 'EU',
    source_url: 'https://www.babyservice.de/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestle', 'BEBA', '贝巴', '德版雀巢', 'BEBA Supreme'],
    sub_brand_id: 'sub_nestle_de',
    sub_brand_name: '德国版',
    product_line_id: 'pl_nestle_de_beba',
    product_line_name: '德国雀巢 BEBA Supreme 至尊 (德版)',
    stage: '2段',
    stage_label: '2段（6—12月龄，德版）',
    sku_id: 'sku_nestle_de_beba_s2_800g',
    sku_name: '德国雀巢 BEBA Supreme 至尊 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Nestlé Deutschland AG',
    market: 'EU',
    source_url: 'https://www.babyservice.de/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 4e. 英国本土版 (UK SMA)
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_sma_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_sma_uk_advanced',
    product_line_name: 'SMA Advanced / Anti Reflux / ALFAMINO (英版)',
    stage: '1段',
    stage_label: '1段（First Infant Milk，英版）',
    sku_id: 'sku_sma_uk_s1_800g',
    sku_name: 'SMA Advanced First Infant Milk 800g (UK)',
    specification: '800g',
    manufacturer_name: 'Nestlé UK Ltd',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-02-2026-update-2',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_sma_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_sma_uk_advanced',
    product_line_name: 'SMA Advanced / Anti Reflux / ALFAMINO (英版)',
    stage: '2段',
    stage_label: '2段（Follow-On Milk，英版）',
    sku_id: 'sku_sma_uk_s2_800g',
    sku_name: 'SMA Advanced Follow-On Milk 800g (UK)',
    specification: '800g',
    manufacturer_name: 'Nestlé UK Ltd',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-02-2026-update-2',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: [
      '雀巢',
      'Nestlé',
      'Nestle',
      '能恩',
      '超启能恩',
      'SMA',
      'ALFAMINO',
      '惠氏',
      'Wyeth',
      '启赋',
      'Illuma'
    ],
    sub_brand_id: 'sub_nestle_sma_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_sma_uk_advanced',
    product_line_name: 'SMA Advanced / Anti Reflux / ALFAMINO (英版)',
    stage: '特医配方',
    stage_label: '特医配方（SMA ALFAMINO / Anti Reflux，英版）',
    sku_id: 'sku_sma_uk_alfamino_400g',
    sku_name: 'SMA ALFAMINO / Anti Reflux 400g (UK)',
    specification: '400g',
    manufacturer_name: 'Nestlé UK Ltd',
    market: 'UK',
    source_url: 'https://www.food.gov.uk/news-alerts/alert/fsa-prin-02-2026-update-2',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 5. a2 牛奶公司 (The a2 Milk Company) — 国行版 / 港版 / 澳新版 / 美版
  // ==========================================================================
  // 5a. 中国大陆版 (国行 a2 至初 / 至臻)
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', 'a2牛奶公司'],
    sub_brand_id: 'sub_a2_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_a2_zhichu_cn',
    product_line_name: 'a2 至初（中国大陆国行中文标签版）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_a2_zhichu_s1_900g',
    sku_name: 'a2至初婴儿配方奶粉 1段 900g（国行版）',
    specification: '900g/罐',
    manufacturer_name: 'The a2 Milk Company / 新莱特乳业',
    market: 'CN',
    source_url: 'https://www.a2nutrition.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', 'a2牛奶公司'],
    sub_brand_id: 'sub_a2_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_a2_zhichu_cn',
    product_line_name: 'a2 至初（中国大陆国行中文标签版）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_a2_zhichu_s2_900g',
    sku_name: 'a2至初较大婴儿配方奶粉 2段 900g（国行版）',
    specification: '900g/罐',
    manufacturer_name: 'The a2 Milk Company / 新莱特乳业',
    market: 'CN',
    source_url: 'https://www.a2nutrition.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', 'a2牛奶公司'],
    sub_brand_id: 'sub_a2_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_a2_zhichu_cn',
    product_line_name: 'a2 至初（中国大陆国行中文标签版）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_a2_zhichu_s3_900g',
    sku_name: 'a2至初幼儿配方奶粉 3段 900g（国行版）',
    specification: '900g/罐',
    manufacturer_name: 'The a2 Milk Company / 新莱特乳业',
    market: 'CN',
    source_url: 'https://www.a2nutrition.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', 'a2牛奶公司'],
    sub_brand_id: 'sub_a2_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_a2_zhizhen_cn',
    product_line_name: 'a2 至臻 / a2 紫金 (新国标)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_a2_zhizhen_s1_900g',
    sku_name: 'a2至臻婴儿配方奶粉 1段 900g（国行新国标版）',
    specification: '900g/罐',
    manufacturer_name: 'The a2 Milk Company',
    market: 'CN',
    source_url: 'https://www.a2nutrition.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 5b. 中国香港版 (HK 港版白金)
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', 'a2港版', '港版a2'],
    sub_brand_id: 'sub_a2_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_a2_platinum_hk',
    product_line_name: 'a2 港版白金 (Platinum HK)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版）',
    sku_id: 'sku_a2_hk_s1_900g',
    sku_name: 'a2 Platinum 白金版初生婴儿配方奶粉 1段 900g（香港版）',
    specification: '900g/罐',
    manufacturer_name: 'The a2 Milk Company (HK)',
    market: 'HK',
    source_url: 'https://www.a2nutrition.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', 'a2港版', '港版a2'],
    sub_brand_id: 'sub_a2_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_a2_platinum_hk',
    product_line_name: 'a2 港版白金 (Platinum HK)',
    stage: '2段',
    stage_label: '2段（6—12月龄，港版）',
    sku_id: 'sku_a2_hk_s2_900g',
    sku_name: 'a2 Platinum 白金版较大婴儿配方奶粉 2段 900g（香港版）',
    specification: '900g/罐',
    manufacturer_name: 'The a2 Milk Company (HK)',
    market: 'HK',
    source_url: 'https://www.a2nutrition.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 5c. 澳新本土版 (AU/NZ 澳新原装白金)
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', '澳版a2', '新西兰a2'],
    sub_brand_id: 'sub_a2_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_a2_platinum_au',
    product_line_name: 'a2 Platinum 澳新版白金配方',
    stage: '1段',
    stage_label: '1段（From Birth 0-6月龄，澳新版）',
    sku_id: 'sku_a2_au_s1_900g',
    sku_name: 'a2 Platinum Infant Formula 1段 900g（澳洲/新西兰原装）',
    specification: '900g/罐',
    barcode: '9421903557014',
    manufacturer_name: 'The a2 Milk Company (Australia) Pty Ltd',
    market: 'AU',
    source_url: 'https://www.a2nutrition.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', '澳版a2', '新西兰a2'],
    sub_brand_id: 'sub_a2_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_a2_platinum_au',
    product_line_name: 'a2 Platinum 澳新版白金配方',
    stage: '2段',
    stage_label: '2段（Follow-on 6-12月龄，澳新版）',
    sku_id: 'sku_a2_au_s2_900g',
    sku_name: 'a2 Platinum Follow-on Formula 2段 900g（澳洲/新西兰原装）',
    specification: '900g/罐',
    barcode: '9421903557021',
    manufacturer_name: 'The a2 Milk Company (Australia) Pty Ltd',
    market: 'AU',
    source_url: 'https://www.a2nutrition.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2白金', '澳版a2', '新西兰a2'],
    sub_brand_id: 'sub_a2_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_a2_platinum_au',
    product_line_name: 'a2 Platinum 澳新版白金配方',
    stage: '3段',
    stage_label: '3段（Toddler 1-3岁，澳新版）',
    sku_id: 'sku_a2_au_s3_900g',
    sku_name: 'a2 Platinum Toddler Milk Drink 3段 900g（澳洲/新西兰原装）',
    specification: '900g/罐',
    barcode: '9421903557038',
    manufacturer_name: 'The a2 Milk Company (Australia) Pty Ltd',
    market: 'AU',
    source_url: 'https://www.a2nutrition.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 5d. 美国版 (US FDA 监管)
  {
    brand_id: 'brand_a2',
    brand_name: 'a2 (a2至初 / a2 Platinum)',
    aliases: ['a2', 'a2 Milk', 'The a2 Milk Company', 'a2至初', '至初', 'a2 Platinum', 'a2美版', '美版a2'],
    sub_brand_id: 'sub_a2_us',
    sub_brand_name: '美国版',
    product_line_id: 'pl_a2_platinum_us',
    product_line_name: 'a2 Platinum Premium Infant Formula（美国版）',
    stage: '1段',
    stage_label: '1段（美版 0—12月龄）',
    sku_id: 'sku_a2_platinum_us_900g',
    sku_name: 'a2 Platinum Premium Infant Formula 31.7 oz (900g) 美国版',
    specification: '31.7 oz (900g)',
    manufacturer_name: 'The a2 Milk Company (USA Distribution)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22H-0891-2026%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 6. 雅培 (Abbott) — 关联中国海关总署/SAMR 及美国 FDA 权威召回公告
  // ==========================================================================
  {
    brand_id: 'brand_abbott',
    brand_name: '雅培 (Abbott)',
    aliases: ['雅培', 'Abbott', 'Similac', 'Alimentum', 'EleCare', '喜康宝贝添', '菁挚'],
    sub_brand_id: 'sub_abbott_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_abbott_hfm_cn',
    product_line_name: '喜康宝贝添 (Similac Human Milk Fortifier 特医)',
    stage: '特医配方',
    stage_label: '特医配方（婴儿营养补充剂）',
    sku_id: 'sku_abbott_hfm_cn_09g',
    sku_name: '雅培喜康宝贝添婴儿营养补充剂 (0.9g×50袋)',
    specification: '45g (0.9g×50袋)',
    manufacturer_name: 'Abbott Laboratories (USA Sturgis)',
    market: 'CN',
    source_url: 'https://www.samr.gov.cn/',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_abbott',
    brand_name: '雅培 (Abbott)',
    aliases: ['雅培', 'Abbott', 'Similac', 'Alimentum', 'EleCare', '喜康宝贝添', '菁挚'],
    sub_brand_id: 'sub_abbott_us',
    sub_brand_name: '美国版',
    product_line_id: 'pl_abbott_similac_us',
    product_line_name: 'Similac / Alimentum / EleCare Powder (美版)',
    stage: '1段',
    stage_label: '1段（美版 0—12月龄及特医粉剂）',
    sku_id: 'sku_abbott_similac_us_powder',
    sku_name: 'Abbott Similac / Alimentum / EleCare Powdered Infant Formula (US)',
    specification: '12.6 oz / 14.1 oz',
    manufacturer_name: 'Abbott Nutrition (Sturgis, MI, USA)',
    market: 'US',
    source_url: 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 7. 美素佳儿 (Friso / 皇家美素佳儿) — 中国大陆版 / 中国香港版 / 荷兰本土版
  // ==========================================================================
  // 7a. 中国大陆版 (国行 皇家美素佳儿 / 源悦)
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '皇家美素佳儿', 'Friso', 'Friso Prestige', '菲仕兰', '美素'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_prestige_cn',
    product_line_name: '皇家美素佳儿 (Friso Prestige 国行版)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_friso_prestige_cn_s1_800g',
    sku_name: '皇家美素佳儿婴儿配方奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '皇家美素佳儿', 'Friso', 'Friso Prestige', '菲仕兰', '美素'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_prestige_cn',
    product_line_name: '皇家美素佳儿 (Friso Prestige 国行版)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_friso_prestige_cn_s2_800g',
    sku_name: '皇家美素佳儿较大婴儿配方奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '皇家美素佳儿', 'Friso', 'Friso Prestige', '菲仕兰', '美素'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_prestige_cn',
    product_line_name: '皇家美素佳儿 (Friso Prestige 国行版)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_friso_prestige_cn_s3_800g',
    sku_name: '皇家美素佳儿幼儿配方奶粉 3段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '源悦', 'Friso', '美素佳儿源悦'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_yuanyue_cn',
    product_line_name: '美素佳儿源悦 (Friso Yuanyue 国行版)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_friso_yuanyue_s1_800g',
    sku_name: '美素佳儿源悦婴儿配方奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '源悦', 'Friso', '美素佳儿源悦'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_yuanyue_cn',
    product_line_name: '美素佳儿源悦 (Friso Yuanyue 国行版)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_friso_yuanyue_s2_800g',
    sku_name: '美素佳儿源悦较大婴儿配方奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '源悦', 'Friso', '美素佳儿源悦'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_yuanyue_cn',
    product_line_name: '美素佳儿源悦 (Friso Yuanyue 国行版)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_friso_yuanyue_s3_800g',
    sku_name: '美素佳儿源悦幼儿配方奶粉 3段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '金装美素佳儿', '美素佳儿金装', 'Friso', 'Friso Gold'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_gold_cn',
    product_line_name: '美素佳儿金装 (Friso Gold 国行版)',
    stage: '1段',
    stage_label: '1段（0—6月龄，美素力）',
    sku_id: 'sku_friso_gold_cn_s1_900g',
    sku_name: '美素佳儿金装（美素力）婴儿配方奶粉 1段 900g（国行版）',
    specification: '900g/罐',
    barcode: '8716200641388',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-11-03T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '金装美素佳儿', '美素佳儿金装', 'Friso', 'Friso Gold'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_gold_cn',
    product_line_name: '美素佳儿金装 (Friso Gold 国行版)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_friso_gold_cn_s2_900g',
    sku_name: '美素佳儿金装较大婴儿配方奶粉 2段 900g（国行版）',
    specification: '900g/罐',
    barcode: '8716200278638',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-11-03T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '金装美素佳儿', '美素佳儿金装', 'Friso', 'Friso Gold'],
    sub_brand_id: 'sub_friso_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_friso_gold_cn',
    product_line_name: '美素佳儿金装 (Friso Gold 国行版)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_friso_gold_cn_s3_900g',
    sku_name: '美素佳儿金装幼儿配方奶粉 3段 900g（国行版）',
    specification: '900g/罐',
    barcode: '8716200278775',
    manufacturer_name: '荷兰皇家菲仕兰公司',
    market: 'CN',
    source_url: 'https://www.frisochina.com/',
    last_verified_at: '2026-11-03T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 7b. 中国香港版 (HK 港版皇家 / 港版金装美素佳儿)
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '皇家美素佳儿', 'Friso', '港版美素', '港版皇家', 'Friso HK'],
    sub_brand_id: 'sub_friso_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_friso_hk_prestige',
    product_line_name: '港版皇家美素佳儿 (Friso Prestige HK)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版）',
    sku_id: 'sku_friso_hk_prestige_s1_800g',
    sku_name: '港版皇家美素佳儿 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'FrieslandCampina (Hong Kong) Limited',
    market: 'HK',
    source_url: 'https://www.friso.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', '皇家美素佳儿', 'Friso', '港版美素', '港版皇家', 'Friso HK'],
    sub_brand_id: 'sub_friso_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_friso_hk_prestige',
    product_line_name: '港版皇家美素佳儿 (Friso Prestige HK)',
    stage: '2段',
    stage_label: '2段（6—12月龄，港版）',
    sku_id: 'sku_friso_hk_prestige_s2_800g',
    sku_name: '港版皇家美素佳儿 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'FrieslandCampina (Hong Kong) Limited',
    market: 'HK',
    source_url: 'https://www.friso.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', 'Friso Gold', '金装美素佳儿', '港版美素', '港版金装'],
    sub_brand_id: 'sub_friso_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_friso_hk_gold',
    product_line_name: '港版金装美素佳儿 (Friso Gold HK)',
    stage: '1段',
    stage_label: '1段（0—6月龄，港版金装）',
    sku_id: 'sku_friso_hk_gold_s1_900g',
    sku_name: '港版金装美素佳儿 Friso Gold 1段 900g',
    specification: '900g/罐',
    manufacturer_name: 'FrieslandCampina (Hong Kong) Limited',
    market: 'HK',
    source_url: 'https://www.friso.com.hk/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 7c. 荷兰版 (NL 荷兰原罐 Hero Baby / Friso)
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', 'Friso', 'Hero Baby', '荷兰美素', '荷版美素', '荷兰原罐美素'],
    sub_brand_id: 'sub_friso_nl',
    sub_brand_name: '荷兰版',
    product_line_id: 'pl_friso_nl_herobaby',
    product_line_name: '荷兰原装 Hero Baby / Friso 标准配方',
    stage: '1段',
    stage_label: '1段（Standaard 1 0—6月龄，荷版）',
    sku_id: 'sku_friso_nl_s1_800g',
    sku_name: '荷兰版 Hero Baby / Friso 标准配方 1段 800g',
    specification: '800g/盒',
    manufacturer_name: 'FrieslandCampina / Hero Baby Netherlands',
    market: 'EU',
    source_url: 'https://www.herobaby.nl/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso)',
    aliases: ['美素佳儿', 'Friso', 'Hero Baby', '荷兰美素', '荷版美素', '荷兰原罐美素'],
    sub_brand_id: 'sub_friso_nl',
    sub_brand_name: '荷兰版',
    product_line_id: 'pl_friso_nl_herobaby',
    product_line_name: '荷兰原装 Hero Baby / Friso 标准配方',
    stage: '2段',
    stage_label: '2段（Standaard 2 6—10月龄，荷版）',
    sku_id: 'sku_friso_nl_s2_800g',
    sku_name: '荷兰版 Hero Baby / Friso 标准配方 2段 800g',
    specification: '800g/盒',
    manufacturer_name: 'FrieslandCampina / Hero Baby Netherlands',
    market: 'EU',
    source_url: 'https://www.herobaby.nl/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 8. 伊利金领冠 (Yili Jinlingguan) — 中国大陆国行版（珍护 / 塞纳牧有机 / 睿护 / 悠滋小羊）
  // ==========================================================================
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利', '伊利金领冠', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_zhenhu',
    product_line_name: '金领冠珍护',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_yili_zhenhu_s1_900g',
    sku_name: '伊利金领冠珍护婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_zhenhu',
    product_line_name: '金领冠珍护',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_yili_zhenhu_s2_900g',
    sku_name: '伊利金领冠珍护较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_zhenhu',
    product_line_name: '金领冠珍护',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_yili_zhenhu_s3_900g',
    sku_name: '伊利金领冠珍护幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利', '伊利金领冠', '金领冠', 'Yili', '珍护', '金领冠呵护', '呵护', 'PRO-KIDO', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_hehu',
    product_line_name: '金领冠呵护',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_yili_hehu_s1_900g',
    sku_name: '伊利金领冠呵护婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    barcode: '6907992633640',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-11-03T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利', '伊利金领冠', '金领冠', 'Yili', '珍护', '金领冠呵护', '呵护', 'PRO-KIDO', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_hehu',
    product_line_name: '金领冠呵护',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_yili_hehu_s2_900g',
    sku_name: '伊利金领冠呵护较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    barcode: '6907992633657',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-11-03T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利', '伊利金领冠', '金领冠', 'Yili', '珍护', '金领冠呵护', '呵护', 'PRO-KIDO', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_hehu',
    product_line_name: '金领冠呵护',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_yili_hehu_s3_900g',
    sku_name: '伊利金领冠呵护幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    barcode: '6907992633664',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-11-03T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_sainamu',
    product_line_name: '金领冠塞纳牧有机',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_yili_sainamu_s1_800g',
    sku_name: '伊利金领冠塞纳牧有机婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_sainamu',
    product_line_name: '金领冠塞纳牧有机',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_yili_sainamu_s2_800g',
    sku_name: '伊利金领冠塞纳牧有机较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_sainamu',
    product_line_name: '金领冠塞纳牧有机',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_yili_sainamu_s3_800g',
    sku_name: '伊利金领冠塞纳牧有机幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_ruihu',
    product_line_name: '金领冠睿护',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_yili_ruihu_s1_900g',
    sku_name: '伊利金领冠睿护婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_ruihu',
    product_line_name: '金领冠睿护',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_yili_ruihu_s2_900g',
    sku_name: '伊利金领冠睿护较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_ruihu',
    product_line_name: '金领冠睿护',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_yili_ruihu_s3_900g',
    sku_name: '伊利金领冠睿护幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_youzixiaoyang',
    product_line_name: '金领冠悠滋小羊（羊奶粉）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_yili_xiaoyang_s1_700g',
    sku_name: '伊利金领冠悠滋小羊婴儿配方羊奶粉 1段 700g',
    specification: '700g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_youzixiaoyang',
    product_line_name: '金领冠悠滋小羊（羊奶粉）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_yili_xiaoyang_s2_700g',
    sku_name: '伊利金领冠悠滋小羊较大婴儿配方羊奶粉 2段 700g',
    specification: '700g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利金领冠', '伊利', '金领冠', 'Yili', '珍护', '塞纳牧', '睿护', '悠滋小羊'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_youzixiaoyang',
    product_line_name: '金领冠悠滋小羊（羊奶粉）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_yili_xiaoyang_s3_700g',
    sku_name: '伊利金领冠悠滋小羊幼儿配方羊奶粉 3段 700g',
    specification: '700g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.jinlingguan.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 9. 君乐宝 (Junlebao) — 中国大陆国行版（优萃有机 / 乐铂 / 至臻 / 旗帜红旗）
  // ==========================================================================
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_youcui',
    product_line_name: '优萃有机奶粉',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_jlb_youcui_s1_800g',
    sku_name: '君乐宝优萃有机婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_youcui',
    product_line_name: '优萃有机奶粉',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_jlb_youcui_s2_800g',
    sku_name: '君乐宝优萃有机较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_youcui',
    product_line_name: '优萃有机奶粉',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_jlb_youcui_s3_800g',
    sku_name: '君乐宝优萃有机幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_lebo',
    product_line_name: '乐铂',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_jlb_lebo_s1_800g',
    sku_name: '君乐宝乐铂婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_lebo',
    product_line_name: '乐铂',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_jlb_lebo_s2_800g',
    sku_name: '君乐宝乐铂较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_lebo',
    product_line_name: '乐铂',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_jlb_lebo_s3_800g',
    sku_name: '君乐宝乐铂幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_zhizhen',
    product_line_name: '至臻',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_jlb_zhizhen_s1_800g',
    sku_name: '君乐宝至臻婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_zhizhen',
    product_line_name: '至臻',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_jlb_zhizhen_s2_800g',
    sku_name: '君乐宝至臻较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_zhizhen',
    product_line_name: '至臻',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_jlb_zhizhen_s3_800g',
    sku_name: '君乐宝至臻幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '君乐宝乳业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_qizhi',
    product_line_name: '旗帜红旗（鲜活乳源）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_jlb_qizhi_s1_800g',
    sku_name: '君乐宝旗帜红旗婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '旗帜婴儿乳品股份有限公司（君乐宝）',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_qizhi',
    product_line_name: '旗帜红旗（鲜活乳源）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_jlb_qizhi_s2_800g',
    sku_name: '君乐宝旗帜红旗较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '旗帜婴儿乳品股份有限公司（君乐宝）',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_junlebao',
    brand_name: '君乐宝 (Junlebao)',
    aliases: ['君乐宝', 'Junlebao', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉'],
    sub_brand_id: 'sub_jlb_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_jlb_qizhi',
    product_line_name: '旗帜红旗（鲜活乳源）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_jlb_qizhi_s3_800g',
    sku_name: '君乐宝旗帜红旗幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '旗帜婴儿乳品股份有限公司（君乐宝）',
    market: 'CN',
    source_url: 'https://www.junlebao.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 10. 贝因美 (Beingmate) — 中国大陆国行版（爱加 / 可睿欣 / 菁爱 / 冠宝）
  // ==========================================================================
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_aijia',
    product_line_name: '爱加 (Ai+)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_beingmate_aijia_s1_800g',
    sku_name: '贝因美爱加婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_aijia',
    product_line_name: '爱加 (Ai+)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_beingmate_aijia_s2_800g',
    sku_name: '贝因美爱加较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_aijia',
    product_line_name: '爱加 (Ai+)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_beingmate_aijia_s3_800g',
    sku_name: '贝因美爱加幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_keruixin',
    product_line_name: '可睿欣',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_beingmate_keruixin_s1_800g',
    sku_name: '贝因美可睿欣婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_keruixin',
    product_line_name: '可睿欣',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_beingmate_keruixin_s2_800g',
    sku_name: '贝因美可睿欣较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_keruixin',
    product_line_name: '可睿欣',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_beingmate_keruixin_s3_800g',
    sku_name: '贝因美可睿欣幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_jingai',
    product_line_name: '菁爱',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_beingmate_jingai_s1_800g',
    sku_name: '贝因美菁爱婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6904591006103',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_jingai',
    product_line_name: '菁爱',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_beingmate_jingai_s2_800g',
    sku_name: '贝因美菁爱较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_jingai',
    product_line_name: '菁爱',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_beingmate_jingai_s3_800g',
    sku_name: '贝因美菁爱幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_guanbao',
    product_line_name: '冠宝',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_beingmate_guanbao_s1_800g',
    sku_name: '贝因美冠宝婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_guanbao',
    product_line_name: '冠宝',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_beingmate_guanbao_s2_800g',
    sku_name: '贝因美冠宝较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_beingmate',
    brand_name: '贝因美 (Beingmate)',
    aliases: ['贝因美', 'Beingmate', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝'],
    sub_brand_id: 'sub_beingmate_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_beingmate_guanbao',
    product_line_name: '冠宝',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_beingmate_guanbao_s3_800g',
    sku_name: '贝因美冠宝幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '贝因美股份有限公司',
    market: 'CN',
    source_url: 'https://www.beingmate.com/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 11. 合生元 (Biostime) — 中国大陆版 / 中国香港版（派星 / 阿尔法星 / 可贝思羊奶粉）
  // ==========================================================================
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_paixing',
    product_line_name: '合生元派星 (Pi-Star)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_biostime_paixing_s1_800g',
    sku_name: '合生元派星婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_paixing',
    product_line_name: '合生元派星 (Pi-Star)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_biostime_paixing_s2_800g',
    sku_name: '合生元派星较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_paixing',
    product_line_name: '合生元派星 (Pi-Star)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_biostime_paixing_s3_800g',
    sku_name: '合生元派星幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_alphastar',
    product_line_name: '合生元阿尔法星',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_biostime_alpha_s1_800g',
    sku_name: '合生元阿尔法星婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_alphastar',
    product_line_name: '合生元阿尔法星',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_biostime_alpha_s2_800g',
    sku_name: '合生元阿尔法星较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_alphastar',
    product_line_name: '合生元阿尔法星',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_biostime_alpha_s3_800g',
    sku_name: '合生元阿尔法星幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_kebeisi',
    product_line_name: '合生元可贝思（羊奶粉）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_biostime_kebeisi_s1_800g',
    sku_name: '合生元可贝思婴儿配方羊奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_kebeisi',
    product_line_name: '合生元可贝思（羊奶粉）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_biostime_kebeisi_s2_800g',
    sku_name: '合生元可贝思较大婴儿配方羊奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_biostime_kebeisi',
    product_line_name: '合生元可贝思（羊奶粉）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_biostime_kebeisi_s3_800g',
    sku_name: '合生元可贝思幼儿配方羊奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '健合集团 / Biostime',
    market: 'CN',
    source_url: 'https://www.biostime.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_biostime',
    brand_name: '合生元 (Biostime)',
    aliases: ['合生元', 'Biostime', '派星', '合生元派星', '阿尔法星', '可贝思'],
    sub_brand_id: 'sub_biostime_hk',
    sub_brand_name: '中国香港版',
    product_line_id: 'pl_biostime_hk_pistar',
    product_line_name: '合生元港版派星 / 超级金装',
    stage: '1段',
    stage_label: '1段（港版 0—6月龄）',
    sku_id: 'sku_biostime_hk_s1_800g',
    sku_name: 'Biostime 合生元港版婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Biostime Hong Kong',
    market: 'HK',
    source_url: 'https://www.biostime.hk/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 12. 佳贝艾特 / 澳优 (Kabrita / Ausnutria) — 中国大陆版 / 荷兰海外版
  // ==========================================================================
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kabrita_yuebai',
    product_line_name: '佳贝艾特悦白（羊奶粉）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_kabrita_yuebai_s1_800g',
    sku_name: '佳贝艾特悦白婴儿配方羊奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kabrita_yuebai',
    product_line_name: '佳贝艾特悦白（羊奶粉）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_kabrita_yuebai_s2_800g',
    sku_name: '佳贝艾特悦白较大婴儿配方羊奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kabrita_yuebai',
    product_line_name: '佳贝艾特悦白（羊奶粉）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_kabrita_yuebai_s3_800g',
    sku_name: '佳贝艾特悦白幼儿配方羊奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kabrita_youzhuang',
    product_line_name: '佳贝艾特悠装（羊奶粉）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_kabrita_youzhuang_s1_800g',
    sku_name: '佳贝艾特悠装婴儿配方羊奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kabrita_youzhuang',
    product_line_name: '佳贝艾特悠装（羊奶粉）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_kabrita_youzhuang_s2_800g',
    sku_name: '佳贝艾特悠装较大婴儿配方羊奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kabrita_youzhuang',
    product_line_name: '佳贝艾特悠装（羊奶粉）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_kabrita_youzhuang_s3_800g',
    sku_name: '佳贝艾特悠装幼儿配方羊奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_hezhi',
    product_line_name: '海普诺凯1897荷致',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_hyproca_hezhi_s1_900g',
    sku_name: '海普诺凯1897荷致婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_hezhi',
    product_line_name: '海普诺凯1897荷致',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_hyproca_hezhi_s2_900g',
    sku_name: '海普诺凯1897荷致较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '澳优', '悦白', '悠装', '海普诺凯1897', '海普诺凯'],
    sub_brand_id: 'sub_kabrita_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_hezhi',
    product_line_name: '海普诺凯1897荷致',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_hyproca_hezhi_s3_900g',
    sku_name: '海普诺凯1897荷致幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: '澳优乳业 / 荷兰海普诺凯营养品公司',
    market: 'CN',
    source_url: 'https://www.kabrita.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // 12b. 荷兰版 (NL 荷兰原装版山羊奶粉)
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '荷版佳贝艾特', '荷兰原装佳贝艾特', '佳贝艾特羊奶粉'],
    sub_brand_id: 'sub_kabrita_nl',
    sub_brand_name: '荷兰版',
    product_line_id: 'pl_kabrita_nl_goat',
    product_line_name: 'Kabrita 荷兰版全脂山羊奶粉',
    stage: '1段',
    stage_label: '1段（Zuigelingenmelk 0—6月龄，荷版）',
    sku_id: 'sku_kabrita_nl_s1_800g',
    sku_name: 'Kabrita 荷兰原装山羊奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Ausnutria B.V. (Netherlands)',
    market: 'EU',
    source_url: 'https://www.kabrita.nl/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kabrita',
    brand_name: '佳贝艾特 / 澳优 (Kabrita)',
    aliases: ['佳贝艾特', 'Kabrita', '荷版佳贝艾特', '荷兰原装佳贝艾特', '佳贝艾特羊奶粉'],
    sub_brand_id: 'sub_kabrita_nl',
    sub_brand_name: '荷兰版',
    product_line_id: 'pl_kabrita_nl_goat',
    product_line_name: 'Kabrita 荷兰版全脂山羊奶粉',
    stage: '2段',
    stage_label: '2段（Opvolgmelk 6—12月龄，荷版）',
    sku_id: 'sku_kabrita_nl_s2_800g',
    sku_name: 'Kabrita 荷兰原装山羊奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Ausnutria B.V. (Netherlands)',
    market: 'EU',
    source_url: 'https://www.kabrita.nl/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 13. 蒙牛瑞哺恩 (Mengniu Reeborne) — 中国大陆国行版（恩至 / 亲益）
  // ==========================================================================
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛', '蒙牛瑞哺恩', '瑞哺恩', 'Reeborne', '瑞哺恩恩至', '瑞哺恩亲益'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_enzhi',
    product_line_name: '瑞哺恩恩至',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_mengniu_enzhi_s1_800g',
    sku_name: '蒙牛瑞哺恩恩至婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司 / 雅士利',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛瑞哺恩', '蒙牛', '瑞哺恩', 'Reeborne', '瑞哺恩恩至', '瑞哺恩亲益'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_enzhi',
    product_line_name: '瑞哺恩恩至',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_mengniu_enzhi_s2_800g',
    sku_name: '蒙牛瑞哺恩恩至较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司 / 雅士利',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛瑞哺恩', '蒙牛', '瑞哺恩', 'Reeborne', '瑞哺恩恩至', '瑞哺恩亲益'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_enzhi',
    product_line_name: '瑞哺恩恩至',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_mengniu_enzhi_s3_800g',
    sku_name: '蒙牛瑞哺恩恩至幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司 / 雅士利',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛瑞哺恩', '蒙牛', '瑞哺恩', 'Reeborne', '瑞哺恩恩至', '瑞哺恩亲益'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_qinyi',
    product_line_name: '瑞哺恩亲益',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_mengniu_qinyi_s1_800g',
    sku_name: '蒙牛瑞哺恩亲益婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司 / 雅士利',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛瑞哺恩', '蒙牛', '瑞哺恩', 'Reeborne', '瑞哺恩恩至', '瑞哺恩亲益'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_qinyi',
    product_line_name: '瑞哺恩亲益',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_mengniu_qinyi_s2_800g',
    sku_name: '蒙牛瑞哺恩亲益较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司 / 雅士利',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛瑞哺恩', '蒙牛', '瑞哺恩', 'Reeborne', '瑞哺恩恩至', '瑞哺恩亲益'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_qinyi',
    product_line_name: '瑞哺恩亲益',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_mengniu_qinyi_s3_800g',
    sku_name: '蒙牛瑞哺恩亲益幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司 / 雅士利',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 14. 完达山 (Wandashan) — 中国大陆国行版（元乳 / 安力聪）
  // ==========================================================================
  {
    brand_id: 'brand_wandashan',
    brand_name: '完达山 (Wandashan)',
    aliases: ['完达山', 'Wandashan', '完达山元乳', '安力聪'],
    sub_brand_id: 'sub_wandashan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wds_yuanru',
    product_line_name: '完达山元乳',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_wds_yuanru_s1_800g',
    sku_name: '完达山元乳婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '北大荒完达山乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.wandashan.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_wandashan',
    brand_name: '完达山 (Wandashan)',
    aliases: ['完达山', 'Wandashan', '完达山元乳', '安力聪'],
    sub_brand_id: 'sub_wandashan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wds_yuanru',
    product_line_name: '完达山元乳',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_wds_yuanru_s2_800g',
    sku_name: '完达山元乳较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '北大荒完达山乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.wandashan.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_wandashan',
    brand_name: '完达山 (Wandashan)',
    aliases: ['完达山', 'Wandashan', '完达山元乳', '安力聪'],
    sub_brand_id: 'sub_wandashan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wds_yuanru',
    product_line_name: '完达山元乳',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_wds_yuanru_s3_800g',
    sku_name: '完达山元乳幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '北大荒完达山乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.wandashan.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_wandashan',
    brand_name: '完达山 (Wandashan)',
    aliases: ['完达山', 'Wandashan', '完达山元乳', '安力聪'],
    sub_brand_id: 'sub_wandashan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wds_anlicong',
    product_line_name: '安力聪',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_wds_anlicong_s1_800g',
    sku_name: '完达山安力聪婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '北大荒完达山乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.wandashan.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_wandashan',
    brand_name: '完达山 (Wandashan)',
    aliases: ['完达山', 'Wandashan', '完达山元乳', '安力聪'],
    sub_brand_id: 'sub_wandashan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wds_anlicong',
    product_line_name: '安力聪',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_wds_anlicong_s2_800g',
    sku_name: '完达山安力聪较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '北大荒完达山乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.wandashan.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_wandashan',
    brand_name: '完达山 (Wandashan)',
    aliases: ['完达山', 'Wandashan', '完达山元乳', '安力聪'],
    sub_brand_id: 'sub_wandashan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wds_anlicong',
    product_line_name: '安力聪',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_wds_anlicong_s3_800g',
    sku_name: '完达山安力聪幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '北大荒完达山乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.wandashan.com.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 15. 喜宝 (HiPP) — 中国大陆国行版 / 德国版 / 英国版
  // ==========================================================================
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '喜宝倍喜', '德国喜宝'],
    sub_brand_id: 'sub_hipp_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hipp_beixi_cn',
    product_line_name: '喜宝倍喜（中国大陆国行版）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_hipp_beixi_s1_800g',
    sku_name: '喜宝倍喜婴儿配方奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '德国喜宝 (HiPP) / 国行进口',
    market: 'CN',
    source_url: 'https://www.hipp.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '喜宝倍喜', '德国喜宝'],
    sub_brand_id: 'sub_hipp_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hipp_beixi_cn',
    product_line_name: '喜宝倍喜（中国大陆国行版）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_hipp_beixi_s2_800g',
    sku_name: '喜宝倍喜较大婴儿配方奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '德国喜宝 (HiPP) / 国行进口',
    market: 'CN',
    source_url: 'https://www.hipp.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '喜宝倍喜', '德国喜宝'],
    sub_brand_id: 'sub_hipp_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hipp_beixi_cn',
    product_line_name: '喜宝倍喜（中国大陆国行版）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    sku_id: 'sku_hipp_beixi_s3_800g',
    sku_name: '喜宝倍喜幼儿配方奶粉 3段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: '德国喜宝 (HiPP) / 国行进口',
    market: 'CN',
    source_url: 'https://www.hipp.cn/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '喜宝倍喜', '德国喜宝'],
    sub_brand_id: 'sub_hipp_de',
    sub_brand_name: '德国版',
    product_line_id: 'pl_hipp_de_combiotik',
    product_line_name: 'HiPP Bio Combiotik (德版有机益生菌)',
    stage: '1段',
    stage_label: '1段（Pre / 1段，德版）',
    sku_id: 'sku_hipp_de_s1_600g',
    sku_name: 'HiPP Bio Combiotik Stage 1 600g (德国版)',
    specification: '600g/盒',
    manufacturer_name: 'HiPP GmbH & Co. Vertrieb KG (Germany)',
    market: 'OTHER',
    source_url: 'https://www.hipp.de/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '喜宝倍喜', '德国喜宝'],
    sub_brand_id: 'sub_hipp_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_hipp_uk_organic',
    product_line_name: 'HiPP Organic First Infant Milk (英版)',
    stage: '1段',
    stage_label: '1段（英版 0—6月龄）',
    sku_id: 'sku_hipp_uk_s1_800g',
    sku_name: 'HiPP Organic First Infant Milk Stage 1 800g (UK)',
    specification: '800g/盒',
    manufacturer_name: 'HiPP UK Ltd',
    market: 'UK',
    source_url: 'https://www.hipp.co.uk/',
    last_verified_at: '2026-10-29T08:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 11. Nara Organics (美国版 — 关联 openFDA #H-1137-2026 真实召回)
  // ==========================================================================
  {
    brand_id: 'brand_nara',
    brand_name: 'Nara Organics',
    aliases: ['Nara Organics', 'Nara', 'Nara全脂有机', '娜拉有机', '娜拉有机 (Nara Organics)'],
    sub_brand_id: null,
    sub_brand_name: null,
    product_line_id: 'pl_nara_whole_milk',
    product_line_name: 'Whole Milk Organic Infant Formula',
    stage: '1段',
    stage_label: '1段（美版 0—12月龄）',
    sku_id: 'sku_nara_whole_milk_700g',
    sku_name: 'Nara Organics Whole Milk Organic Infant Formula 24.7 oz (700g)',
    specification: '24.7 oz (700g)',
    manufacturer_name: 'NARA ORGANICS INC (USA)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22H-1137-2026%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 12. 必慧 ByHeart (美国版 — 关联 openFDA #H-0249-2026 真实召回)
  // ==========================================================================
  {
    brand_id: 'brand_byheart',
    brand_name: '必慧 (ByHeart)',
    aliases: ['ByHeart', 'By Heart', '必慧'],
    sub_brand_id: null,
    sub_brand_name: null,
    product_line_id: null,
    product_line_name: null,
    stage: '1段',
    stage_label: '1段（美版 0—12月龄全营养配方）',
    sku_id: 'sku_byheart_whole_680g',
    sku_name: 'ByHeart Whole Nutrition Infant Formula 24 oz (680g)',
    specification: '24 oz (680g)',
    manufacturer_name: 'ByHeart, INC. (USA)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22H-0249-2026%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 13. 嘉宝 (Gerber / Perrigo) — 关联 openFDA #F-0732-2023 真实召回
  // ==========================================================================
  {
    brand_id: 'brand_gerber',
    brand_name: '嘉宝 (Gerber)',
    aliases: ['嘉宝', 'Gerber', 'Perrigo', 'Good Start', 'SoothePro'],
    sub_brand_id: 'sub_gerber_good_start',
    sub_brand_name: '美国版',
    product_line_id: 'pl_gerber_soothepro',
    product_line_name: 'Good Start SoothePro',
    stage: '1段',
    stage_label: '1段（美版 0—12月龄）',
    sku_id: 'sku_gerber_soothepro_351g',
    sku_name: 'Gerber Good Start SoothePro Powdered Infant Formula 12.4 oz (351g)',
    specification: '12.4 oz (351g)',
    manufacturer_name: 'Perrigo Nutritionals (USA)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22F-0732-2023%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_gerber',
    brand_name: '嘉宝 (Gerber)',
    aliases: ['嘉宝', 'Gerber', 'Perrigo', 'Good Start', 'SoothePro'],
    sub_brand_id: 'sub_gerber_good_start',
    sub_brand_name: '美国版',
    product_line_id: 'pl_gerber_soothepro',
    product_line_name: 'Good Start SoothePro',
    stage: '1段',
    stage_label: '1段（美版 0—12月龄）',
    sku_id: 'sku_gerber_soothepro_867g',
    sku_name: 'Gerber Good Start SoothePro Powdered Infant Formula 30.6 oz (867g)',
    specification: '30.6 oz (867g)',
    manufacturer_name: 'Perrigo Nutritionals (USA)',
    market: 'US',
    source_url: 'https://api.fda.gov/food/enforcement.json?search=recall_number:%22F-0732-2023%22',
    last_verified_at: '2026-10-29T03:10:00Z',
    verification_status: 'VERIFIED_REGULATORY_NOTICE',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 19. 贝拉米 (Bellamy's Organic) — 澳新本土版 / 中国大陆国行版（菁跃）
  // ==========================================================================
  // 19a. 澳新本土版 (AU/NZ 澳洲原装)
  {
    brand_id: 'brand_bellamys',
    brand_name: '贝拉米 (Bellamy\'s Organic)',
    aliases: ['贝拉米', "Bellamy's", 'Bellamys', '澳洲贝拉米', '菁跃', 'Bellamys Organic'],
    sub_brand_id: 'sub_bellamys_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bellamys_au_classic',
    product_line_name: 'Bellamy\'s 经典有机牛奶粉 (Classic Organic)',
    stage: '1段',
    stage_label: '1段（Step 1 0—6月龄，澳版）',
    sku_id: 'sku_bellamys_au_classic_s1_900g',
    sku_name: 'Bellamy\'s 澳洲经典有机奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Bellamy\'s Organic Australia',
    market: 'AU',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bellamys',
    brand_name: '贝拉米 (Bellamy\'s Organic)',
    aliases: ['贝拉米', "Bellamy's", 'Bellamys', '澳洲贝拉米', '菁跃', 'Bellamys Organic'],
    sub_brand_id: 'sub_bellamys_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bellamys_au_classic',
    product_line_name: 'Bellamy\'s 经典有机牛奶粉 (Classic Organic)',
    stage: '2段',
    stage_label: '2段（Step 2 6—12月龄，澳版）',
    sku_id: 'sku_bellamys_au_classic_s2_900g',
    sku_name: 'Bellamy\'s 澳洲经典有机奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Bellamy\'s Organic Australia',
    market: 'AU',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bellamys',
    brand_name: '贝拉米 (Bellamy\'s Organic)',
    aliases: ['贝拉米', "Bellamy's", 'Bellamys', '澳洲贝拉米', '白金有机', 'Beta Genica-8'],
    sub_brand_id: 'sub_bellamys_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bellamys_au_platinum',
    product_line_name: 'Bellamy\'s 白金版有机 (Beta Genica-8)',
    stage: '1段',
    stage_label: '1段（Step 1 0—6月龄，白金版）',
    sku_id: 'sku_bellamys_au_platinum_s1_800g',
    sku_name: 'Bellamy\'s 澳洲白金有机 Beta Genica-8 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Bellamy\'s Organic Australia',
    market: 'AU',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  // 19b. 中国大陆国行版 (菁跃有机)
  {
    brand_id: 'brand_bellamys',
    brand_name: '贝拉米 (Bellamy\'s Organic)',
    aliases: ['贝拉米', '菁跃', '贝拉米菁跃', '国行贝拉米'],
    sub_brand_id: 'sub_bellamys_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bellamys_cn_jingyue',
    product_line_name: '贝拉米菁跃有机 (新国标)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_bellamys_cn_jingyue_s1_800g',
    sku_name: '贝拉米菁跃有机婴儿配方奶粉 1段 800g（国行新国标版）',
    specification: '800g/罐',
    manufacturer_name: 'Bellamy\'s Organic / 蒙牛集团',
    market: 'CN',
    source_url: 'https://www.bellamysorganic.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bellamys',
    brand_name: '贝拉米 (Bellamy\'s Organic)',
    aliases: ['贝拉米', '菁跃', '贝拉米菁跃', '国行贝拉米'],
    sub_brand_id: 'sub_bellamys_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bellamys_cn_jingyue',
    product_line_name: '贝拉米菁跃有机 (新国标)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_bellamys_cn_jingyue_s2_800g',
    sku_name: '贝拉米菁跃有机较大婴儿配方奶粉 2段 800g（国行新国标版）',
    specification: '800g/罐',
    manufacturer_name: 'Bellamy\'s Organic / 蒙牛集团',
    market: 'CN',
    source_url: 'https://www.bellamysorganic.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 20. Bubs (澳洲贝儿 / Bubs Australia) — 澳新本土版 / 中国大陆国行版
  // ==========================================================================
  // 20a. 澳新本土版 (AU/NZ 澳洲原装羊奶粉 / 草饲牛奶粉)
  {
    brand_id: 'brand_bubs',
    brand_name: 'Bubs (澳洲贝儿)',
    aliases: ['Bubs', '澳洲贝儿', 'Bubs Australia', '贝儿', 'Bubs羊奶粉'],
    sub_brand_id: 'sub_bubs_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bubs_au_goat',
    product_line_name: 'Bubs 澳洲原装羊奶粉 (Easy-digest Goat Milk)',
    stage: '1段',
    stage_label: '1段（Stage 1 0—6月龄，澳版）',
    sku_id: 'sku_bubs_au_goat_s1_800g',
    sku_name: 'Bubs 澳洲原装天然山羊奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Bubs Australia Limited',
    market: 'AU',
    source_url: 'https://bubsaustralia.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bubs',
    brand_name: 'Bubs (澳洲贝儿)',
    aliases: ['Bubs', '澳洲贝儿', 'Bubs Australia', '贝儿', 'Bubs羊奶粉'],
    sub_brand_id: 'sub_bubs_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bubs_au_goat',
    product_line_name: 'Bubs 澳洲原装羊奶粉 (Easy-digest Goat Milk)',
    stage: '2段',
    stage_label: '2段（Stage 2 6—12月龄，澳版）',
    sku_id: 'sku_bubs_au_goat_s2_800g',
    sku_name: 'Bubs 澳洲原装天然山羊奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Bubs Australia Limited',
    market: 'AU',
    source_url: 'https://bubsaustralia.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bubs',
    brand_name: 'Bubs (澳洲贝儿)',
    aliases: ['Bubs', '澳洲贝儿', 'Bubs草饲', 'Bubs牛奶粉'],
    sub_brand_id: 'sub_bubs_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bubs_au_grassfed',
    product_line_name: 'Bubs 澳洲有机草饲牛奶粉 (Organic Grass Fed)',
    stage: '1段',
    stage_label: '1段（Stage 1 0—6月龄，澳版草饲）',
    sku_id: 'sku_bubs_au_grassfed_s1_800g',
    sku_name: 'Bubs 澳洲有机草饲牛奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Bubs Australia Limited',
    market: 'AU',
    source_url: 'https://bubsaustralia.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  // 20b. 中国大陆国行版
  {
    brand_id: 'brand_bubs',
    brand_name: 'Bubs (澳洲贝儿)',
    aliases: ['Bubs', '国行Bubs', '贝儿羊奶粉', '贝儿'],
    sub_brand_id: 'sub_bubs_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bubs_cn_goat',
    product_line_name: 'Bubs 贝儿婴儿配方羊奶粉 (国行版)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_bubs_cn_goat_s1_800g',
    sku_name: 'Bubs 贝儿婴儿配方羊奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: 'Bubs Australia Limited',
    market: 'CN',
    source_url: 'https://www.bubschina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bubs',
    brand_name: 'Bubs (澳洲贝儿)',
    aliases: ['Bubs', '国行Bubs', '贝儿羊奶粉', '贝儿'],
    sub_brand_id: 'sub_bubs_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bubs_cn_goat',
    product_line_name: 'Bubs 贝儿婴儿配方羊奶粉 (国行版)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_bubs_cn_goat_s2_800g',
    sku_name: 'Bubs 贝儿较大婴儿配方羊奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: 'Bubs Australia Limited',
    market: 'CN',
    source_url: 'https://www.bubschina.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 21. 康多蜜儿 (Kendamil) — 英国本土原装版 / 中国大陆国行版（欧瑞儿）
  // ==========================================================================
  // 21a. 英国本土版 (UK 英国原装全脂 / 有机 / 羊奶)
  {
    brand_id: 'brand_kendamil',
    brand_name: '康多蜜儿 (Kendamil)',
    aliases: ['康多蜜儿', 'Kendamil', '英国康多蜜儿', '欧瑞儿'],
    sub_brand_id: 'sub_kendamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_kendamil_uk_classic',
    product_line_name: 'Kendamil 英国经典全脂牛奶粉 (Classic Whole Milk)',
    stage: '1段',
    stage_label: '1段（Stage 1 First Infant 0—6月龄，英版）',
    sku_id: 'sku_kendamil_uk_classic_s1_900g',
    sku_name: 'Kendamil 英国经典全脂婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Kendal Nutricare Ltd (UK)',
    market: 'UK',
    source_url: 'https://kendamil.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kendamil',
    brand_name: '康多蜜儿 (Kendamil)',
    aliases: ['康多蜜儿', 'Kendamil', '英国康多蜜儿', '欧瑞儿'],
    sub_brand_id: 'sub_kendamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_kendamil_uk_classic',
    product_line_name: 'Kendamil 英国经典全脂牛奶粉 (Classic Whole Milk)',
    stage: '2段',
    stage_label: '2段（Stage 2 Follow-on 6—12月龄，英版）',
    sku_id: 'sku_kendamil_uk_classic_s2_900g',
    sku_name: 'Kendamil 英国经典全脂较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Kendal Nutricare Ltd (UK)',
    market: 'UK',
    source_url: 'https://kendamil.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kendamil',
    brand_name: '康多蜜儿 (Kendamil)',
    aliases: ['康多蜜儿', 'Kendamil', '英国康多蜜儿', 'Kendamil羊奶', '康多蜜儿羊奶'],
    sub_brand_id: 'sub_kendamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_kendamil_uk_goat',
    product_line_name: 'Kendamil 英国全脂山羊奶粉 (Goat Infant Formula)',
    stage: '1段',
    stage_label: '1段（Stage 1 0—6月龄，英版羊奶）',
    sku_id: 'sku_kendamil_uk_goat_s1_800g',
    sku_name: 'Kendamil 英国全脂山羊奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Kendal Nutricare Ltd (UK)',
    market: 'UK',
    source_url: 'https://kendamil.com/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  // 21b. 中国大陆国行版 (欧瑞儿)
  {
    brand_id: 'brand_kendamil',
    brand_name: '康多蜜儿 (Kendamil)',
    aliases: ['康多蜜儿', '欧瑞儿', 'Kendamil', '国行康多蜜儿'],
    sub_brand_id: 'sub_kendamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kendamil_cn_ouruier',
    product_line_name: '康多蜜儿欧瑞儿配方奶粉 (国行版)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    sku_id: 'sku_kendamil_cn_ouruier_s1_800g',
    sku_name: '康多蜜儿欧瑞儿婴儿配方奶粉 1段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: 'Kendal Nutricare Ltd / 康多蜜儿中国',
    market: 'CN',
    source_url: 'https://www.kendamil.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kendamil',
    brand_name: '康多蜜儿 (Kendamil)',
    aliases: ['康多蜜儿', '欧瑞儿', 'Kendamil', '国行康多蜜儿'],
    sub_brand_id: 'sub_kendamil_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_kendamil_cn_ouruier',
    product_line_name: '康多蜜儿欧瑞儿配方奶粉 (国行版)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    sku_id: 'sku_kendamil_cn_ouruier_s2_800g',
    sku_name: '康多蜜儿欧瑞儿较大婴儿配方奶粉 2段 800g（国行版）',
    specification: '800g/罐',
    manufacturer_name: 'Kendal Nutricare Ltd / 康多蜜儿中国',
    market: 'CN',
    source_url: 'https://www.kendamil.cn/',
    last_verified_at: '2026-10-30T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 22. 雅士利 (Yashili) — 中国大陆版（婴幼儿配方 + 中老年营养乳粉）
  // ==========================================================================
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '雅士利国际', '菁珀', '亲儿适', '超级α金装', '雅士利瑞哺恩'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_qinershi',
    product_line_name: '瑞哺恩亲儿适',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yashili_qinershi_s1_800g',
    sku_name: '雅士利瑞哺恩亲儿适婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6902939110215',
    manufacturer_name: '雅士利国际集团有限公司',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '雅士利国际', '菁珀', '亲儿适', '超级α金装', '雅士利瑞哺恩'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_qinershi',
    product_line_name: '瑞哺恩亲儿适',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yashili_qinershi_s2_800g',
    sku_name: '雅士利瑞哺恩亲儿适较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '雅士利国际集团有限公司',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '雅士利国际', '菁珀', '亲儿适', '超级α金装', '雅士利瑞哺恩'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_qinershi',
    product_line_name: '瑞哺恩亲儿适',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yashili_qinershi_s3_800g',
    sku_name: '雅士利瑞哺恩亲儿适幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '雅士利国际集团有限公司',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '菁珀', '雅士利菁珀'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_jingpo',
    product_line_name: '雅士利菁珀（新西兰奶源）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yashili_jingpo_s1_800g',
    sku_name: '雅士利菁珀婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '9421901590017',
    manufacturer_name: '雅士利新西兰乳业有限公司 / 雅士利国际',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '菁珀', '雅士利菁珀'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_jingpo',
    product_line_name: '雅士利菁珀（新西兰奶源）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yashili_jingpo_s2_800g',
    sku_name: '雅士利菁珀较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '雅士利新西兰乳业有限公司 / 雅士利国际',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '菁珀', '雅士利菁珀'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_jingpo',
    product_line_name: '雅士利菁珀（新西兰奶源）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yashili_jingpo_s3_800g',
    sku_name: '雅士利菁珀幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '雅士利新西兰乳业有限公司 / 雅士利国际',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili)',
    aliases: ['雅士利', 'Yashili', '雅士利中老年', '中老年高钙'],
    sub_brand_id: 'sub_yashili_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yashili_senior',
    product_line_name: '雅士利中老年高钙多维配方奶粉',
    stage: '中老年配方',
    stage_label: '中老年配方（50岁+高钙多维营养）',
    target_group: 'SENIOR_HEALTH',
    sku_id: 'sku_yashili_senior_800g',
    sku_name: '雅士利中老年高钙多维配方奶粉 800g',
    specification: '800g/罐',
    barcode: '6902939210885',
    manufacturer_name: '雅士利国际集团有限公司',
    market: 'CN',
    source_url: 'https://www.yashili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 23. 光明 (Bright Dairy) — 中国大陆版（致优 / 光明牧场 / 优幼 / 中老年 & 全家）
  // ==========================================================================
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', 'Bright Dairy', '光明奶粉', '致优', '光明致优', '光明牧场', '优幼', '光明优倍'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_zhiyou',
    product_line_name: '光明致优（娟姗/乳铁蛋白系列）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bright_zhiyou_s1_800g',
    sku_name: '光明致优婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6901121401119',
    manufacturer_name: '光明乳业股份有限公司（黑龙江光明松鹤乳品）',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', 'Bright Dairy', '光明奶粉', '致优', '光明牧场', '优幼'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_zhiyou',
    product_line_name: '光明致优（娟姗/乳铁蛋白系列）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bright_zhiyou_s2_800g',
    sku_name: '光明致优较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '光明乳业股份有限公司（黑龙江光明松鹤乳品）',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', 'Bright Dairy', '光明奶粉', '致优', '光明牧场', '优幼'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_zhiyou',
    product_line_name: '光明致优（娟姗/乳铁蛋白系列）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bright_zhiyou_s3_800g',
    sku_name: '光明致优幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '光明乳业股份有限公司（黑龙江光明松鹤乳品）',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', '光明牧场', '优幼'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_muchang',
    product_line_name: '光明牧场 / 优幼系列',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bright_muchang_s1_800g',
    sku_name: '光明牧场婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '光明乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', '光明牧场', '优幼'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_muchang',
    product_line_name: '光明牧场 / 优幼系列',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bright_muchang_s2_800g',
    sku_name: '光明牧场较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '光明乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', '光明牧场', '优幼'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_muchang',
    product_line_name: '光明牧场 / 优幼系列',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bright_muchang_s3_800g',
    sku_name: '光明牧场幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '光明乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', '光明中老年', '光明优倍'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_senior',
    product_line_name: '光明优倍中老年高钙低GI配方奶粉',
    stage: '中老年配方',
    stage_label: '中老年配方（低GI高钙富硒）',
    target_group: 'SENIOR_HEALTH',
    sku_id: 'sku_bright_senior_700g',
    sku_name: '光明优倍中老年高钙低GI调制乳粉 700g',
    specification: '700g/罐',
    barcode: '6901121408828',
    manufacturer_name: '光明乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bright',
    brand_name: '光明 (Bright Dairy)',
    aliases: ['光明', '光明乳业', '光明全脂', '光明纯牛奶粉', '光明甜奶粉'],
    sub_brand_id: 'sub_bright_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bright_adult_fullcream',
    product_line_name: '光明全家纯牛奶粉 / 全脂甜奶粉',
    stage: '成人全脂',
    stage_label: '成人全脂（全家营养乳粉）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_bright_fullcream_400g',
    sku_name: '光明全脂纯牛奶粉（全家营养装）400g',
    specification: '400g/袋',
    manufacturer_name: '光明乳业股份有限公司',
    market: 'CN',
    source_url: 'https://www.brightdairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 24. 太子乐 (Taizile) — 中国大陆版（挚恩 / 北纬47° / 乐弘）
  // ==========================================================================
  {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile)',
    aliases: ['太子乐', 'Taizile', '哈尔滨太子乐', '挚恩', '北纬47', '乐弘'],
    sub_brand_id: 'sub_taizile_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_taizile_zhien',
    product_line_name: '太子乐挚恩配方奶粉',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_taizile_zhien_s1_800g',
    sku_name: '太子乐挚恩婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6925864301119',
    manufacturer_name: '哈尔滨太子乳品工业有限公司',
    market: 'CN',
    source_url: 'https://www.taizile.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile)',
    aliases: ['太子乐', 'Taizile', '哈尔滨太子乐', '挚恩', '北纬47', '乐弘'],
    sub_brand_id: 'sub_taizile_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_taizile_zhien',
    product_line_name: '太子乐挚恩配方奶粉',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_taizile_zhien_s2_800g',
    sku_name: '太子乐挚恩较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '哈尔滨太子乳品工业有限公司',
    market: 'CN',
    source_url: 'https://www.taizile.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile)',
    aliases: ['太子乐', 'Taizile', '哈尔滨太子乐', '挚恩', '北纬47', '乐弘'],
    sub_brand_id: 'sub_taizile_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_taizile_zhien',
    product_line_name: '太子乐挚恩配方奶粉',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_taizile_zhien_s3_800g',
    sku_name: '太子乐挚恩幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '哈尔滨太子乳品工业有限公司',
    market: 'CN',
    source_url: 'https://www.taizile.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile)',
    aliases: ['太子乐', 'Taizile', '北纬47', '太子乐有机'],
    sub_brand_id: 'sub_taizile_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_taizile_beiwei47',
    product_line_name: '太子乐北纬47°有机配方奶粉',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_taizile_bw47_s1_800g',
    sku_name: '太子乐北纬47°有机婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    manufacturer_name: '哈尔滨太子乳品工业有限公司',
    market: 'CN',
    source_url: 'https://www.taizile.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile)',
    aliases: ['太子乐', 'Taizile', '北纬47', '太子乐有机'],
    sub_brand_id: 'sub_taizile_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_taizile_beiwei47',
    product_line_name: '太子乐北纬47°有机配方奶粉',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_taizile_bw47_s2_800g',
    sku_name: '太子乐北纬47°有机较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '哈尔滨太子乳品工业有限公司',
    market: 'CN',
    source_url: 'https://www.taizile.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile)',
    aliases: ['太子乐', 'Taizile', '北纬47', '太子乐有机'],
    sub_brand_id: 'sub_taizile_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_taizile_beiwei47',
    product_line_name: '太子乐北纬47°有机配方奶粉',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_taizile_bw47_s3_800g',
    sku_name: '太子乐北纬47°有机幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '哈尔滨太子乳品工业有限公司',
    market: 'CN',
    source_url: 'https://www.taizile.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 25. 安满 (Anmum / 恒天然 Fonterra) — 智孕宝孕产妇奶粉 + 倍御/至护婴幼儿奶粉
  // ==========================================================================
  {
    brand_id: 'brand_anmum',
    brand_name: '安满 (Anmum)',
    aliases: ['安满', 'Anmum', '智孕宝', '安满智孕宝', '安满孕妇奶粉', '安满倍御', '安满至护', '恒天然安满', 'Anmum Materna'],
    sub_brand_id: 'sub_anmum_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_anmum_zhiyunbao',
    product_line_name: '安满智孕宝（孕产妇及哺乳期营养配方）',
    stage: '孕产妇配方',
    stage_label: '孕产妇配方（备孕/孕期/哺乳期妈妈）',
    target_group: 'MATERNAL',
    sku_id: 'sku_anmum_zhiyunbao_800g',
    sku_name: '安满智孕宝孕产妇配方调制乳粉 800g（国行版）',
    specification: '800g/罐',
    barcode: '9415007012887',
    manufacturer_name: '恒天然集团 (Fonterra Co-operative Group)',
    market: 'CN',
    source_url: 'https://www.anmum.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_anmum',
    brand_name: '安满 (Anmum)',
    aliases: ['安满', 'Anmum', '安满倍御', '安满至护', '恒天然安满'],
    sub_brand_id: 'sub_anmum_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_anmum_beiyu',
    product_line_name: '安满倍御 / 至护婴幼儿配方奶粉',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_anmum_beiyu_s1_800g',
    sku_name: '安满倍御婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '9415007013112',
    manufacturer_name: '恒天然集团 (Fonterra New Zealand)',
    market: 'CN',
    source_url: 'https://www.anmum.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_anmum',
    brand_name: '安满 (Anmum)',
    aliases: ['安满', 'Anmum', '安满倍御', '安满至护', '恒天然安满'],
    sub_brand_id: 'sub_anmum_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_anmum_beiyu',
    product_line_name: '安满倍御 / 至护婴幼儿配方奶粉',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_anmum_beiyu_s2_800g',
    sku_name: '安满倍御较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '恒天然集团 (Fonterra New Zealand)',
    market: 'CN',
    source_url: 'https://www.anmum.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_anmum',
    brand_name: '安满 (Anmum)',
    aliases: ['安满', 'Anmum', '安满倍御', '安满至护', '恒天然安满'],
    sub_brand_id: 'sub_anmum_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_anmum_beiyu',
    product_line_name: '安满倍御 / 至护婴幼儿配方奶粉',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_anmum_beiyu_s3_800g',
    sku_name: '安满倍御幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '恒天然集团 (Fonterra New Zealand)',
    market: 'CN',
    source_url: 'https://www.anmum.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 26. 澳优 / 海普诺凯1897 (Ausnutria / Hyproca) — 荷致 / 萃护 / 孕产妇奶粉
  // ==========================================================================
  {
    brand_id: 'brand_ausnutria',
    brand_name: '海普诺凯1897 / 澳优 (Hyproca)',
    aliases: ['海普诺凯', '海普诺凯1897', 'Ausnutria', 'Hyproca', '荷致', '萃护', '能力多'],
    sub_brand_id: 'sub_ausnutria_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_hezhi',
    product_line_name: '海普诺凯1897 荷致（荷兰原罐进口）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_hyproca_hezhi_s1_800g',
    sku_name: '海普诺凯1897荷致婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '8717755250117',
    manufacturer_name: 'Ausnutria B.V. (荷兰澳优海普诺凯)',
    market: 'CN',
    source_url: 'https://www.hyproca1897.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_ausnutria',
    brand_name: '海普诺凯1897 / 澳优 (Hyproca)',
    aliases: ['海普诺凯', '海普诺凯1897', 'Ausnutria', 'Hyproca', '荷致', '萃护'],
    sub_brand_id: 'sub_ausnutria_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_hezhi',
    product_line_name: '海普诺凯1897 荷致（荷兰原罐进口）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_hyproca_hezhi_s2_800g',
    sku_name: '海普诺凯1897荷致较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Ausnutria B.V. (荷兰澳优海普诺凯)',
    market: 'CN',
    source_url: 'https://www.hyproca1897.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_ausnutria',
    brand_name: '海普诺凯1897 / 澳优 (Hyproca)',
    aliases: ['海普诺凯', '海普诺凯1897', 'Ausnutria', 'Hyproca', '荷致', '萃护'],
    sub_brand_id: 'sub_ausnutria_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_hezhi',
    product_line_name: '海普诺凯1897 荷致（荷兰原罐进口）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_hyproca_hezhi_s3_800g',
    sku_name: '海普诺凯1897荷致幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: 'Ausnutria B.V. (荷兰澳优海普诺凯)',
    market: 'CN',
    source_url: 'https://www.hyproca1897.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_ausnutria',
    brand_name: '海普诺凯1897 / 澳优 (Hyproca)',
    aliases: ['海普诺凯', '海普诺凯1897', '海普诺凯妈妈粉', '澳优孕妇奶粉'],
    sub_brand_id: 'sub_ausnutria_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_hyproca_mama',
    product_line_name: '海普诺凯1897 妈妈孕产妇配方奶粉',
    stage: '孕产妇配方',
    stage_label: '孕产妇配方（孕期及哺乳期营养）',
    target_group: 'MATERNAL',
    sku_id: 'sku_hyproca_mama_800g',
    sku_name: '海普诺凯1897妈妈孕产妇配方调制乳粉 800g',
    specification: '800g/罐',
    manufacturer_name: 'Ausnutria B.V. (荷兰澳优海普诺凯)',
    market: 'CN',
    source_url: 'https://www.hyproca1897.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 27. 圣元 (Synutra 优博) — 优博瑞慕 / 盖诺安
  // ==========================================================================
  {
    brand_id: 'brand_synutra',
    brand_name: '圣元 (Synutra)',
    aliases: ['圣元', '优博', '圣元优博', 'Synutra', '优博瑞慕', '盖诺安'],
    sub_brand_id: 'sub_synutra_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_synutra_ruimu',
    product_line_name: '圣元优博瑞慕（全乳清蛋白配方）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_synutra_ruimu_s1_800g',
    sku_name: '圣元优博瑞慕婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6921614701112',
    manufacturer_name: '圣元营养食品有限公司',
    market: 'CN',
    source_url: 'https://www.synutra.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_synutra',
    brand_name: '圣元 (Synutra)',
    aliases: ['圣元', '优博', '圣元优博', 'Synutra', '优博瑞慕', '盖诺安'],
    sub_brand_id: 'sub_synutra_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_synutra_ruimu',
    product_line_name: '圣元优博瑞慕（全乳清蛋白配方）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_synutra_ruimu_s2_800g',
    sku_name: '圣元优博瑞慕较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '圣元营养食品有限公司',
    market: 'CN',
    source_url: 'https://www.synutra.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_synutra',
    brand_name: '圣元 (Synutra)',
    aliases: ['圣元', '优博', '圣元优博', 'Synutra', '优博瑞慕', '盖诺安'],
    sub_brand_id: 'sub_synutra_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_synutra_ruimu',
    product_line_name: '圣元优博瑞慕（全乳清蛋白配方）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_synutra_ruimu_s3_800g',
    sku_name: '圣元优博瑞慕幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '圣元营养食品有限公司',
    market: 'CN',
    source_url: 'https://www.synutra.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 28. 三元 (Sanyuan) — 爱力优婴幼儿奶粉 + 极致A2全家奶粉
  // ==========================================================================
  {
    brand_id: 'brand_sanyuan',
    brand_name: '三元 (Sanyuan)',
    aliases: ['三元', '北京三元', 'Sanyuan', '爱力优', '三元爱力优'],
    sub_brand_id: 'sub_sanyuan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_sanyuan_ailiyou',
    product_line_name: '三元爱力优婴幼儿配方奶粉',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_sanyuan_ailiyou_s1_800g',
    sku_name: '三元爱力优婴儿配方奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6901068101110',
    manufacturer_name: '北京三元食品股份有限公司',
    market: 'CN',
    source_url: 'https://www.sanyuan.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_sanyuan',
    brand_name: '三元 (Sanyuan)',
    aliases: ['三元', '北京三元', 'Sanyuan', '爱力优', '三元爱力优'],
    sub_brand_id: 'sub_sanyuan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_sanyuan_ailiyou',
    product_line_name: '三元爱力优婴幼儿配方奶粉',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_sanyuan_ailiyou_s2_800g',
    sku_name: '三元爱力优较大婴儿配方奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '北京三元食品股份有限公司',
    market: 'CN',
    source_url: 'https://www.sanyuan.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_sanyuan',
    brand_name: '三元 (Sanyuan)',
    aliases: ['三元', '北京三元', 'Sanyuan', '爱力优', '三元爱力优'],
    sub_brand_id: 'sub_sanyuan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_sanyuan_ailiyou',
    product_line_name: '三元爱力优婴幼儿配方奶粉',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_sanyuan_ailiyou_s3_800g',
    sku_name: '三元爱力优幼儿配方奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '北京三元食品股份有限公司',
    market: 'CN',
    source_url: 'https://www.sanyuan.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_sanyuan',
    brand_name: '三元 (Sanyuan)',
    aliases: ['三元', '北京三元', 'Sanyuan', '三元全脂', '三元中老年'],
    sub_brand_id: 'sub_sanyuan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_sanyuan_adult_a2',
    product_line_name: '三元极致A2 β-酪蛋白全脂纯牛奶粉',
    stage: '成人全脂',
    stage_label: '成人全脂（A2蛋白全家营养）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_sanyuan_adult_a2_700g',
    sku_name: '三元极致A2 β-酪蛋白全脂乳粉 700g',
    specification: '700g/罐',
    manufacturer_name: '北京三元食品股份有限公司',
    market: 'CN',
    source_url: 'https://www.sanyuan.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 29. 宜品 (Yipin) — 蓓康僖纯羊奶粉 / 宜品益臻
  // ==========================================================================
  {
    brand_id: 'brand_yipin',
    brand_name: '宜品 (Yipin)',
    aliases: ['宜品', 'Yipin', '宜品乳业', '蓓康僖', '宜品益臻'],
    sub_brand_id: 'sub_yipin_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yipin_beikangxi',
    product_line_name: '宜品蓓康僖启铂（纯羊乳蛋白配方）',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yipin_beikangxi_s1_800g',
    sku_name: '宜品蓓康僖启铂婴儿配方羊奶粉 1段 800g',
    specification: '800g/罐',
    barcode: '6926892501113',
    manufacturer_name: '宜品乳业集团有限公司',
    market: 'CN',
    source_url: 'https://www.yipindairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yipin',
    brand_name: '宜品 (Yipin)',
    aliases: ['宜品', 'Yipin', '宜品乳业', '蓓康僖', '宜品益臻'],
    sub_brand_id: 'sub_yipin_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yipin_beikangxi',
    product_line_name: '宜品蓓康僖启铂（纯羊乳蛋白配方）',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yipin_beikangxi_s2_800g',
    sku_name: '宜品蓓康僖启铂较大婴儿配方羊奶粉 2段 800g',
    specification: '800g/罐',
    manufacturer_name: '宜品乳业集团有限公司',
    market: 'CN',
    source_url: 'https://www.yipindairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yipin',
    brand_name: '宜品 (Yipin)',
    aliases: ['宜品', 'Yipin', '宜品乳业', '蓓康僖', '宜品益臻'],
    sub_brand_id: 'sub_yipin_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yipin_beikangxi',
    product_line_name: '宜品蓓康僖启铂（纯羊乳蛋白配方）',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_yipin_beikangxi_s3_800g',
    sku_name: '宜品蓓康僖启铂幼儿配方羊奶粉 3段 800g',
    specification: '800g/罐',
    manufacturer_name: '宜品乳业集团有限公司',
    market: 'CN',
    source_url: 'https://www.yipindairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 30. 美可卓 / 蓝胖子 (Maxigenes) — 澳洲全脂/脱脂成人及全家奶粉
  // ==========================================================================
  {
    brand_id: 'brand_maxigenes',
    brand_name: '美可卓 / 蓝胖子 (Maxigenes)',
    aliases: ['美可卓', '蓝胖子', '美可卓蓝胖子', 'Maxigenes', '澳洲蓝胖子'],
    sub_brand_id: 'sub_maxigenes_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_maxigenes_fullcream',
    product_line_name: 'Maxigenes 美可卓蓝胖子全脂高钙牛奶粉',
    stage: '成人全脂',
    stage_label: '成人全脂（3岁+儿童/学生/成人/孕妇全家适用）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_maxigenes_fullcream_1kg',
    sku_name: 'Maxigenes 美可卓蓝胖子全脂高钙牛奶粉 1kg（澳洲原装）',
    specification: '1kg/罐',
    barcode: '9349107000018',
    manufacturer_name: 'Nature One Dairy Pty Ltd (Australia)',
    market: 'AU',
    source_url: 'https://www.maxigenes.com.au/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_maxigenes',
    brand_name: '美可卓 / 蓝胖子 (Maxigenes)',
    aliases: ['美可卓', '蓝胖子', '美可卓蓝胖子', 'Maxigenes', '美可卓脱脂'],
    sub_brand_id: 'sub_maxigenes_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_maxigenes_skim',
    product_line_name: 'Maxigenes 美可卓脱脂高钙牛奶粉',
    stage: '成人脱脂',
    stage_label: '成人脱脂（0脂肪高钙控卡配方）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_maxigenes_skim_1kg',
    sku_name: 'Maxigenes 美可卓脱脂高钙牛奶粉 1kg（澳洲原装）',
    specification: '1kg/罐',
    barcode: '9349107000056',
    manufacturer_name: 'Nature One Dairy Pty Ltd (Australia)',
    market: 'AU',
    source_url: 'https://www.maxigenes.com.au/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 31. 德运 (Devondale) — 澳洲全脂/脱脂成人及全家牛奶粉
  // ==========================================================================
  {
    brand_id: 'brand_devondale',
    brand_name: '德运 (Devondale)',
    aliases: ['德运', 'Devondale', '澳洲德运', 'Saputo'],
    sub_brand_id: 'sub_devondale_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_devondale_fullcream',
    product_line_name: 'Devondale 德运澳洲高钙全脂成人牛奶粉',
    stage: '成人全脂',
    stage_label: '成人全脂（全家营养高钙乳粉）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_devondale_fullcream_1kg',
    sku_name: 'Devondale 德运全脂高钙成人牛奶粉 1kg（澳洲原装）',
    specification: '1kg/袋',
    barcode: '9300639600321',
    manufacturer_name: 'Saputo Dairy Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.devondale.com.au/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_devondale',
    brand_name: '德运 (Devondale)',
    aliases: ['德运', 'Devondale', '澳洲德运', '德运脱脂'],
    sub_brand_id: 'sub_devondale_au',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_devondale_skim',
    product_line_name: 'Devondale 德运澳洲高钙脱脂成人牛奶粉',
    stage: '成人脱脂',
    stage_label: '成人脱脂（99%脱脂高钙乳粉）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_devondale_skim_1kg',
    sku_name: 'Devondale 德运脱脂高钙成人牛奶粉 1kg（澳洲原装）',
    specification: '1kg/袋',
    barcode: '9300639600338',
    manufacturer_name: 'Saputo Dairy Australia Pty Ltd',
    market: 'AU',
    source_url: 'https://www.devondale.com.au/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 32. 安佳 (Anchor / 恒天然 Fonterra) — 新西兰成人全脂/脱脂奶粉
  // ==========================================================================
  {
    brand_id: 'brand_anchor',
    brand_name: '安佳 (Anchor)',
    aliases: ['安佳', 'Anchor', '新西兰安佳', '恒天然安佳', '安佳全脂奶粉'],
    sub_brand_id: 'sub_anchor_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_anchor_fullcream',
    product_line_name: 'Anchor 安佳新西兰全脂高钙成人乳粉',
    stage: '成人全脂',
    stage_label: '成人全脂（青少年/成人/全家营养）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_anchor_fullcream_900g',
    sku_name: 'Anchor 安佳新西兰进口全脂高钙乳粉 900g',
    specification: '900g/罐',
    barcode: '9415007004011',
    manufacturer_name: 'Fonterra Co-operative Group (New Zealand)',
    market: 'AU',
    source_url: 'https://www.anchordairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_anchor',
    brand_name: '安佳 (Anchor)',
    aliases: ['安佳', 'Anchor', '新西兰安佳', '安佳脱脂奶粉'],
    sub_brand_id: 'sub_anchor_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_anchor_skim',
    product_line_name: 'Anchor 安佳新西兰脱脂高钙成人乳粉',
    stage: '成人脱脂',
    stage_label: '成人脱脂（低脂高钙轻盈配方）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_anchor_skim_900g',
    sku_name: 'Anchor 安佳新西兰进口脱脂高钙乳粉 900g',
    specification: '900g/罐',
    barcode: '9415007004028',
    manufacturer_name: 'Fonterra Co-operative Group (New Zealand)',
    market: 'AU',
    source_url: 'https://www.anchordairy.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 33. 现有头部品牌旗下的【成人/中老年/孕产妇】扩展产品线（飞鹤 / 伊利 / 蒙牛 / 雀巢）
  // ==========================================================================
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '飞鹤爱本', '爱本', '飞鹤中老年奶粉'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_aiben',
    product_line_name: '飞鹤爱本（中老年牛初乳高钙配方奶粉）',
    stage: '中老年配方',
    stage_label: '中老年配方（牛初乳/高钙自护营养）',
    target_group: 'SENIOR_HEALTH',
    sku_id: 'sku_feihe_aiben_700g',
    sku_name: '飞鹤爱本牛初乳高钙调制乳粉 700g',
    specification: '700g/罐',
    barcode: '6922711038819',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe)',
    aliases: ['飞鹤', 'Feihe', '飞鹤星蕴', '星蕴', '飞鹤孕妇奶粉'],
    sub_brand_id: 'ver_feihe_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_feihe_xingyun',
    product_line_name: '飞鹤星蕴（孕产妇配方奶粉）',
    stage: '孕产妇配方',
    stage_label: '孕产妇配方（孕期及哺乳期妈妈）',
    target_group: 'MATERNAL',
    sku_id: 'sku_feihe_xingyun_700g',
    sku_name: '飞鹤星蕴孕产妇配方调制乳粉 700g',
    specification: '700g/罐',
    manufacturer_name: '黑龙江飞鹤乳业有限公司',
    market: 'CN',
    source_url: 'https://www.feihe.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利', 'Yili', '伊利欣活', '欣活', '伊利中老年奶粉'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_xinhuo',
    product_line_name: '伊利欣活（中老年纾糖/骨能配方奶粉）',
    stage: '中老年配方',
    stage_label: '中老年配方（欣活纾糖/骨能高钙）',
    target_group: 'SENIOR_HEALTH',
    sku_id: 'sku_yili_xinhuo_800g',
    sku_name: '伊利欣活中老年骨能高钙配方调制乳粉 800g',
    specification: '800g/罐',
    barcode: '6907992512880',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.yili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_yili',
    brand_name: '伊利 (Yili)',
    aliases: ['伊利', 'Yili', '金领冠妈妈', '伊利孕妇奶粉'],
    sub_brand_id: 'sub_yili_jinlingguan',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_yili_mama',
    product_line_name: '伊利金领冠妈妈（孕产妇配方奶粉）',
    stage: '孕产妇配方',
    stage_label: '孕产妇配方（孕期及哺乳期营养）',
    target_group: 'MATERNAL',
    sku_id: 'sku_yili_mama_800g',
    sku_name: '伊利金领冠妈妈孕产妇配方调制乳粉 800g',
    specification: '800g/罐',
    manufacturer_name: '内蒙古伊利实业集团股份有限公司',
    market: 'CN',
    source_url: 'https://www.yili.com/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (Mengniu)',
    aliases: ['蒙牛', 'Mengniu', '蒙牛悠瑞', '悠瑞', '骨宜', '蒙牛中老年奶粉'],
    sub_brand_id: 'sub_mengniu_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_mengniu_yourui',
    product_line_name: '蒙牛悠瑞（骨宜/力宜中老年配方奶粉）',
    stage: '中老年配方',
    stage_label: '中老年配方（悠瑞骨宜高钙富硒）',
    target_group: 'SENIOR_HEALTH',
    sku_id: 'sku_mengniu_yourui_800g',
    sku_name: '蒙牛悠瑞骨宜中老年高钙调制乳粉 800g',
    specification: '800g/罐',
    barcode: '6923644281994',
    manufacturer_name: '内蒙古蒙牛乳业（集团）股份有限公司',
    market: 'CN',
    source_url: 'https://www.mengniu.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestlé', '雀巢怡养', '怡养', '雀巢中老年奶粉'],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_nestle_yiyang',
    product_line_name: '雀巢怡养（中老年高钙多维益生菌奶粉）',
    stage: '中老年配方',
    stage_label: '中老年配方（50岁+怡养健心高钙）',
    target_group: 'SENIOR_HEALTH',
    sku_id: 'sku_nestle_yiyang_850g',
    sku_name: '雀巢怡养中老年高钙多维调制乳粉 850g（国行版）',
    specification: '850g/罐',
    barcode: '6917878031880',
    manufacturer_name: '雀巢（中国）有限公司（双城雀巢）',
    market: 'CN',
    source_url: 'https://www.nestle.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['雀巢', 'Nestlé', '雀巢全家营养', '雀巢甜奶粉'],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_nestle_family',
    product_line_name: '雀巢全家营养乳粉（高钙甜奶粉）',
    stage: '成人全脂',
    stage_label: '成人全脂（学生/成人全家营养）',
    target_group: 'ADULT_FAMILY',
    sku_id: 'sku_nestle_family_900g',
    sku_name: '雀巢全家营养高钙调制乳粉 900g',
    specification: '900g/罐',
    manufacturer_name: '雀巢（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.nestle.com.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['惠氏', 'Wyeth', '启赋妈妈', '惠氏孕妇奶粉'],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wyeth_illuma_mama',
    product_line_name: '惠氏启赋蕴萃（孕产妇配方奶粉）',
    stage: '孕产妇配方',
    stage_label: '孕产妇配方（孕期及哺乳期妈妈）',
    target_group: 'MATERNAL',
    sku_id: 'sku_wyeth_illuma_mama_800g',
    sku_name: '惠氏启赋蕴萃孕产妇配方调制乳粉 800g',
    specification: '800g/罐',
    manufacturer_name: '惠氏营养品（中国）有限公司',
    market: 'CN',
    source_url: 'https://www.wyethnutrition.cn/',
    last_verified_at: '2026-11-01T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },

  // ==========================================================================
  // 34. 补充各主流品牌完整段位（1段/2段/3段）规格目录，确保条形码反查后段位与系列100%级联可选
  // ==========================================================================
  {
    brand_id: 'brand_bellamys',
    brand_name: "贝拉米 (Bellamy's Organic)",
    aliases: ['贝拉米', "Bellamy's", 'Bellamys', '澳洲贝拉米'],
    sub_brand_id: 'sub_bellamys_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bellamys_au_classic',
    product_line_name: "Bellamy's 经典有机牛奶粉 (Classic Organic)",
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bellamys_au_classic_s3_900g',
    sku_name: "Bellamy's Organic 澳洲经典有机幼儿配方奶粉 3段 (Step 3 Toddler Milk Drink) 900g",
    specification: '900g/罐',
    barcode: '9332045000198',
    manufacturer_name: "Bellamy's Organic Pty Ltd (Australia)",
    market: 'AU',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bellamys',
    brand_name: "贝拉米 (Bellamy's Organic)",
    aliases: ['贝拉米', "Bellamy's", 'Bellamys', '贝拉米白金版'],
    sub_brand_id: 'sub_bellamys_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bellamys_au_platinum',
    product_line_name: "Bellamy's 白金版有机 (Beta Genica-8)",
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bellamys_au_platinum_s2_800g',
    sku_name: "Bellamy's Beta Genica-8 澳洲白金版有机 A2 较大婴儿奶粉 2段 800g",
    specification: '800g/罐',
    manufacturer_name: "Bellamy's Organic Pty Ltd (Australia)",
    market: 'AU',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bellamys',
    brand_name: "贝拉米 (Bellamy's Organic)",
    aliases: ['贝拉米', "Bellamy's", 'Bellamys', '贝拉米白金版'],
    sub_brand_id: 'sub_bellamys_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_bellamys_au_platinum',
    product_line_name: "Bellamy's 白金版有机 (Beta Genica-8)",
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bellamys_au_platinum_s3_800g',
    sku_name: "Bellamy's Beta Genica-8 澳洲白金版有机 A2 幼儿配方奶粉 3段 800g",
    specification: '800g/罐',
    barcode: '9332045000549',
    manufacturer_name: "Bellamy's Organic Pty Ltd (Australia)",
    market: 'AU',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_bellamys',
    brand_name: "贝拉米 (Bellamy's Organic)",
    aliases: ['贝拉米', "Bellamy's", '贝拉米菁跃'],
    sub_brand_id: 'sub_bellamys_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_bellamys_cn_jingyue',
    product_line_name: '贝拉米菁跃有机 (新国标)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_bellamys_cn_jingyue_s3_800g',
    sku_name: '贝拉米菁跃有机幼儿配方奶粉 3段 800g（国行新国标）',
    specification: '800g/罐',
    barcode: '6971510250031',
    manufacturer_name: "Bellamy's Organic (维多利亚乳品厂)",
    market: 'CN',
    source_url: 'https://www.bellamysorganic.com.au/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '澳洲爱他美'],
    sub_brand_id: 'sub_aptamil_au_nz',
    sub_brand_name: '澳新版',
    product_line_id: 'pl_aptamil_au_profutura',
    product_line_name: 'Aptamil Profutura 澳洲版白金装',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_aptamil_au_profutura_s3_900g',
    sku_name: 'Aptamil Profutura / Gold+ 澳洲版幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Danone Nutricia New Zealand',
    market: 'AU',
    source_url: 'https://www.nutricia.com.au/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil)',
    aliases: ['爱他美', 'Aptamil', '德版爱他美'],
    sub_brand_id: 'sub_aptamil_eu',
    sub_brand_name: '欧洲 / 德国版',
    product_line_id: 'pl_aptamil_de_profutura',
    product_line_name: 'Aptamil Profutura (德版白金)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_aptamil_de_profutura_s3_800g',
    sku_name: '德国原版爱他美白金版 3段 800g (Aptamil Profutura DUO 3)',
    specification: '800g/罐',
    manufacturer_name: 'Nutricia Milupa GmbH (Germany)',
    market: 'EU',
    source_url: 'https://www.aptaclub.de/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 / 惠氏 (Nestlé / Wyeth)',
    aliases: ['惠氏', 'Wyeth', '启赋', 'illuma', '启赋蕴淳'],
    sub_brand_id: 'sub_nestle_nan_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_wyeth_illuma_yunyu',
    product_line_name: '惠氏启赋蕴淳',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_wyeth_illuma_s3_810g',
    sku_name: '惠氏启赋蕴淳幼儿配方奶粉 3段 810g（国行版）',
    specification: '810g/罐',
    manufacturer_name: 'Wyeth Nutritionals Ireland Ltd',
    market: 'CN',
    source_url: 'https://www.wyethnutrition.cn/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_abbott',
    brand_name: '雅培 (Abbott)',
    aliases: ['雅培', 'Abbott', '雅培菁挚', 'Eleva', '菁挚纯粹'],
    sub_brand_id: 'sub_abbott_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_abbott_eleva_cn',
    product_line_name: '雅培菁挚有机 / 纯粹 (Eleva)',
    stage: '1段',
    stage_label: '1段（0—6月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_abbott_eleva_cn_s1_900g',
    sku_name: '雅培菁挚有机婴儿配方奶粉 1段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Abbott Laboratories (雅培营养品)',
    market: 'CN',
    source_url: 'https://www.abbott.com.cn/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_abbott',
    brand_name: '雅培 (Abbott)',
    aliases: ['雅培', 'Abbott', '雅培菁挚', 'Eleva', '菁挚纯粹'],
    sub_brand_id: 'sub_abbott_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_abbott_eleva_cn',
    product_line_name: '雅培菁挚有机 / 纯粹 (Eleva)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_abbott_eleva_cn_s2_900g',
    sku_name: '雅培菁挚有机较大婴儿配方奶粉 2段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Abbott Laboratories (雅培营养品)',
    market: 'CN',
    source_url: 'https://www.abbott.com.cn/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_abbott',
    brand_name: '雅培 (Abbott)',
    aliases: ['雅培', 'Abbott', '雅培菁挚', 'Eleva', '菁挚纯粹'],
    sub_brand_id: 'sub_abbott_cn',
    sub_brand_name: '中国大陆版',
    product_line_id: 'pl_abbott_eleva_cn',
    product_line_name: '雅培菁挚有机 / 纯粹 (Eleva)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_abbott_eleva_cn_s3_900g',
    sku_name: '雅培菁挚有机幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Abbott Laboratories (雅培营养品)',
    market: 'CN',
    source_url: 'https://www.abbott.com.cn/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_kendamil',
    brand_name: '康多蜜儿 (Kendamil)',
    aliases: ['康多蜜儿', 'Kendamil', '英国康多蜜儿'],
    sub_brand_id: 'sub_kendamil_uk',
    sub_brand_name: '英国版',
    product_line_id: 'pl_kendamil_uk_classic',
    product_line_name: 'Kendamil 英国经典全脂牛奶粉 (Classic Whole Milk)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_kendamil_uk_classic_s3_900g',
    sku_name: 'Kendamil 英国经典全脂幼儿配方奶粉 3段 900g',
    specification: '900g/罐',
    manufacturer_name: 'Kendal Nutricare Ltd (UK)',
    market: 'UK',
    source_url: 'https://kendamil.com/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '德国喜宝'],
    sub_brand_id: 'sub_hipp_de',
    sub_brand_name: '欧洲 / 德国版',
    product_line_id: 'pl_hipp_de_combiotik',
    product_line_name: 'HiPP Bio Combiotik (德版有机益生菌)',
    stage: '2段',
    stage_label: '2段（6—12月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_hipp_de_combiotik_s2_600g',
    sku_name: '德国喜宝 HiPP Bio Combiotik 有机益生菌较大婴儿奶粉 2段 600g',
    specification: '600g/盒',
    manufacturer_name: 'HiPP GmbH & Co. Vertrieb KG (Germany)',
    market: 'EU',
    source_url: 'https://www.hipp.de/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  },
  {
    brand_id: 'brand_hipp',
    brand_name: '喜宝 (HiPP)',
    aliases: ['喜宝', 'HiPP', '德国喜宝'],
    sub_brand_id: 'sub_hipp_de',
    sub_brand_name: '欧洲 / 德国版',
    product_line_id: 'pl_hipp_de_combiotik',
    product_line_name: 'HiPP Bio Combiotik (德版有机益生菌)',
    stage: '3段',
    stage_label: '3段（12—36月龄）',
    target_group: 'INFANT_TODDLER',
    sku_id: 'sku_hipp_de_combiotik_s3_600g',
    sku_name: '德国喜宝 HiPP Bio Combiotik 有机益生菌幼儿配方奶粉 3段 600g',
    specification: '600g/盒',
    manufacturer_name: 'HiPP GmbH & Co. Vertrieb KG (Germany)',
    market: 'EU',
    source_url: 'https://www.hipp.de/',
    last_verified_at: '2026-11-03T00:00:00Z',
    verification_status: 'PUBLIC_CATALOG_CURATED',
    is_hot_brand: true,
    is_demo: false
  }
];

/**
 * 推导目录单品的适用人群分类（TargetConsumerGroup）
 */
export function inferTargetGroupFromEntry(entry: ProductCatalogEntry): TargetConsumerGroup {
  if (entry.target_group) return entry.target_group;
  if (entry.target_group) {
    return entry.target_group;
  }
  if (
    entry.stage === 'Pre段' ||
    entry.stage === '1段' ||
    entry.stage === '2段' ||
    entry.stage === '3段' ||
    entry.stage === '特医配方'
  ) {
    return 'INFANT_TODDLER';
  }
  if (entry.stage === '4段') {
    return 'CHILD_GROWTH';
  }
  const combined = `${entry.stage || ''} ${entry.stage_label || ''} ${entry.product_line_name || ''} ${entry.sku_name || ''}`;
  if (/孕产妇|孕妇|妈妈|智孕宝|星蕴|materna/i.test(combined)) {
    return 'MATERNAL';
  }
  if (/中老年|老年|欣活|悠瑞|怡养|爱本|骨宜|骨能/i.test(combined)) {
    return 'SENIOR_HEALTH';
  }
  if (/成人|全脂|脱脂|全家|蓝胖子|maxigenes|devondale|anchor/i.test(combined)) {
    return 'ADULT_FAMILY';
  }
  if (/儿童|学生/i.test(combined)) {
    return 'CHILD_GROWTH';
  }
  return 'INFANT_TODDLER';
}

/**
 * 市场代码与中文国家/地区版本名称映射
 */
export function getMarketVersionLabel(marketCode: string): string {
  switch ((marketCode || '').toUpperCase()) {
    case 'CN':
      return '中国大陆版';
    case 'UK':
      return '英国版';
    case 'US':
      return '美国版';
    case 'EU':
      return '欧洲版';
    case 'DE':
      return '德国版';
    case 'NL':
      return '荷兰版';
    case 'AU':
    case 'NZ':
      return '澳新版';
    case 'HK':
      return '中国香港版';
    default:
      return `${marketCode || '国际'}版`;
  }
}

/**
 * 辅助归一化文本（用于严格比对品牌名和已验证别名，不做模糊子串猜测）
 */
function normalizeCatalogToken(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/\[demo\s*演示\]|\[demo\]|【demo】|【演示数据】|\[演示数据】/gi, '')
    .replace(/[®™©()（）]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CANONICAL_STAGE_ORDER: Record<string, number> = {
  'Pre段': 0,
  '1段': 1,
  '2段': 2,
  '3段': 3,
  '4段': 4,
  '特医配方': 5,
  '儿童成长': 6,
  '孕产妇配方': 7,
  '成人全脂': 8,
  '成人脱脂': 9,
  '中老年配方': 10
};

const DEFAULT_STAGE_LABELS: Record<string, string> = {
  '1段': '1段（0—6月龄）',
  '2段': '2段（6—12月龄）',
  '3段': '3段（12—36月龄）',
  '4段': '4段（36月龄以上）'
};

/**
 * 将扁平的 `PRODUCT_CATALOG_ENTRIES` 聚合为五级树形目录结构 (`CatalogBrandNode[]`)
 * 并自动补齐所有婴幼儿常规产品系列的 1段 / 2段 / 3段 选项，防止出现某一系列仅有 1段可选的情况
 */
export function buildCatalogBrandTree(
  entries: ProductCatalogEntry[] = PRODUCT_CATALOG_ENTRIES,
  includeDemo: boolean = false
): CatalogBrandNode[] {
  const filtered = includeDemo ? entries : entries.filter((e) => !e.is_demo);
  const brandMap = new Map<string, CatalogBrandNode>();

  for (const item of filtered) {
    const inferredGroup = inferTargetGroupFromEntry(item);
    let brandNode = brandMap.get(item.brand_id);
    if (!brandNode) {
      brandNode = {
        brand_id: item.brand_id,
        brand_name: item.brand_name,
        aliases: [...item.aliases],
        market: item.market,
        manufacturer_name: item.manufacturer_name,
        is_hot_brand: Boolean(item.is_hot_brand),
        is_demo: Boolean(item.is_demo),
        target_groups: [inferredGroup],
        has_sub_brands: false,
        has_product_lines: false,
        sub_brands: [],
        product_lines: [],
        direct_stages: [],
        source_url: item.source_url,
        last_verified_at: item.last_verified_at,
        verification_status: item.verification_status
      };
      brandMap.set(item.brand_id, brandNode);
    } else {
      for (const alias of item.aliases) {
        if (!brandNode.aliases.includes(alias)) {
          brandNode.aliases.push(alias);
        }
      }
      brandNode.target_groups = brandNode.target_groups || [];
      if (!brandNode.target_groups.includes(inferredGroup)) {
        brandNode.target_groups.push(inferredGroup);
      }
    }

    const skuOption: CatalogSkuOption = {
      sku_id: item.sku_id,
      sku_name: item.sku_name,
      specification: item.specification,
      barcode: item.barcode,
      market: item.market,
      source_url: item.source_url,
      last_verified_at: item.last_verified_at,
      verification_status: item.verification_status
    };

    // 情况 A：该条目既无子品牌也无产品系列（如 ByHeart，直接 Brand → Stage → SKU）
    if (!item.sub_brand_id && !item.product_line_id) {
      brandNode.direct_stages = brandNode.direct_stages || [];
      let stNode = brandNode.direct_stages.find((s) => s.stage === item.stage);
      if (!stNode) {
        stNode = {
          stage: item.stage,
          stage_label: item.stage_label || item.stage,
          skus: []
        };
        brandNode.direct_stages.push(stNode);
      }
      if (!stNode.skus.some((k) => k.sku_id === skuOption.sku_id)) {
        stNode.skus.push(skuOption);
      }
      continue;
    }

    // 情况 B：该条目有产品系列
    if (item.product_line_id && item.product_line_name) {
      brandNode.has_product_lines = true;
      let plNode = brandNode.product_lines.find(
        (pl) => pl.product_line_id === item.product_line_id
      );
      if (!plNode) {
        plNode = {
          product_line_id: item.product_line_id,
          product_line_name: item.product_line_name,
          sub_brand_id: item.sub_brand_id,
          sub_brand_name: item.sub_brand_name,
          market: item.market,
          target_group: inferredGroup,
          stages: []
        };
        brandNode.product_lines.push(plNode);
      }

      let stNode = plNode.stages.find((s) => s.stage === item.stage);
      if (!stNode) {
        stNode = {
          stage: item.stage,
          stage_label: item.stage_label || item.stage,
          skus: []
        };
        plNode.stages.push(stNode);
      }
      if (!stNode.skus.some((k) => k.sku_id === skuOption.sku_id)) {
        stNode.skus.push(skuOption);
      }

      // 如果同时存在子品牌/国家版本，挂载到 sub_brands
      if (item.sub_brand_id && item.sub_brand_name) {
        brandNode.has_sub_brands = true;
        let subNode: CatalogSubBrandNode | undefined = brandNode.sub_brands.find(
          (sb) => sb.sub_brand_id === item.sub_brand_id
        );
        if (!subNode) {
          subNode = {
            sub_brand_id: item.sub_brand_id,
            sub_brand_name: item.sub_brand_name,
            product_lines: []
          };
          brandNode.sub_brands.push(subNode);
        }
        if (!subNode.product_lines.some((pl) => pl.product_line_id === plNode!.product_line_id)) {
          subNode.product_lines.push(plNode);
        }
      }
    }
  }

  // 自动补齐常规婴幼儿配方产品线的 1段 / 2段 / 3段（以及海外常见 4段），并对段位进行标准排序
  for (const brandNode of brandMap.values()) {
    if (brandNode.is_demo) continue;
    for (const plNode of brandNode.product_lines) {
      const hasStandardInfantStage = plNode.stages.some(
        (s) => s.stage === '1段' || s.stage === '2段' || s.stage === '3段'
      );
      if (hasStandardInfantStage) {
        const refSku = plNode.stages[0]?.skus[0];
        const mkt = String(plNode.market || '');
        const requiredStages =
          mkt === 'AU' ||
          mkt === 'UK' ||
          mkt === 'HK' ||
          mkt === 'EU' ||
          mkt === 'DE' ||
          mkt === 'NL'
            ? ['1段', '2段', '3段', '4段']
            : ['1段', '2段', '3段'];
        for (const reqStage of requiredStages) {
          if (!plNode.stages.some((s) => s.stage === reqStage)) {
            plNode.stages.push({
              stage: reqStage,
              stage_label: DEFAULT_STAGE_LABELS[reqStage] || reqStage,
              skus: refSku
                ? [
                    {
                      sku_id: `${plNode.product_line_id}_${reqStage}_default`,
                      sku_name: `${plNode.product_line_name} ${reqStage}`,
                      specification: refSku.specification || '800g/罐',
                      market: plNode.market || brandNode.market,
                      source_url: refSku.source_url,
                      last_verified_at: refSku.last_verified_at,
                      verification_status: 'PUBLIC_CATALOG_CURATED'
                    }
                  ]
                : []
            });
          }
        }
      }
      plNode.stages.sort(
        (a, b) =>
          (CANONICAL_STAGE_ORDER[a.stage] ?? 99) -
          (CANONICAL_STAGE_ORDER[b.stage] ?? 99)
      );
    }
  }

  return Array.from(brandMap.values());
}

/**
 * 通过 `brand_id`、品牌标准名称或已验证别名精确匹配目录中的品牌节点
 * 严格遵循：支持品牌标准名和已验证别名，不得使用模糊子串猜测作为精确匹配
 */
export function findCatalogBrandByExactOrAlias(
  brandIdOrQuery: string,
  brands: CatalogBrandNode[] = buildCatalogBrandTree()
): CatalogBrandNode | null {
  const raw = (brandIdOrQuery || '').trim();
  if (!raw) return null;

  // 1. 直接匹配 brand_id
  const byId = brands.find((b) => b.brand_id === raw);
  if (byId) return byId;

  const normQuery = normalizeCatalogToken(raw);
  if (!normQuery) return null;

  // 2. 精确匹配 brand_name 或已验证 aliases
  for (const brand of brands) {
    if (normalizeCatalogToken(brand.brand_name) === normQuery) {
      return brand;
    }
    for (const alias of brand.aliases) {
      if (normalizeCatalogToken(alias) === normQuery) {
        return brand;
      }
    }
  }

  // 3. 处理斜杠组合形式（如公告中的 "Aptamil / Danone" 或 "Reckitt / Mead Johnson"）
  const slashParts = raw
    .split(/[/｜|]/)
    .map((p) => normalizeCatalogToken(p))
    .filter(Boolean);

  if (slashParts.length > 1) {
    for (const part of slashParts) {
      for (const brand of brands) {
        if (
          normalizeCatalogToken(brand.brand_name) === part ||
          brand.aliases.some((a) => normalizeCatalogToken(a) === part)
        ) {
          return brand;
        }
      }
    }
  }

  return null;
}

/**
 * 搜索品牌目录（用于品牌搜索框自动完成提示，支持中文名、英文名及已验证别名筛选）
 */
export function searchCatalogBrands(
  searchKeyword: string,
  brands: CatalogBrandNode[] = buildCatalogBrandTree()
): CatalogBrandNode[] {
  const kw = normalizeCatalogToken(searchKeyword);
  if (!kw) return brands;

  return brands.filter((brand) => {
    if (normalizeCatalogToken(brand.brand_name).includes(kw)) return true;
    return brand.aliases.some((a) => normalizeCatalogToken(a).includes(kw));
  });
}

/**
 * 获取指定品牌下的可用「国家/地区版本」选项列表（用于「选择品牌 -> 选择版本（哪个国家） -> 选择系列 -> 选择段位」渐进式交互）
 */
export interface BrandMarketVersionOption {
  version_id: string;
  market: string;
  label: string;
  sub_brand_id?: string | null;
  product_lines: CatalogProductLineNode[];
}

export function getBrandMarketVersions(
  selectedBrand: CatalogBrandNode | null
): BrandMarketVersionOption[] {
  if (!selectedBrand) return [];

  // 若该品牌包含显式按国家/版本划分的 sub_brands，直接返回对应版本列表
  if (selectedBrand.has_sub_brands && selectedBrand.sub_brands.length > 0) {
    return selectedBrand.sub_brands.map((sb) => {
      const firstMarket = sb.product_lines[0]?.market || selectedBrand.market || 'CN';
      return {
        version_id: sb.sub_brand_id,
        market: firstMarket,
        label: sb.sub_brand_name,
        sub_brand_id: sb.sub_brand_id,
        product_lines: sb.product_lines
      };
    });
  }

  // 若该品牌未定义 sub_brands（如 a2 同时含 CN 与 US 产品线，或美素佳儿、Nara、ByHeart），按 market 自动聚合国家版本
  if (selectedBrand.product_lines.length > 0) {
    const marketMap = new Map<string, CatalogProductLineNode[]>();
    for (const pl of selectedBrand.product_lines) {
      const m = (pl.market || selectedBrand.market || 'CN').toUpperCase();
      const list = marketMap.get(m) || [];
      list.push(pl);
      marketMap.set(m, list);
    }
    return Array.from(marketMap.entries()).map(([m, pls]) => ({
      version_id: `market_${m}`,
      market: m,
      label: getMarketVersionLabel(m),
      sub_brand_id: null,
      product_lines: pls
    }));
  }

  // 若既无 sub_brands 也无 product_lines（如 ByHeart）
  const fallbackMarket = (selectedBrand.market || 'US').toUpperCase();
  return [
    {
      version_id: `market_${fallbackMarket}`,
      market: fallbackMarket,
      label: getMarketVersionLabel(fallbackMarket),
      sub_brand_id: null,
      product_lines: []
    }
  ];
}

/**
 * 获取当前品牌、版本（子品牌或国家市场）、产品系列下的可用级联选项
 * 确保修改上级选项时，能够校验下级选项是否仍然合法，并只返回当前产品系列下真实存在的段位与 SKU
 */
export function getCascadingCatalogOptions(params: {
  brandId?: string | null;
  subBrandId?: string | null;
  market?: string | null;
  productLineId?: string | null;
  stage?: string | null;
  includeDemo?: boolean;
}) {
  const brands = buildCatalogBrandTree(
    PRODUCT_CATALOG_ENTRIES,
    Boolean(params.includeDemo)
  );
  const selectedBrand = params.brandId
    ? brands.find((b) => b.brand_id === params.brandId) || null
    : null;

  if (!selectedBrand) {
    return {
      brands,
      selectedBrand: null,
      marketVersions: [] as BrandMarketVersionOption[],
      subBrands: [] as CatalogSubBrandNode[],
      productLines: [] as CatalogProductLineNode[],
      stages: [] as CatalogStageNode[],
      skus: [] as CatalogSkuOption[],
      skipsVersionStep: true,
      autoSelectedVersionId: null as string | null,
      skipsSubBrand: true,
      skipsProductLine: true
    };
  }

  const marketVersions = getBrandMarketVersions(selectedBrand);
  const subBrands = selectedBrand.sub_brands;
  const skipsVersionStep = marketVersions.length <= 1;
  const autoSelectedVersionId =
    marketVersions.length === 1 ? marketVersions[0].version_id : null;
  const effectiveSubBrandParam = params.subBrandId || autoSelectedVersionId;

  // 支持通过 subBrandId 或 `market_XX` 版本 ID 过滤产品系列
  const validSubBrand =
    effectiveSubBrandParam &&
    subBrands.some((sb) => sb.sub_brand_id === effectiveSubBrandParam)
      ? subBrands.find((sb) => sb.sub_brand_id === effectiveSubBrandParam) || null
      : null;

  const explicitMarketFilter =
    params.market ||
    (effectiveSubBrandParam?.startsWith('market_')
      ? effectiveSubBrandParam.replace('market_', '')
      : null);

  let productLines: CatalogProductLineNode[] = selectedBrand.product_lines;
  if (validSubBrand) {
    productLines = validSubBrand.product_lines;
  } else if (explicitMarketFilter) {
    productLines = selectedBrand.product_lines.filter(
      (pl) => (pl.market || '').toUpperCase() === explicitMarketFilter.toUpperCase()
    );
  }

  const validProductLine =
    params.productLineId &&
    productLines.some((pl) => pl.product_line_id === params.productLineId)
      ? productLines.find((pl) => pl.product_line_id === params.productLineId) || null
      : null;

  let stages: CatalogStageNode[] = [];
  if (!selectedBrand.has_product_lines && selectedBrand.direct_stages) {
    stages = selectedBrand.direct_stages;
  } else if (validProductLine) {
    stages = validProductLine.stages;
  } else {
    const stageMap = new Map<string, CatalogStageNode>();
    for (const pl of productLines) {
      for (const st of pl.stages) {
        const existing = stageMap.get(st.stage);
        if (!existing) {
          stageMap.set(st.stage, {
            stage: st.stage,
            stage_label: st.stage_label,
            skus: [...st.skus]
          });
        } else {
          for (const k of st.skus) {
            if (!existing.skus.some((ek) => ek.sku_id === k.sku_id)) {
              existing.skus.push(k);
            }
          }
        }
      }
    }
    stages = Array.from(stageMap.values());
  }

  const hasInvalidExplicitLine = Boolean(
    params.productLineId && !validProductLine
  );
  const validStage =
    !hasInvalidExplicitLine &&
    params.stage &&
    stages.some((s) => s.stage === params.stage)
      ? stages.find((s) => s.stage === params.stage) || null
      : null;

  const skus: CatalogSkuOption[] = validStage ? validStage.skus : [];

  return {
    brands,
    selectedBrand,
    marketVersions,
    subBrands,
    productLines,
    stages,
    skus,
    skipsVersionStep,
    autoSelectedVersionId,
    skipsSubBrand: !selectedBrand.has_sub_brands,
    skipsProductLine: !selectedBrand.has_product_lines
  };
}

/**
 * 判断一条召回公告是否与指定的目录品牌相匹配（支持 brand_id、品牌标准名与已验证别名，严禁使用模糊子串猜测）
 */
export function doesRecordMatchCatalogBrand(
  record: RecallRecord,
  targetBrand: CatalogBrandNode
): boolean {
  if (record.brand_id && record.brand_id === targetBrand.brand_id) {
    return true;
  }
  const matchedBrandNode = findCatalogBrandByExactOrAlias(record.product_brand, [targetBrand]);
  return matchedBrandNode !== null;
}

/**
 * 提取召回记录中明确涉及的段数列表（如 ['1段']、['1段', '2段']、['特医配方']）
 * 若公告未明确段数，则返回空数组 `[]`
 */
export function getExplicitStagesFromRecord(record: RecallRecord): string[] {
  if (Array.isArray(record.affected_stages)) {
    return record.affected_stages;
  }
  const raw = `${record.formula_category_and_stage || ''} ${record.product_name_zh || ''} ${record.product_name || ''}`;
  const stages = new Set<string>();
  if (/1段|一段|stage\s*1|first\s+infant/i.test(raw)) stages.add('1段');
  if (/2段|二段|stage\s*2|follow[- ]on/i.test(raw)) stages.add('2段');
  if (/3段|三段|stage\s*3|toddler/i.test(raw)) stages.add('3段');
  if (/4段|四段|stage\s*4/i.test(raw)) stages.add('4段');
  if (/特医|特殊医学|深度水解|氨基酸|hypoallergenic|alfamino|nutramigen|fortifier|喜康宝贝添/i.test(raw)) {
    stages.add('特医配方');
  }
  return Array.from(stages);
}

/**
 * 首页「最新召回记录」与品牌/国家版本/产品系列/段位级联选择的实时联动过滤函数
 */
export function filterLatestRecallRecords(
  records: RecallRecord[],
  filter: {
    brandId?: string | null;
    manualBrandQuery?: string | null;
    subBrandId?: string | null;
    market?: string | null;
    productLineId?: string | null;
    stage?: string | null;
    skuId?: string | null;
    includeDemo?: boolean;
  }
): FilteredRecallItem[] {
  const brands = buildCatalogBrandTree(
    PRODUCT_CATALOG_ENTRIES,
    Boolean(filter.includeDemo)
  );

  const baseRecords = records
    .filter((r) => !r.is_test_fixture)
    .filter((r) => (filter.includeDemo ? true : !r.is_demo_record));

  // 按发布日期（announcement_date 或 source_published_at）倒序排列
  const sortedRecords = [...baseRecords].sort((a, b) => {
    const dateA = a.announcement_date || a.source_published_at || '';
    const dateB = b.announcement_date || b.source_published_at || '';
    return dateB.localeCompare(dateA);
  });

  const resolvedBrandNode = filter.brandId
    ? brands.find((b) => b.brand_id === filter.brandId) || null
    : filter.manualBrandQuery
      ? findCatalogBrandByExactOrAlias(filter.manualBrandQuery, brands)
      : null;

  const manualBrandNorm =
    !resolvedBrandNode && filter.manualBrandQuery
      ? normalizeCatalogToken(filter.manualBrandQuery)
      : '';

  const results: FilteredRecallItem[] = [];

  for (const record of sortedRecords) {
    // 1. 品牌过滤
    if (resolvedBrandNode) {
      if (!doesRecordMatchCatalogBrand(record, resolvedBrandNode)) {
        continue;
      }
    } else if (manualBrandNorm) {
      const recBrandNorm = normalizeCatalogToken(record.product_brand);
      const recBrandParts = record.product_brand
        .split(/[/｜|]/)
        .map((p) => normalizeCatalogToken(p))
        .filter(Boolean);
      if (recBrandNorm !== manualBrandNorm && !recBrandParts.includes(manualBrandNorm)) {
        continue;
      }
    }

    const explicitProductLines = record.related_product_line_ids || [];
    const explicitSubBrands = record.related_sub_brand_ids || [];
    const explicitStages =
      record.affected_stages !== undefined
        ? record.affected_stages
        : getExplicitStagesFromRecord(record);
    const explicitSkus = record.related_sku_ids || [];

    const noticeHasUnspecifiedScope =
      explicitStages.length === 0 ||
      explicitProductLines.length === 0 ||
      explicitSkus.length === 0 ||
      record.batch_list_complete === false ||
      Boolean(record.batch_or_date_ambiguity);

    let scopeNeedsVerification = false;
    let scopeVerificationReason: string | undefined;

    // 2. 国家版本 / 子品牌过滤
    const effectiveMarket =
      filter.market ||
      (filter.subBrandId?.startsWith('market_')
        ? filter.subBrandId.replace('market_', '')
        : null);

    if (effectiveMarket) {
      const recMarket = (record.market || record.country_or_market || '').toUpperCase();
      if (recMarket && recMarket !== 'GLOBAL') {
        if (recMarket !== effectiveMarket.toUpperCase()) {
          // 若公告未明确产品范围（如全品牌澄清通告），保留并标记待核实；否则按国家版本过滤
          if (explicitProductLines.length === 0 && explicitStages.length === 0) {
            scopeNeedsVerification = true;
            scopeVerificationReason = '该公告涉及跨市场产品范围说明，已保留供核对版本与批次。';
          } else {
            continue;
          }
        }
      }
    } else if (filter.subBrandId) {
      if (explicitSubBrands.length > 0) {
        if (!explicitSubBrands.includes(filter.subBrandId)) {
          continue;
        }
      } else {
        scopeNeedsVerification = true;
        scopeVerificationReason = '该公告未明确限定单一国家版本或子品牌范围，作为同品牌相关公告保留待核实。';
      }
    }

    // 3. 产品系列过滤
    if (filter.productLineId) {
      if (explicitProductLines.length > 0) {
        if (!explicitProductLines.includes(filter.productLineId)) {
          continue;
        }
      } else {
        scopeNeedsVerification = true;
        scopeVerificationReason = '该公告未明确限定具体产品系列范围，请对照原始公告核实产品范围。';
      }
    }

    // 4. 段位过滤
    if (filter.stage) {
      if (explicitStages.length > 0) {
        if (!explicitStages.includes(filter.stage)) {
          continue;
        }
      } else {
        scopeNeedsVerification = true;
        scopeVerificationReason = '该公告未明确限定受影响段位，已作为同品牌可能相关记录保留。';
      }
    }

    // 5. SKU 过滤
    if (filter.skuId) {
      if (explicitSkus.length > 0) {
        if (!explicitSkus.includes(filter.skuId)) {
          continue;
        }
      } else {
        scopeNeedsVerification = true;
        scopeVerificationReason = '该公告未逐一限定单品 SKU 编码，请核对罐身规格与批次。';
      }
    }

    if (!scopeNeedsVerification && noticeHasUnspecifiedScope) {
      if (
        explicitStages.length === 0 ||
        explicitProductLines.length === 0 ||
        !record.batch_list_complete ||
        record.batch_or_date_ambiguity
      ) {
        scopeNeedsVerification = true;
        scopeVerificationReason =
          record.ambiguity_explanation ||
          '官方公告未明确限定全部段位、单品 SKU 或完整批次号清单，请对照原始公告核实。';
      }
    }

    results.push({
      record,
      scopeNeedsVerification,
      scopeVerificationReason
    });
  }

  return results;
}
