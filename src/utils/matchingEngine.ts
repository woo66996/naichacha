import {
  RecallRecord,
  DataSourceConfig,
  VerificationQueryInput,
  VerificationResult,
  MatchedRecordDetail,
  SearchGroundingCandidate,
  FieldMatchQuality,
  BatchEvaluationStatus,
  OfficialWhitelistDeclaration
} from '../types/recall';
import { OFFICIAL_WHITELIST_DECLARATIONS } from '../data/officialRecalls';
import { lookupBarcode } from '../data/barcodeLookup';

/**
 * 常见中英文奶粉品牌同义词词典（用于标准化匹配，同时保留原始名称供用户核对）
 * 包含国际主流品牌与中国大陆主流及原型演示品牌
 */
const BRAND_CANONICAL_MAP: Array<{ canonical: string; aliases: string[] }> = [
  {
    canonical: 'abbott_similac',
    aliases: ['abbott', 'similac', 'alimentum', 'elecare', '雅培', '喜康宝', '心美力', '菁挚', '小安素']
  },
  {
    canonical: 'reckitt_enfamil_nutramigen',
    aliases: [
      'reckitt',
      'mead johnson',
      'meadjohnson',
      'enfamil',
      'nutramigen',
      '美赞臣',
      '安敏健',
      '敏佳',
      '安婴宝',
      '蓝臻',
      '铂睿',
      '安婴儿'
    ]
  },
  {
    canonical: 'perrigo_gerber',
    aliases: ['gerber', 'perrigo', 'good start', 'soothepro', '嘉宝']
  },
  {
    canonical: 'danone_aptamil_nutricia',
    aliases: [
      'aptamil',
      'nutricia',
      'danone',
      'cow & gate',
      'cow and gate',
      'neocate',
      '爱他美',
      '达能',
      '达能爱他美',
      '纽迪希亚',
      '牛栏',
      '纽康特',
      '卓傲',
      '领熠'
    ]
  },
  {
    canonical: 'nestle_nan_alfamino',
    aliases: [
      'nestle',
      'nestlé',
      'sma',
      'wysoy',
      'nan',
      'alfamino',
      'althera',
      'illuma',
      'wyeth',
      's-26',
      's26',
      'alula',
      'alula gold',
      'sanulac',
      '雀巢',
      '能恩',
      '超启能恩',
      '恩敏舒',
      '蔼儿舒',
      '惠氏',
      '启赋',
      '爱羽乐',
      '澳洲爱羽乐',
      '澳洲惠氏',
      '雀巢怡养',
      '怡养',
      '雀巢全家营养'
    ]
  },
  {
    canonical: 'nara_organics',
    aliases: ['nara organics', 'nara', '娜拉有机']
  },
  {
    canonical: 'byheart',
    aliases: ['byheart', 'by heart', '必慧']
  },
  {
    canonical: 'kendamil',
    aliases: ['kendamil', '康多蜜儿', '欧瑞儿']
  },
  {
    canonical: 'hipp',
    aliases: ['hipp', '喜宝', '喜宝倍喜', '德国喜宝']
  },
  {
    canonical: 'a2',
    aliases: ['a2', 'a2 milk', 'a2 platinum', 'a2至初', '至初']
  },
  {
    canonical: 'kabrita',
    aliases: ['kabrita', '佳贝艾特', '澳优', '悦白', '悠装', '海普诺凯', '海普诺凯1897', 'ausnutria', 'hyproca', '荷致', '萃护']
  },
  {
    canonical: 'feihe',
    aliases: ['feihe', '飞鹤', '星飞帆', '星飞帆卓睿', '星飞帆卓耀', '星飞帆卓舒', '臻爱倍护', '飞鹤爱本', '爱本', '飞鹤星蕴', '星蕴']
  },
  {
    canonical: 'yili',
    aliases: ['yili', '伊利', '金领冠', '伊利金领冠', '珍护', '塞纳牧', '睿护', '悠滋小羊', '伊利欣活', '欣活', '金领冠妈妈']
  },
  {
    canonical: 'junlebao',
    aliases: ['junlebao', '君乐宝', '优萃', '乐铂', '君乐宝至臻', '旗帜奶粉']
  },
  {
    canonical: 'beingmate',
    aliases: ['beingmate', '贝因美', '贝因美爱加', '爱加', '可睿欣', '菁爱', '冠宝']
  },
  {
    canonical: 'biostime',
    aliases: ['biostime', '合生元', '派星', '阿尔法星', '可贝思']
  },
  {
    canonical: 'mengniu_reeborne',
    aliases: ['mengniu', 'reeborne', '蒙牛', '瑞哺恩', '蒙牛瑞哺恩', '恩至', '亲益', '蒙牛悠瑞', '悠瑞', '骨宜']
  },
  {
    canonical: 'wandashan',
    aliases: ['wandashan', '完达山', '完达山元乳', '安力聪']
  },
  {
    canonical: 'friso',
    aliases: ['friso', '美素佳儿', '皇家美素佳儿', '菲仕兰']
  },
  {
    canonical: 'yashili',
    aliases: ['yashili', '雅士利', '雅士利国际', '菁珀', '亲儿适', '雅士利瑞哺恩', '超级α金装']
  },
  {
    canonical: 'bright_dairy',
    aliases: ['bright dairy', '光明', '光明乳业', '光明奶粉', '致优', '光明致优', '光明牧场', '优幼', '光明优倍']
  },
  {
    canonical: 'taizile',
    aliases: ['taizile', '太子乐', '哈尔滨太子乐', '挚恩', '太子乐挚恩', '北纬47', '乐弘']
  },
  {
    canonical: 'anmum',
    aliases: ['anmum', '安满', '智孕宝', '安满智孕宝', '安满倍御', '安满至护', 'anmum materna']
  },
  {
    canonical: 'synutra',
    aliases: ['synutra', '圣元', '优博', '圣元优博', '优博瑞慕', '盖诺安']
  },
  {
    canonical: 'sanyuan',
    aliases: ['sanyuan', '三元', '北京三元', '爱力优', '三元爱力优']
  },
  {
    canonical: 'yipin',
    aliases: ['yipin', '宜品', '宜品乳业', '蓓康僖', '宜品益臻']
  },
  {
    canonical: 'maxigenes',
    aliases: ['maxigenes', '美可卓', '蓝胖子', '美可卓蓝胖子']
  },
  {
    canonical: 'devondale',
    aliases: ['devondale', '德运', '澳洲德运']
  },
  {
    canonical: 'anchor',
    aliases: ['anchor', '安佳', '新西兰安佳', '恒天然安佳']
  },
  {
    canonical: 'xinghubei_demo',
    aliases: ['星护贝', 'xinghubei', '星护源', 'xinghuyuan']
  },
  {
    canonical: 'nanyue_dairy_demo',
    aliases: ['南粤牧场', 'nanyue dairy', 'nanyue', '粤康贝', 'yuekangbei']
  },
  {
    canonical: 'hujiabei_demo',
    aliases: ['沪佳贝', 'hujiabei', '上海佳贝乳业']
  }
];

/**
 * 计算两个字符串的编辑距离（Levenshtein Distance），用于捕获拼写近似的模糊品牌/产品名
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      const cost = b.charAt(i - 1) === a.charAt(j - 1) ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[b.length][a.length];
}

/**
 * 标准化国家或市场代码
 */
export function normalizeMarket(raw: string): string {
  const s = (raw || '').trim().toUpperCase();
  if (!s) return '';
  if (['US', 'USA', 'UNITED STATES', '美国', '美版'].includes(s)) return 'US';
  if (['UK', 'GB', 'GBR', 'UNITED KINGDOM', '英国', '英版'].includes(s)) return 'UK';
  if (['EU', 'EUROPE', '欧盟', '欧洲', '德版', '荷版', 'DE', 'NL', 'IE'].includes(s)) return 'EU';
  if (['AU', 'AUS', 'NZ', 'AUSTRALIA', '澳大利亚', '澳洲', '澳版', '新西兰'].includes(s)) return 'AU';
  if (['CN', 'CHN', 'CHINA', 'MAINLAND_CHINA', '中国', '中国大陆', '大陆', '国行'].includes(s)) return 'CN';
  if (['HK', 'MO', 'TW', 'HK_MO_TW', 'HONG KONG', 'MACAU', 'TAIWAN', '中国香港', '中国澳门', '中国台湾', '港澳台', '港版'].includes(s)) return 'HK';
  if (['GLOBAL', 'CROSS_BORDER', 'OTHER_OVERSEAS', '跨境', '海淘', '其他'].includes(s)) return 'GLOBAL';
  return s;
}

/**
 * 将全角 ASCII 字符（如中文输入法全角模式下的 ２５１２６１Ｐ２）转换为标准半角 ASCII，并剥离微信/剪贴板零宽字符
 */
export function toHalfWidthAndStripZeroWidth(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u3000/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

/**
 * 标准化通用产品名称/文本（去除商标符号及【演示数据】后缀、全角转半角、统一大小写与空格）
 */
export function normalizeText(text: string): string {
  return toHalfWidthAndStripZeroWidth(text)
    .toLowerCase()
    .replace(/\[演示数据\]|\[演示品牌\]|（演示数据）|【演示数据】/g, '')
    .replace(/[®™©]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * 标准化品牌名称至规范标识（若不在词典则返回去标点小写文本）
 */
export function normalizeBrand(brand: string): string {
  const cleaned = normalizeText(brand);
  if (!cleaned) return '';
  const cleanedTokens = cleaned.split(' ').filter(Boolean);

  for (const group of BRAND_CANONICAL_MAP) {
    for (const alias of group.aliases) {
      const aliasNorm = normalizeText(alias);
      if (!aliasNorm) continue;
      const isChineseAlias = /[\u4e00-\u9fa5]/.test(aliasNorm);
      const aliasTokens = aliasNorm.split(' ').filter(Boolean);
      const matchesMultiWordLatin =
        !isChineseAlias &&
        aliasTokens.length > 1 &&
        aliasTokens.every((t) => cleanedTokens.includes(t));

      if (
        cleaned === aliasNorm ||
        cleanedTokens.includes(aliasNorm) ||
        matchesMultiWordLatin ||
        (isChineseAlias && cleaned.includes(aliasNorm))
      ) {
        return group.canonical;
      }
    }
  }
  return cleaned;
}

/**
 * 严格区分“精确品牌匹配 (EXACT)”与“相似品牌模糊匹配 (FUZZY)”
 * - EXACT: 品牌原文一致，或完全由同一官方品牌的标准别名词组成（不含未知修饰词或拼写错误）
 * - FUZZY: 含有额外子品牌/未知修饰词（如 "Nara Organics Plus"、"Aptamil Kids"），或存在 1~2 个字符拼写近似（如 "Aptamill"、"Nara Organik"）
 * - NONE: 不相关品牌
 */
export function classifyBrandMatch(
  userBrandRaw: string,
  recordBrandRaw: string
): FieldMatchQuality {
  const userClean = normalizeText(userBrandRaw);
  const recordClean = normalizeText(recordBrandRaw);
  if (!userClean || !recordClean) return 'NONE';

  if (userClean === recordClean) return 'EXACT';

  const userCanon = normalizeBrand(userBrandRaw);
  const recordCanon = normalizeBrand(recordBrandRaw);

  const canonicalGroup = BRAND_CANONICAL_MAP.find((g) => g.canonical === recordCanon);

  if (userCanon === recordCanon) {
    if (!canonicalGroup) {
      return userClean === recordClean ? 'EXACT' : 'FUZZY';
    }
    const allowedAliasTokens = new Set<string>();
    for (const alias of canonicalGroup.aliases) {
      for (const token of normalizeText(alias).split(' ')) {
        if (token) allowedAliasTokens.add(token);
      }
    }
    for (const token of recordClean.split(' ')) {
      if (token) allowedAliasTokens.add(token);
    }

    const userTokens = userClean.split(' ').filter(Boolean);
    const allTokensOfficial = userTokens.every(
      (ut) =>
        allowedAliasTokens.has(ut) ||
        canonicalGroup.aliases.some((a) => normalizeText(a) === userClean)
    );

    return allTokensOfficial ? 'EXACT' : 'FUZZY';
  }

  // 检查是否存在子串包含关系或编辑距离近似（相似品牌 -> FUZZY）
  if (userClean.length >= 2 && recordClean.length >= 2) {
    const isChinese = /[\u4e00-\u9fa5]/.test(userClean) || /[\u4e00-\u9fa5]/.test(recordClean);
    const minLen = isChinese ? 2 : 3;
    if (userClean.length >= minLen && recordClean.length >= minLen) {
      if (recordClean.includes(userClean) || userClean.includes(recordClean)) {
        return 'FUZZY';
      }
    }
  }

  const candidateBrandStrings = [
    recordClean,
    ...recordClean.split(' ').filter((w) => w.length >= 4),
    ...(canonicalGroup ? canonicalGroup.aliases.map(normalizeText) : [])
  ];

  const userTokens = [userClean, ...userClean.split(' ').filter((w) => w.length >= 4)];
  for (const ut of userTokens) {
    if (ut.length < 4) continue;
    for (const cand of candidateBrandStrings) {
      if (cand.length < 4) continue;
      const dist = levenshteinDistance(ut, cand);
      const maxAllowedDist = Math.min(2, Math.floor(Math.min(ut.length, cand.length) / 3));
      if (dist <= Math.max(1, maxAllowedDist)) {
        return 'FUZZY';
      }
    }
  }

  return 'NONE';
}

/**
 * 标准化批次号（将全角字符转半角、剥离零宽字符、去除 LOT/BATCH/独立引导字母 L 前缀、空格、横杠、点、斜杠，统一大写）
 */
export function normalizeBatchCode(batch?: string): string {
  if (!batch) return '';
  return toHalfWidthAndStripZeroWidth(batch)
    .trim()
    .toUpperCase()
    .replace(/^(LOT|BATCH|CODE|NO|NUMBER|批次号|生产批号|批次|批号)[:：\s#\-]*/i, '')
    .replace(/^L[\s\-]+(?=\d)/i, '')
    .replace(/[\s\-_#./]/g, '')
    .trim();
}

/**
 * 罐底喷码形近字容错骨架转换（0↔O、1↔I/L、2↔Z）
 * 用于当精确批号未命中时，检测是否因罐底点阵喷码磨损或手输混淆导致形近字误读
 */
export function toLookalikeSkeleton(batchNorm: string): string {
  return toHalfWidthAndStripZeroWidth(batchNorm)
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/Z/g, '2');
}

/**
 * 标准化日期字符串（尝试转换为 YYYY-MM-DD 或 YYYY-MM，支持中文年月日与全角数字）
 */
export function normalizeDateString(dateStr?: string): string {
  if (!dateStr) return '';
  const trimmed = toHalfWidthAndStripZeroWidth(dateStr)
    .trim()
    .replace(/年/g, '-')
    .replace(/月/g, '-')
    .replace(/日/g, '');
  if (!trimmed) return '';

  // YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD
  const isoMatch = trimmed.match(/^(\d{4})[\-/.](\d{1,2})(?:[\-/.](\d{1,2}))?$/);
  if (isoMatch) {
    const year = isoMatch[1];
    const month = isoMatch[2].padStart(2, '0');
    const day = isoMatch[3] ? isoMatch[3].padStart(2, '0') : '';
    return day ? `${year}-${month}-${day}` : `${year}-${month}`;
  }

  // YYYYMMDD (8位纯数字日期)
  const eightDigitMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (eightDigitMatch) {
    const y = parseInt(eightDigitMatch[1], 10);
    const m = parseInt(eightDigitMatch[2], 10);
    const d = parseInt(eightDigitMatch[3], 10);
    if (y >= 2000 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${eightDigitMatch[1]}-${eightDigitMatch[2]}-${eightDigitMatch[3]}`;
    }
  }

  // DD/MM/YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[\-/.](\d{1,2})[\-/.](\d{4})$/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1], 10);
    const m = parseInt(dmyMatch[2], 10);
    const y = dmyMatch[3];
    if (m <= 12 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return trimmed.toUpperCase();
}

/**
 * 标准化包装规格（例如 "12.4 oz (352g)" 或 "800g/罐" -> 提取数字+单位 token）
 */
export function normalizePackageSize(size?: string): string {
  if (!size) return '';
  return size
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/ounces|ounce|盎司/g, 'oz')
    .replace(/grams|gram|克/g, 'g')
    .replace(/千克|公斤/g, 'kg')
    .replace(/毫升/g, 'ml')
    .trim();
}

/**
 * 检查用户输入规格与公告规格是否匹配
 */
export function comparePackageSize(
  userSizeNorm: string,
  recordSizeRaw: string
): 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' {
  if (!userSizeNorm) return 'NOT_PROVIDED';
  const recordNorm = normalizePackageSize(recordSizeRaw);
  if (!recordNorm) return 'NOT_PROVIDED';

  const extractTokens = (str: string): string[] => {
    const matches = str.match(/\d+(?:\.\d+)?(?:oz|g|kg|ml|lb)/g);
    return matches && matches.length > 0 ? matches : [str];
  };

  const userTokens = extractTokens(userSizeNorm);
  const recordTokens = extractTokens(recordNorm);

  for (const ut of userTokens) {
    if (recordTokens.includes(ut) || recordNorm.includes(ut)) {
      return 'EXACT';
    }
  }
  return 'MISMATCH';
}

/**
 * 从文本中提取适用年龄阶段或适用人群（1段 / 2段 / 3段 / 4段 / 孕产妇 / 中老年 / 成人全脂脱脂）
 */
export function extractFormulaStage(text?: string): string | null {
  if (!text) return null;
  const s = text.toLowerCase();
  if (
    s.includes('孕产妇') ||
    s.includes('孕妇') ||
    s.includes('妈妈粉') ||
    s.includes('妈妈配方') ||
    s.includes('智孕宝') ||
    s.includes('星蕴') ||
    s.includes('启赋蕴萃') ||
    /\bmaterna\b/.test(s)
  ) {
    return 'STAGE_MATERNAL';
  }
  if (
    s.includes('中老年') ||
    s.includes('老年') ||
    s.includes('欣活') ||
    s.includes('悠瑞') ||
    s.includes('怡养') ||
    s.includes('爱本') ||
    s.includes('骨宜') ||
    s.includes('骨能')
  ) {
    return 'STAGE_SENIOR';
  }
  const hasInfantMarker =
    s.includes('婴儿') ||
    s.includes('幼儿') ||
    /[1-4]段/.test(s) ||
    /\binfant\b/.test(s);
  if (
    s.includes('成人') ||
    (!hasInfantMarker && (s.includes('全脂') || s.includes('脱脂'))) ||
    s.includes('全家营养') ||
    s.includes('蓝胖子') ||
    s.includes('maxigenes') ||
    s.includes('devondale') ||
    s.includes('德运') ||
    s.includes('安佳') ||
    /\banchor\b/.test(s)
  ) {
    return 'STAGE_ADULT';
  }
  if (
    s.includes('1段') ||
    s.includes('一段') ||
    s.includes('0-6') ||
    s.includes('0—6') ||
    s.includes('0~6') ||
    /\bstage\s*1\b/.test(s) ||
    /\bfirst\s+infant\b/.test(s)
  ) {
    return 'STAGE_1';
  }
  if (
    s.includes('2段') ||
    s.includes('二段') ||
    s.includes('较大婴儿') ||
    s.includes('6-12') ||
    s.includes('6—12') ||
    s.includes('6~12') ||
    /\bstage\s*2\b/.test(s) ||
    /\bfollow[\s\-]*on\b/.test(s)
  ) {
    return 'STAGE_2';
  }
  if (
    s.includes('3段') ||
    s.includes('三段') ||
    s.includes('幼儿配方') ||
    s.includes('12-36') ||
    s.includes('12—36') ||
    s.includes('12~36') ||
    /\bstage\s*3\b/.test(s) ||
    /\btoddler\b/.test(s)
  ) {
    return 'STAGE_3';
  }
  if (s.includes('4段') || s.includes('四段') || /\bstage\s*4\b/.test(s)) {
    return 'STAGE_4';
  }
  return null;
}

/**
 * 判断查询输入是否属于“成人/中老年/孕产妇营养乳粉”范畴（用于跨品类严格隔离）
 */
export function isAdultOrMaternalQuery(input: VerificationQueryInput): boolean {
  if (input.productType === 'ADULT_MILK_POWDER') return true;
  const stageCode =
    extractFormulaStage(input.ageStage) || extractFormulaStage(input.productName);
  return (
    stageCode === 'STAGE_MATERNAL' ||
    stageCode === 'STAGE_SENIOR' ||
    stageCode === 'STAGE_ADULT'
  );
}

/**
 * 检查适用年龄阶段是否一致
 */
export function checkAgeStageMatch(
  userStageRaw: string | undefined,
  userProductRaw: string,
  record: RecallRecord
): 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' | 'NOT_SPECIFIED_IN_NOTICE' {
  const userStage = extractFormulaStage(userStageRaw) || extractFormulaStage(userProductRaw);
  if (!userStage) return 'NOT_PROVIDED';

  const recordStage =
    extractFormulaStage(record.formula_category_and_stage) ||
    extractFormulaStage(record.product_name_zh) ||
    extractFormulaStage(record.product_name);

  if (!recordStage) return 'NOT_SPECIFIED_IN_NOTICE';
  return userStage === recordStage ? 'EXACT' : 'MISMATCH';
}

/**
 * 检查生产日期是否匹配
 */
export function checkProductionDateMatch(
  userProdDateNorm: string,
  record: RecallRecord
): 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' | 'NOT_SPECIFIED_IN_NOTICE' {
  if (!userProdDateNorm) return 'NOT_PROVIDED';
  if (!record.production_dates || record.production_dates.length === 0) {
    return 'NOT_SPECIFIED_IN_NOTICE';
  }
  const recordProdDates = record.production_dates.map(normalizeDateString);
  if (
    recordProdDates.some(
      (rd) =>
        rd === userProdDateNorm ||
        rd.startsWith(userProdDateNorm) ||
        userProdDateNorm.startsWith(rd)
    )
  ) {
    return 'EXACT';
  }
  return 'MISMATCH';
}

const GENERIC_PRODUCT_STOPWORDS = new Set([
  'infant',
  'formula',
  'powder',
  'powdered',
  'milk',
  'baby',
  'nutrition',
  'with',
  'iron',
  'and',
  'for',
  'the',
  'can',
  'stage',
  'first',
  '婴儿',
  '较大婴儿',
  '幼儿',
  '配方',
  '奶粉',
  '乳粉',
  '婴儿配方乳粉',
  '较大婴儿配方乳粉',
  '婴儿配方奶粉',
  '段',
  '1段',
  '2段',
  '3段',
  '4段',
  '0',
  '6',
  '12',
  '36',
  '6月龄',
  '12月龄',
  '36月龄',
  '月龄',
  '装',
  '罐装'
]);

/**
 * 严格区分“精确产品名称匹配 (EXACT)”与“相似产品名称模糊匹配 (FUZZY)”
 * - EXACT: 产品名与官方名称（含中文名、原文名、标准别名）一致，且不含冲突的子系列/段数词（如 Toddler, Profutura, Gentlease, 2段 vs 1段）
 * - FUZZY: 共享部分核心产品词但含不同子系列/段数词，或核心词存在拼写近似（编辑距离 <= 2），或仅填写通用词（如 "Infant Formula"）
 * - NONE: 无匹配特征
 */
export function classifyProductMatch(
  userProductRaw: string,
  record: RecallRecord
): FieldMatchQuality {
  const userNorm = normalizeText(userProductRaw);
  if (!userNorm) return 'NONE';

  const candidates = [
    record.product_name,
    record.product_name_zh || '',
    record.product_name_original || '',
    ...(record.product_aliases || [])
  ]
    .map(normalizeText)
    .filter(Boolean);

  const userStage = extractFormulaStage(userProductRaw);
  const recordStage =
    extractFormulaStage(record.formula_category_and_stage) ||
    extractFormulaStage(record.product_name_zh) ||
    extractFormulaStage(record.product_name);

  const explicitStageConflict =
    Boolean(userStage && recordStage && userStage !== recordStage);

  // 1. 完全相等匹配（且无段数冲突）
  if (!explicitStageConflict) {
    for (const cand of candidates) {
      if (userNorm === cand) {
        return 'EXACT';
      }
    }
  }

  const recordBrandTokens = new Set(normalizeText(record.product_brand).split(' ').filter(Boolean));
  const userTokensAll = userNorm.split(' ').filter(Boolean);
  const userSpecificTokens = userTokensAll.filter(
    (w) => !GENERIC_PRODUCT_STOPWORDS.has(w) && !/^\d+$/.test(w)
  );

  let hasFuzzyCandidate = false;

  for (const cand of candidates) {
    const candTokensAll = cand.split(' ').filter(Boolean);
    const candTokenSet = new Set([...candTokensAll, ...recordBrandTokens]);
    const candSpecificTokens = candTokensAll.filter(
      (w) => !GENERIC_PRODUCT_STOPWORDS.has(w) && !/^\d+$/.test(w)
    );

    // 检查段数是否冲突（例如用户输入含 "2" / "toddler" / "2段" / "较大婴儿"，而候选公告仅含 "1" / "first" / "1段"）
    const userHasStage2OrHigher =
      explicitStageConflict ||
      userTokensAll.some((w) =>
        ['2', '3', '4', 'toddler', 'follow', 'followon', '2段', '3段', '4段', '较大婴儿', '幼儿'].includes(w)
      );
    const candHasStage2OrHigher = candTokensAll.some((w) =>
      ['2', '3', '4', 'toddler', 'follow', 'followon', '2段', '3段', '4段', '较大婴儿', '幼儿'].includes(w)
    );
    const stageConflict =
      explicitStageConflict ||
      (userHasStage2OrHigher !== candHasStage2OrHigher &&
        (userHasStage2OrHigher ||
          userTokensAll.includes('1') ||
          userTokensAll.includes('1段') ||
          userTokensAll.includes('first')));

    const everyUserSpecificInCand =
      userSpecificTokens.length > 0 &&
      userSpecificTokens.every((ut) => candTokenSet.has(ut));

    const matchedSpecificTokens = userSpecificTokens.filter((ut) =>
      candSpecificTokens.some((ct) => ct === ut)
    );
    const nonBrandMatchedTokens = matchedSpecificTokens.filter(
      (ut) => !recordBrandTokens.has(ut)
    );

    if (
      !stageConflict &&
      everyUserSpecificInCand &&
      matchedSpecificTokens.length >= 1
    ) {
      const candNonBrandSpecific = candSpecificTokens.filter(
        (ct) => !recordBrandTokens.has(ct)
      );
      if (candNonBrandSpecific.length === 0) {
        if (matchedSpecificTokens.length >= candSpecificTokens.length) {
          return 'EXACT';
        }
      } else {
        const requiredNonBrandCount = Math.max(1, Math.min(2, candNonBrandSpecific.length));
        if (nonBrandMatchedTokens.length >= requiredNonBrandCount) {
          return 'EXACT';
        }
      }
      hasFuzzyCandidate = true;
    }

    if (nonBrandMatchedTokens.length >= 1 || matchedSpecificTokens.length >= 1) {
      hasFuzzyCandidate = true;
    } else {
      for (const ut of userSpecificTokens) {
        if (ut.length < 2 || recordBrandTokens.has(ut)) continue;
        for (const ct of candSpecificTokens) {
          if (ct.length < 2 || recordBrandTokens.has(ct)) continue;
          if (ut.includes(ct) || ct.includes(ut)) {
            hasFuzzyCandidate = true;
            break;
          }
          if (ut.length >= 4 && ct.length >= 4) {
            const dist = levenshteinDistance(ut, ct);
            if (dist <= 2 && Math.min(ut.length, ct.length) >= 5) {
              hasFuzzyCandidate = true;
              break;
            }
          }
        }
      }
    }
  }

  if (hasFuzzyCandidate) {
    return 'FUZZY';
  }

  return 'NONE';
}

/**
 * 兼容旧接口：判断产品名称是否相符（精确或模糊）
 */
export function isProductMatched(userProductRaw: string, record: RecallRecord): boolean {
  return classifyProductMatch(userProductRaw, record) !== 'NONE';
}

export interface StructuredBatchEvaluationResult {
  status: BatchEvaluationStatus;
  matchedRuleDescription?: string;
  lookalikeOfficialBatch?: string;
}

/**
 * 四步瀑布流批次与日期规则引擎：
 * Step 1: 精确批次/日期码命中 (EXACT)
 * Step 2: 结构化批次规则校验 (ALL_LOTS / BATCH_RANGE / REGEX_MULTI / DATE_WINDOW)
 * Step 3: 罐底喷码形近字容错骨架比对 (0↔O, 1↔I/L, 2↔Z -> LOOKALIKE_WARNING)
 * Step 4: 时间窗召回缺失保质期提示 (DATE_WINDOW_NEEDS_EXPIRY) 或未枚举完整批次 (INCOMPLETE_OFFICIAL_LIST)
 */
export function evaluateStructuredBatchRules(
  userBatchNorm: string,
  userBestBeforeDateNorm: string,
  rawBatchInput: string | undefined,
  record: RecallRecord
): StructuredBatchEvaluationResult {
  const normalizedRecordBatches = (record.affected_batch_numbers || []).map(normalizeBatchCode);
  const normalizedDateCodes = (record.affected_date_codes || []).map(normalizeBatchCode);

  const isDirectHit =
    Boolean(userBatchNorm) &&
    (normalizedRecordBatches.includes(userBatchNorm) ||
      normalizedDateCodes.includes(userBatchNorm));

  if (record.batch_or_date_ambiguity) {
    if (isDirectHit || (Boolean(userBatchNorm) && !record.batch_list_complete)) {
      return { status: 'AMBIGUOUS_FORMAT' };
    }
  }

  if (isDirectHit) {
    return {
      status: 'EXACT',
      matchedRuleDescription: `精确命中官方召回批次列表：${userBatchNorm}`
    };
  }

  let pendingDateWindowRuleDesc: string | undefined;
  let dateWindowExplicitlyExcluded = false;

  if (Array.isArray(record.batch_rules) && record.batch_rules.length > 0) {
    for (const rule of record.batch_rules) {
      if (rule.match_mode === 'ALL_LOTS') {
        if (userBatchNorm || userBestBeforeDateNorm) {
          return {
            status: 'ALL_LOTS_HIT',
            matchedRuleDescription: rule.description
          };
        }
      } else if (rule.match_mode === 'BATCH_RANGE' && userBatchNorm && rule.batch_start && rule.batch_end) {
        const startNorm = normalizeBatchCode(rule.batch_start);
        const endNorm = normalizeBatchCode(rule.batch_end);
        if (
          userBatchNorm.length === startNorm.length &&
          userBatchNorm >= startNorm &&
          userBatchNorm <= endNorm
        ) {
          if (userBestBeforeDateNorm && /^\d{4}-\d{2}-\d{2}$/.test(userBestBeforeDateNorm)) {
            if (
              (rule.exp_date_start && userBestBeforeDateNorm < rule.exp_date_start) ||
              (rule.exp_date_end && userBestBeforeDateNorm > rule.exp_date_end)
            ) {
              continue;
            }
          }
          return {
            status: 'BATCH_RANGE_HIT',
            matchedRuleDescription: `${rule.description || '号段区间匹配'}（您输入的批次 ${userBatchNorm} 落入连续号段 [${startNorm} – ${endNorm}]）`
          };
        }
      } else if (rule.match_mode === 'REGEX_MULTI' && userBatchNorm && rule.batch_regex) {
        try {
          const regex = new RegExp(rule.batch_regex, 'i');
          if (regex.test(userBatchNorm)) {
            if (userBestBeforeDateNorm && /^\d{4}-\d{2}-\d{2}$/.test(userBestBeforeDateNorm)) {
              if (
                (rule.exp_date_start && userBestBeforeDateNorm < rule.exp_date_start) ||
                (rule.exp_date_end && userBestBeforeDateNorm > rule.exp_date_end)
              ) {
                continue;
              }
            }
            return {
              status: 'REGEX_RULE_HIT',
              matchedRuleDescription: `${rule.description || '多条件特征码匹配'}（您输入的批次 ${userBatchNorm} 符合多条件特征码规则）`
            };
          }
        } catch {
          // Ignore malformed regex
        }
      } else if (rule.match_mode === 'DATE_WINDOW') {
        const candidateDateFromBatch = normalizeDateString(rawBatchInput);
        const effectiveExpDate =
          userBestBeforeDateNorm && /^\d{4}-\d{2}-\d{2}$/.test(userBestBeforeDateNorm)
            ? userBestBeforeDateNorm
            : /^\d{4}-\d{2}-\d{2}$/.test(candidateDateFromBatch)
              ? candidateDateFromBatch
              : '';
        if (effectiveExpDate) {
          const inWindow =
            (!rule.exp_date_start || effectiveExpDate >= rule.exp_date_start) &&
            (!rule.exp_date_end || effectiveExpDate <= rule.exp_date_end);
          if (inWindow) {
            return {
              status: 'DATE_WINDOW_HIT',
              matchedRuleDescription: `${rule.description || '最佳食用期时间窗匹配'}（保质期/最佳食用期 ${effectiveExpDate} 落入召回时间窗 [${rule.exp_date_start || '-'} 至 ${rule.exp_date_end || '-'}]）`
            };
          } else {
            dateWindowExplicitlyExcluded = true;
          }
        } else {
          pendingDateWindowRuleDesc = rule.description;
        }
      }
    }
  }

  // Step 3: 罐底喷码形近字容错骨架比对 (0↔O, 1↔I/L, 2↔Z)
  if (userBatchNorm && userBatchNorm.length >= 5) {
    const userSkeleton = toLookalikeSkeleton(userBatchNorm);
    for (const rawOfficial of record.affected_batch_numbers || []) {
      const officialNorm = normalizeBatchCode(rawOfficial);
      if (
        officialNorm !== userBatchNorm &&
        officialNorm.length === userBatchNorm.length &&
        toLookalikeSkeleton(officialNorm) === userSkeleton
      ) {
        return {
          status: 'LOOKALIKE_WARNING',
          lookalikeOfficialBatch: rawOfficial,
          matchedRuleDescription: `形近字高度疑似命中：您输入的批次 "${userBatchNorm}" 与官方召回批次 "${rawOfficial}" 仅存在易混淆喷码字符差异（0↔O、1↔I/L、2↔Z）`
        };
      }
    }
  }

  // Step 4: 时间窗模式但用户未提供保质期/最佳食用期
  if (pendingDateWindowRuleDesc && !dateWindowExplicitlyExcluded) {
    if (!userBatchNorm && !userBestBeforeDateNorm) {
      return { status: 'NOT_PROVIDED', matchedRuleDescription: pendingDateWindowRuleDesc };
    }
    return {
      status: 'DATE_WINDOW_NEEDS_EXPIRY',
      matchedRuleDescription: pendingDateWindowRuleDesc
    };
  }

  if (!userBatchNorm) {
    return { status: 'NOT_PROVIDED' };
  }

  if (!record.batch_list_complete && !dateWindowExplicitlyExcluded) {
    return { status: 'INCOMPLETE_OFFICIAL_LIST' };
  }

  return { status: 'MISMATCH' };
}

/**
 * 兼容旧版单批次匹配接口
 */
export function checkBatchMatch(
  userBatchNorm: string,
  record: RecallRecord
): BatchEvaluationStatus {
  return evaluateStructuredBatchRules(userBatchNorm, '', userBatchNorm, record).status;
}

/**
 * 检索官方白名单定心丸声明（当用户查询中国大陆国行未受波及系列时返回）
 */
export function findOfficialWhitelistReassurance(
  input: VerificationQueryInput
): OfficialWhitelistDeclaration | undefined {
  const marketNorm = normalizeMarket(input.countryOrMarket);
  if (marketNorm !== 'CN') return undefined;

  const productLower = (input.productName || '').toLowerCase();

  for (const decl of OFFICIAL_WHITELIST_DECLARATIONS) {
    const brandMatches =
      (input.brandId && input.brandId === decl.brand_id) ||
      classifyBrandMatch(input.brand, decl.title) === 'EXACT';
    if (!brandMatches) continue;

    if (
      decl.unaffected_series_keywords.some((kw) =>
        productLower.includes(kw.toLowerCase())
      ) ||
      (input.productLineId && input.productLineId.includes('_cn_')) ||
      (input.subBrandId && input.subBrandId.includes('_cn'))
    ) {
      return decl;
    }
  }
  return undefined;
}

/**
 * 检查保质期是否匹配
 */
export function checkDateMatch(
  userDateNorm: string,
  record: RecallRecord
): 'EXACT' | 'NOT_PROVIDED' | 'MISMATCH' | 'NOT_SPECIFIED_IN_NOTICE' {
  if (!userDateNorm) return 'NOT_PROVIDED';
  if (!record.affected_best_before_dates || record.affected_best_before_dates.length === 0) {
    return 'NOT_SPECIFIED_IN_NOTICE';
  }
  const recordDates = record.affected_best_before_dates.map(normalizeDateString);
  if (
    recordDates.some(
      (rd) => rd === userDateNorm || rd.startsWith(userDateNorm) || userDateNorm.startsWith(rd)
    )
  ) {
    return 'EXACT';
  }
  return 'MISMATCH';
}

export interface EvaluateOptions {
  simulateSourceUnavailable?: boolean;
  simulateQueryFailure?: boolean;
  queryError?: string;
  simulateStaleData?: boolean;
  maxDataAgeMs?: number;
  searchGroundingCandidates?: SearchGroundingCandidate[];
  aiTranslatedExplanation?: string;
  nowIso?: string;
}

const DEFAULT_MAX_SOURCE_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 天数据源新鲜度阈值
const DEFAULT_MAX_RECORD_CHECK_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 天记录核验阈值

const MATCH_PRIORITY_ORDER: Record<MatchedRecordDetail['matchPriority'], number> = {
  PRIORITY_1_EXACT_BATCH: 1,
  PRIORITY_2_PRODUCT_SIZE_DATE: 2,
  PRIORITY_3_PRODUCT_MARKET: 3,
  PRIORITY_4_BRAND_OR_SIMILAR_CANDIDATE: 4,
  NONE: 5
};

/**
 * 核心确定性匹配引擎
 * 严格遵循确定性匹配规则，不使用大模型主观判断是否安全：
 * - FOUND_MATCH：显示“发现匹配的召回公告”（官方公告明确列出的批次或号段规则与用户输入完全匹配，且无跨市场/歧义冲突）
 * - POSSIBLE_MATCH：显示“存在相关公告，需要进一步核对”（产品或品牌相符，但批次、日期或销售市场不完整，或进口品牌海外召回，或存在形近字/跨渠道串味/规格歧义）
 * - NO_MATCH_FOUND：显示“未发现匹配记录”，并列出查询范围和时间（若命中官方白名单声明，附带定心丸提示）
 * - CHECK_INCOMPLETE：显示“本次无法完成核验”（来源无法访问、数据过期、OCR 含“未能识别”未确认或关键信息不足）
 */
export function evaluateRecallCheck(
  input: VerificationQueryInput,
  records: RecallRecord[],
  dataSources: DataSourceConfig[],
  options: EvaluateOptions = {}
): VerificationResult {
  const checkedAt = options.nowIso || new Date().toISOString();
  const checkedAtMs = Date.parse(checkedAt) || Date.now();

  const normalizedInput = {
    brand: normalizeBrand(input.brand),
    productName: normalizeText(input.productName),
    countryOrMarket: normalizeMarket(input.countryOrMarket),
    batchNumber: normalizeBatchCode(input.batchNumber),
    bestBeforeDate: normalizeDateString(input.bestBeforeDate),
    productionDate: normalizeDateString(input.productionDate),
    packageSize: normalizePackageSize(input.packageSize),
    ageStage: input.ageStage?.trim() || ''
  };

  const hasUnrecognizedOcrToken = [
    input.brand,
    input.productName,
    input.batchNumber,
    input.productionDate,
    input.bestBeforeDate
  ].some((val) => val && (val.includes('未能识别') || val.includes('?')));

  // 1. 检查 OCR 门控：若来自 OCR 且存在低置信度未确认、“未能识别”字段未修正或用户未确认，严禁直接当成准确输入
  if (
    input.fromOcr &&
    (input.ocrLowConfidenceUnconfirmed ||
      input.ocrConfirmedByUser === false ||
      hasUnrecognizedOcrToken)
  ) {
    return {
      status: 'CHECK_INCOMPLETE',
      statusTitle: '本次无法完成核验：包装照片识别结果尚待人工确认',
      statusSummary:
        '包装照片中的批次号、生产日期/保质期或产品名称存在“未能识别”或低置信度字符。为避免因喷码反光、遮挡或模糊导致误判，请先在确认界面对照罐身原文手动修改并确认后再执行查询。',
      checkedAt,
      normalizedInput,
      rawInput: input,
      matchedRecords: [],
      sameBrandDifferentBatchRecords: [],
      whyExplanation: [
        '系统检测到输入来源于包装照片 OCR 识别，且存在“未能识别”字段或低置信度字符尚未经过您的手动核对确认。',
        '根据安全核验规范，对于模糊、反光、遮挡或无法确认的字符必须显示“未能识别”，系统绝不自行补齐或将未确认的 OCR 结果直接当成准确输入。'
      ],
      consumerActionAdvice: [
        '请对照奶粉罐底部或顶部的钢印/喷码，手动修改标记为“未能识别”的品牌、完整产品名称、适用年龄阶段、生产日期、保质期或批次号（Lot/Batch）。',
        '确认无误后点击“我已核对并修正，开始官方公告核验”。'
      ],
      limitationsAndDisclaimers: [
        '当前未完成召回数据库比对，不能得出任何关于该产品是否被召回的结论。'
      ],
      coveredSources: dataSources
    };
  }

  // 2. 检查必填字段完整性
  if (!input.brand?.trim() || !input.productName?.trim() || !input.countryOrMarket?.trim()) {
    return {
      status: 'CHECK_INCOMPLETE',
      statusTitle: '本次无法完成核验：缺少必填产品信息',
      statusSummary: '请填写完整的奶粉品牌、产品完整名称以及购买/销售国家或地区后再进行核验。',
      checkedAt,
      normalizedInput,
      rawInput: input,
      matchedRecords: [],
      sameBrandDifferentBatchRecords: [],
      whyExplanation: [
        '奶粉品牌、产品完整名称和购买/销售国家/地区是检索官方监管公告的必要条件。'
      ],
      consumerActionAdvice: [
        '请补充填写缺失的必填字段；强烈建议同时填写罐底批次号（Batch / Lot Code）及生产日期/保质期以获得精确比对结果。'
      ],
      limitationsAndDisclaimers: [
        '在必填字段缺失的情况下，系统无法进行有效检索。'
      ],
      coveredSources: dataSources
    };
  }

  // 3. 检查查询失败或目标市场官方数据源不可用
  const marketSources = dataSources.filter(
    (ds) => normalizeMarket(ds.country_or_market) === normalizedInput.countryOrMarket
  );
  const hasUnavailableSource =
    options.simulateSourceUnavailable === true ||
    options.simulateQueryFailure === true ||
    Boolean(options.queryError) ||
    (marketSources.length > 0 && marketSources.every((ds) => ds.health_status === 'UNAVAILABLE'));

  if (hasUnavailableSource) {
    const errorDetail = options.queryError ? `（错误详情：${options.queryError}）` : '';
    return {
      status: 'CHECK_INCOMPLETE',
      statusTitle: '本次无法完成核验：官方数据源当前不可用或查询失败',
      statusSummary: `无法访问 ${normalizedInput.countryOrMarket} 市场的官方监管召回数据源，或查询请求失败${errorDetail}。数据可能已过期，不能代表已完成最新核验。`,
      checkedAt,
      isDataPossiblyStale: true,
      dataFreshnessWarning: `官方数据源（${normalizedInput.countryOrMarket}）连接失效或最近同步失败，当前数据可能已过期，不能展示为已完成最新核验。`,
      normalizedInput,
      rawInput: input,
      matchedRecords: [],
      sameBrandDifferentBatchRecords: [],
      whyExplanation: [
        `目标销售地区（${normalizedInput.countryOrMarket}）对应的官方监管数据源响应失败、连接超时或处于不可用（UNAVAILABLE）状态${errorDetail}。`,
        '核心原则：宁可明确表示“本次无法完成核验”，也绝不在数据源故障或查询失败时给出虚假的安全保证。'
      ],
      consumerActionAdvice: [
        '请稍后重试查询，或直接点击下方官方监管机构入口链接（如国家市场监督管理总局 SAMR、美国 FDA、英国 FSA 官网）人工查询最新公告。',
        '若婴幼儿饮用后出现任何身体不适，请立即停止喂食并就医。'
      ],
      limitationsAndDisclaimers: [
        '本次查询因官方数据源连接异常或查询失败而中断，结果不构成任何未召回确认。'
      ],
      coveredSources: dataSources
    };
  }

  // 3b. 检查官方数据源或本地缓存是否已过期（超过配置的新鲜度阈值或最近同步失败 -> CHECK_INCOMPLETE）
  const activeMarketSources = marketSources.filter((ds) => ds.is_phase_one_active !== false);
  const sourcesForFreshnessCheck =
    activeMarketSources.length > 0 ? activeMarketSources : marketSources;
  const hasStaleDataSource =
    options.simulateStaleData === true ||
    (sourcesForFreshnessCheck.length > 0 &&
      sourcesForFreshnessCheck.some((ds) => {
        if (ds.health_status === 'STALE') return true;
        if (ds.is_stale === true && (ds.last_success_at !== null || ds.last_failure_at !== null)) {
          return true;
        }
        if (
          ds.health_status === 'DEGRADED' &&
          ds.last_failure_at &&
          (!ds.last_success_at || Date.parse(ds.last_failure_at) >= Date.parse(ds.last_success_at))
        ) {
          return true;
        }
        if (ds.last_success_at) {
          const lastSyncMs = Date.parse(ds.last_success_at);
          const sourceThresholdMs =
            options.maxDataAgeMs ?? ds.freshness_threshold_ms ?? DEFAULT_MAX_SOURCE_AGE_MS;
          if (!Number.isNaN(lastSyncMs) && checkedAtMs - lastSyncMs > sourceThresholdMs) {
            return true;
          }
        }
        return false;
      }));

  const marketRecords = records.filter(
    (r) => normalizeMarket(r.country_or_market) === normalizedInput.countryOrMarket
  );
  const allMarketRecordsStale =
    marketRecords.length > 0 &&
    marketRecords.every((r) => {
      const recCheckMs = Date.parse(r.last_checked_at);
      return !Number.isNaN(recCheckMs) && checkedAtMs - recCheckMs > DEFAULT_MAX_RECORD_CHECK_AGE_MS;
    });

  if (hasStaleDataSource || allMarketRecordsStale) {
    return {
      status: 'CHECK_INCOMPLETE',
      statusTitle: '本次无法完成核验：官方数据源数据可能已过期',
      statusSummary: `${normalizedInput.countryOrMarket} 市场的官方召回数据已超过配置的新鲜度阈值或最近一次同步失败，当前数据可能已过期，不能继续展示为已完成最新核验。`,
      checkedAt,
      isDataPossiblyStale: true,
      dataFreshnessWarning: `目标市场（${normalizedInput.countryOrMarket}）官方数据源距离上次成功同步/核验已超过配置的新鲜度阈值（或最近一次同步失败），当前数据可能过期，不能代表已完成最新核验。`,
      normalizedInput,
      rawInput: input,
      matchedRecords: [],
      sameBrandDifferentBatchRecords: [],
      whyExplanation: [
        `目标市场（${normalizedInput.countryOrMarket}）的数据源最后成功同步时间或记录核验时间已超过新鲜度阈值，或最近一次同步尝试失败。`,
        '根据安全核验规范，数据过期或失效时必须明确提示“数据可能已过期”，返回“本次无法完成核验（CHECK_INCOMPLETE）”，绝不继续展示为已完成最新核验。'
      ],
      consumerActionAdvice: [
        '请点击页面中的“立即校验官方数据源”按钮刷新官方数据或核验状态后再试。',
        '若网络受限无法同步，请直接访问国家市场监督管理总局（SAMR）、美国 FDA 或英国 FSA 官方网站核对最新公告。'
      ],
      limitationsAndDisclaimers: [
        '当前本地缓存数据可能已过期，不能排除近期新发布的官方召回公告。'
      ],
      coveredSources: dataSources
    };
  }

  // 4. 遍历召回记录进行确定性四步瀑布流规则匹配
  const matchedRecords: MatchedRecordDetail[] = [];
  const sameBrandDifferentBatchRecords: MatchedRecordDetail[] = [];

  let crossChannelBatchWarning: string | undefined;
  let lookalikeBatchWarning: string | undefined;
  let dateWindowPromptWarning: string | undefined;

  const queryIsAdultOrMaternal = isAdultOrMaternalQuery(input);

  for (const record of records) {
    const recordIsAdultOrMaternal =
      record.product_type === 'ADULT_MILK_POWDER' ||
      ['STAGE_MATERNAL', 'STAGE_SENIOR', 'STAGE_ADULT'].includes(
        extractFormulaStage(record.formula_category_and_stage) ||
          extractFormulaStage(record.product_name_zh) ||
          extractFormulaStage(record.product_name) ||
          ''
      );
    const isCrossCategoryMismatch = queryIsAdultOrMaternal !== recordIsAdultOrMaternal;

    let brandMatchType = classifyBrandMatch(input.brand, record.product_brand);
    if (input.brandId && record.brand_id) {
      brandMatchType = input.brandId === record.brand_id ? 'EXACT' : 'NONE';
    }

    let productMatchType = classifyProductMatch(input.productName, record);
    if (input.skuId && Array.isArray(record.related_sku_ids) && record.related_sku_ids.length > 0) {
      if (record.related_sku_ids.includes(input.skuId)) {
        productMatchType = 'EXACT';
      } else if (
        input.productLineId &&
        Array.isArray(record.related_product_line_ids) &&
        record.related_product_line_ids.length > 0 &&
        !record.related_product_line_ids.includes(input.productLineId)
      ) {
        productMatchType = 'NONE';
      }
    } else if (
      input.productLineId &&
      Array.isArray(record.related_product_line_ids) &&
      record.related_product_line_ids.length > 0
    ) {
      if (record.related_product_line_ids.includes(input.productLineId)) {
        productMatchType = 'EXACT';
      } else {
        productMatchType = 'NONE';
      }
    } else if (
      input.subBrandId &&
      Array.isArray(record.related_sub_brand_ids) &&
      record.related_sub_brand_ids.length > 0 &&
      !record.related_sub_brand_ids.includes(input.subBrandId)
    ) {
      productMatchType = 'NONE';
    }

    // 跨品类严格隔离：若查询为成人/中老年/孕产妇奶粉，而召回记录为婴幼儿配方奶粉（或反之），产品匹配度强制不得为 EXACT
    if (isCrossCategoryMismatch && productMatchType === 'EXACT') {
      productMatchType = 'NONE';
    }

    const brandMatched = brandMatchType !== 'NONE';
    const productMatched = productMatchType !== 'NONE';
    const isExactBrandAndProduct =
      !isCrossCategoryMismatch && brandMatchType === 'EXACT' && productMatchType === 'EXACT';

    const marketMatched =
      normalizeMarket(record.country_or_market) === normalizedInput.countryOrMarket;

    const batchEval = evaluateStructuredBatchRules(
      normalizedInput.batchNumber,
      normalizedInput.bestBeforeDate,
      input.batchNumber,
      record
    );
    const batchMatched = batchEval.status;
    const isPositiveBatchOrRuleHit =
      batchMatched === 'EXACT' ||
      batchMatched === 'BATCH_RANGE_HIT' ||
      batchMatched === 'REGEX_RULE_HIT' ||
      batchMatched === 'DATE_WINDOW_HIT' ||
      batchMatched === 'ALL_LOTS_HIT';

    // 跨品类防误报拦截：当用户查询成人/孕产妇奶粉时，若未输入某条婴幼儿召回记录的特指受影响批次号，直接跳过婴幼儿召回记录，避免把雀巢/雅培/飞鹤等品牌的婴儿粉召回误报到成人粉查询中
    if (
      isCrossCategoryMismatch &&
      !isPositiveBatchOrRuleHit &&
      batchMatched !== 'LOOKALIKE_WARNING'
    ) {
      continue;
    }

    const dateMatched = checkDateMatch(normalizedInput.bestBeforeDate, record);
    const productionDateMatched = checkProductionDateMatch(
      normalizedInput.productionDate,
      record
    );
    const sizeMatched = comparePackageSize(normalizedInput.packageSize, record.package_size);
    const stageMatched = isCrossCategoryMismatch
      ? 'MISMATCH'
      : checkAgeStageMatch(input.ageStage, input.productName, record);

    if (!brandMatched && !productMatched) {
      continue;
    }

    const reasons: string[] = [];

    if (isCrossCategoryMismatch) {
      reasons.push(
        `【跨品类严格隔离提示】您当前查询的是「${queryIsAdultOrMaternal ? '孕产妇/中老年/成人营养乳粉' : '婴幼儿配方奶粉'}」，而该条官方公告属于同品牌名下的「${recordIsAdultOrMaternal ? '成人/孕产妇乳粉' : '婴幼儿配方奶粉（1-3段/特医）'}」。两类产品适用国家标准、生产线与注册许可体系完全独立，系统仅因您输入的批次号重合而列出供核实包装类别，绝不跨品类直接判定召回。`
      );
    }

    // 若该记录为演示数据，首先在原因中透明标注“演示数据”
    if (record.is_demo_record) {
      reasons.push(
        '【演示数据声明】该条记录属于用于验证中国大陆召回核验规则的“演示数据”，非真实企业召回事件，已与真实官方记录严格隔离。'
      );
    }

    // 规则 0：中国大陆市场跨市场防误判规则（当查询中国大陆 CN，但记录显式标注 explicitly_involves_mainland_china === 'NO' 或 'UNCERTAIN'）
    const isMainlandQueryButOverseasScope =
      normalizedInput.countryOrMarket === 'CN' &&
      (record.explicitly_involves_mainland_china === 'NO' ||
        record.explicitly_involves_mainland_china === 'UNCERTAIN' ||
        !marketMatched);

    // 规则 A：同市场、精确同品牌、精确同产品、无段数冲突、无歧义、且非海外范围澄清公告，用户提供了批次号，且公告批次列表完整，且批次号明确不匹配
    if (
      isExactBrandAndProduct &&
      marketMatched &&
      !isMainlandQueryButOverseasScope &&
      stageMatched !== 'MISMATCH' &&
      !record.batch_or_date_ambiguity &&
      batchMatched === 'MISMATCH' &&
      record.batch_list_complete
    ) {
      reasons.push(
        `品牌（${record.product_brand}）与产品名称（${record.product_name_zh || record.product_name}）精确相符，但您输入的批次号（${normalizedInput.batchNumber}）不在官方公告列出的完整受影响批次列表（${record.affected_batch_numbers.join(', ')}）中。`
      );
      sameBrandDifferentBatchRecords.push({
        record,
        matchPriority: 'NONE',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 规则 A2：形近字容错拦截（0↔O、1↔I/L、2↔Z）-> 强制触发 POSSIBLE_MATCH 并提示复核罐底钢印
    if (batchMatched === 'LOOKALIKE_WARNING' && brandMatched) {
      const warnText = `【罐底喷码形近字疑似命中预警】您输入的批次号 "${normalizedInput.batchNumber}" 与 ${record.product_brand} 召回公告中的受影响批次 "${batchEval.lookalikeOfficialBatch}" 高度近似（仅存在 0↔O、1↔I/L 或 2↔Z 形近字符差异）。奶粉罐底点阵喷码极易产生视觉混淆，请立即在强光下复核罐底钢印！`;
      if (!lookalikeBatchWarning) {
        lookalikeBatchWarning = warnText;
      }
      reasons.push(warnText);
      matchedRecords.push({
        record,
        matchPriority: 'PRIORITY_2_PRODUCT_SIZE_DATE',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 规则 B：公告中的批次号、日期格式或产品规格存在歧义 -> 强制转为人工核验（POSSIBLE_MATCH），不得强行判断为 FOUND_MATCH
    if (record.batch_or_date_ambiguity && isExactBrandAndProduct && marketMatched) {
      reasons.push(
        `【批次/日期/规格存在歧义 · 强制转人工核验】${
          record.ambiguity_explanation ||
          '该公告中的批次号格式、日期区间或产品包装规格描述存在歧义，系统按安全规范强制转为人工核验（存在相关公告，需要进一步核对），绝不强行判断。'
        }`
      );
      if (normalizedInput.batchNumber) {
        reasons.push(
          `您输入的批次号为 "${normalizedInput.batchNumber}"，请直接对照下方官方原始公告全文及附件表格逐字核实。`
        );
      }
      matchedRecords.push({
        record,
        matchPriority: 'PRIORITY_2_PRODUCT_SIZE_DATE',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched: isPositiveBatchOrRuleHit ? 'AMBIGUOUS_FORMAT' : batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 规则 C：中国大陆进口品牌海外召回防误判 & 跨渠道同名串味拦截
    if (isExactBrandAndProduct && isMainlandQueryButOverseasScope) {
      reasons.push(
        `【海外召回防误判规则 · 需核对实际销售市场与产品版本】不能因为进口品牌在海外发生召回，就直接认定中国大陆销售的同品牌产品也属于召回范围。该公告涉及范围：${
          record.mainland_china_sales_scope || `${record.country_or_market} 市场（未明确涉及中国大陆官方国行渠道）`
        }。`
      );
      if (isPositiveBatchOrRuleHit) {
        const crossWarn = `【跨渠道同名/同品牌批次碰撞预警】您当前选择了中国大陆市场，但输入的批次号/日期码（${normalizedInput.batchNumber || normalizedInput.bestBeforeDate}）命中了该品牌在「${record.country_or_market} / 跨境海淘渠道」发布的召回批次（${record.product_name_zh || record.product_name}）。请立即核实罐身是否有简体中文标签及“国食注字 YP”注册号，确认是否为跨境直邮/代购版本！`;
        if (!crossChannelBatchWarning) {
          crossChannelBatchWarning = crossWarn;
        }
        reasons.push(
          `注意：您输入的批次号或保质期码（${normalizedInput.batchNumber || normalizedInput.bestBeforeDate}）与该公告记录重合，请重点核对罐身是否为无中文标签的海外原版（海淘/代购/个人携带入境）或国行中文标签版本（国食注字号：${record.registration_number || '详见罐身'}）。`
        );
      } else if (batchMatched === 'NOT_PROVIDED') {
        reasons.push('您未提供批次号，请核对罐身是否有中文标签、实际购买渠道及罐底批次号。');
      } else {
        reasons.push(
          `您输入的批次号（${normalizedInput.batchNumber}）未命中该海外召回批次列表（${record.affected_batch_numbers.slice(0, 5).join(', ')}）。`
        );
      }

      matchedRecords.push({
        record,
        matchPriority: 'PRIORITY_4_BRAND_OR_SIMILAR_CANDIDATE',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched: false,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 优先级 1（唯一可触发 FOUND_MATCH 的路径）：
    // 必须同时满足：批次或结构化规则命中 + 品牌精确匹配 + 产品名称精确匹配 + 销售国家/市场一致 + 包装规格无冲突 + 适用段数无冲突 + 生产日期无冲突 + 无批次/规格歧义
    if (
      isPositiveBatchOrRuleHit &&
      isExactBrandAndProduct &&
      marketMatched &&
      !isMainlandQueryButOverseasScope &&
      !record.batch_or_date_ambiguity &&
      sizeMatched !== 'MISMATCH' &&
      stageMatched !== 'MISMATCH' &&
      productionDateMatched !== 'MISMATCH'
    ) {
      if (batchMatched === 'EXACT') {
        reasons.push(
          `【优先级 1 · 批次号精确命中】您输入的批次号 "${normalizedInput.batchNumber}"、品牌及产品名称与 ${record.country_or_market} 市场官方召回公告完全一致。`
        );
      } else if (batchEval.matchedRuleDescription) {
        reasons.push(`【优先级 1 · 官方号段/日期规则命中】${batchEval.matchedRuleDescription}。`);
      }
      reasons.push(`销售国家/地区（${record.country_or_market}）与公告覆盖市场一致。`);
      if (record.mainland_china_sales_scope) {
        reasons.push(`中国大陆销售范围：${record.mainland_china_sales_scope}。`);
      }

      if (record.change_history && record.change_history.length > 0) {
        const addedInUpdate = record.change_history.find((ch) =>
          (ch.added_batches || []).map(normalizeBatchCode).includes(normalizedInput.batchNumber)
        );
        if (addedInUpdate) {
          reasons.push(
            `【公告动态更新命中】该批次是在 ${addedInUpdate.updated_at.slice(0, 10)} 发布的后续更新公告中新追加的受影响批次（${addedInUpdate.summary}）。`
          );
        }
      }
      if (record.verification_status === 'CONFLICTING_SOURCES' && record.conflicting_source_detail) {
        reasons.push(`【多官方来源差异提示】${record.conflicting_source_detail.discrepancy_summary}`);
      }

      matchedRecords.push({
        record,
        matchPriority: 'PRIORITY_1_EXACT_BATCH',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 规则 D：模糊匹配拦截（相似品牌、相似产品名称、不同段数、同品牌不同产品系列 / 跨渠道串味拦截）
    // 核心铁律：所有模糊匹配必须标为待核验（POSSIBLE_MATCH），绝不允许把相似品牌或相似名称直接判定为召回命中！
    if (!isExactBrandAndProduct || stageMatched === 'MISMATCH') {
      if (
        brandMatchType === 'NONE' &&
        productMatchType !== 'EXACT' &&
        !isPositiveBatchOrRuleHit
      ) {
        continue;
      }

      if (
        !isPositiveBatchOrRuleHit &&
        batchMatched === 'MISMATCH' &&
        record.batch_list_complete &&
        !record.batch_or_date_ambiguity &&
        (stageMatched === 'MISMATCH' || !marketMatched)
      ) {
        continue;
      }

      if (brandMatchType === 'FUZZY') {
        reasons.push(
          `【相似品牌模糊匹配 · 待核验】您输入的品牌“${input.brand}”与公告品牌“${record.product_brand}”近似但不完全一致，必须人工核对，系统绝不将相似品牌直接判定为召回命中。`
        );
      } else if (brandMatchType === 'NONE') {
        reasons.push(
          `【品牌不一致 · 待核验】您输入的品牌“${input.brand}”与公告品牌“${record.product_brand}”不同，仅因产品名称或批次特征重合而被列为待核验候选。`
        );
      }

      if (stageMatched === 'MISMATCH') {
        reasons.push(
          `【适用年龄阶段/段数不一致 · 待核验】您输入的产品适用阶段与该召回公告标注的阶段（${record.formula_category_and_stage || record.product_name}）不一致，需人工核对罐身段数与注册号。`
        );
      }

      if (productMatchType === 'FUZZY') {
        reasons.push(
          `【相似产品名称模糊匹配 · 待核验】您输入的产品名称“${input.productName}”与官方召回产品“${record.product_name_zh || record.product_name}”存在相似词，但包含不同子系列、不同段数或拼写差异，必须人工核对罐身原文。`
        );
      } else if (productMatchType === 'NONE') {
        if (
          !isPositiveBatchOrRuleHit &&
          batchMatched !== 'LOOKALIKE_WARNING' &&
          (Boolean(input.productLineId || input.skuId || input.subBrandId) ||
            (batchMatched === 'MISMATCH' && record.batch_list_complete))
        ) {
          continue;
        }
        // 若用户选择了同品牌下的某个系列（例如选了国行系列），却输入了该品牌在海外/跨境或其他召回系列中的精确召回批次号，触发跨渠道串味强拦截
        if (brandMatchType === 'EXACT' && isPositiveBatchOrRuleHit) {
          const crossWarn = `【跨渠道/跨系列同品牌批次碰撞预警】您当前选择了“${input.productName}”，但输入的批次号/日期码“${normalizedInput.batchNumber || normalizedInput.bestBeforeDate}”命中了同品牌（${record.product_brand}）下另一版本/系列的官方召回记录（${record.product_name_zh || record.product_name}，市场：${record.country_or_market}）。很多家长容易混淆“海外跨境版”与“国行中文版”，请立即核对罐身标签与购买渠道！`;
          if (!crossChannelBatchWarning) {
            crossChannelBatchWarning = crossWarn;
          }
          reasons.push(crossWarn);
        } else {
          reasons.push(
            `【同品牌不同产品系列 · 待核验】您输入的品牌与公告品牌（${record.product_brand}）相符，但产品名称“${input.productName}”与召回产品“${record.product_name_zh || record.product_name}”不匹配，仅作为同品牌候选提示。`
          );
        }
      }

      if (isPositiveBatchOrRuleHit) {
        reasons.push(
          `注意：虽然您输入的批次号/日期规则“${normalizedInput.batchNumber || normalizedInput.bestBeforeDate}”与该公告重合，但由于品牌、产品版本系列或适用段数非精确一致，系统严格将其标为“存在相关公告，需要进一步核对（POSSIBLE_MATCH）”，不直接判定为召回命中。`
        );
      } else if (batchMatched === 'NOT_PROVIDED') {
        reasons.push('您未提供批次号（Lot / Batch Code），请结合罐底批次号与完整产品名称进一步核实。');
      }

      matchedRecords.push({
        record,
        matchPriority: 'PRIORITY_4_BRAND_OR_SIMILAR_CANDIDATE',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 优先级 2 & 3：精确同品牌 + 精确同产品 + 同市场，但缺少批次号、需补充保质期时间窗、公告批次不完整、或包装规格/生产日期存在差异
    if (isExactBrandAndProduct && marketMatched) {
      if (sizeMatched === 'MISMATCH') {
        reasons.push(
          `【包装规格差异 · 待核验】您输入的包装规格（${input.packageSize}）与该公告标注的召回规格（${record.package_size}）不一致${isPositiveBatchOrRuleHit ? '（即使批次/日期码相同，不同包装规格也必须人工核对）' : ''}，请进一步核对罐底批次与规格。`
        );
      } else if (sizeMatched === 'EXACT') {
        reasons.push(`包装规格（${record.package_size}）相符。`);
      }

      if (productionDateMatched === 'MISMATCH') {
        reasons.push(
          `【生产日期差异 · 待核验】您填写的生产日期（${normalizedInput.productionDate}）与公告列出的生产日期（${(record.production_dates || []).join(', ')}）不一致，请对照罐底钢印人工核实。`
        );
      } else if (productionDateMatched === 'EXACT') {
        reasons.push(`生产日期（${normalizedInput.productionDate}）与召回批次生产日期相符。`);
      }

      if (batchMatched === 'DATE_WINDOW_NEEDS_EXPIRY') {
        const dwWarn = `【需补充核对保质期 / 最佳食用期 (Best Before Date)】该次官方公告（${record.recall_id}）按最佳食用期时间窗判定召回范围（${batchEval.matchedRuleDescription || '详见公告说明'}）。请查看罐底或罐身标注的保质期/最佳食用期（Best Before）并补充输入以完成精确核验！`;
        if (!dateWindowPromptWarning) {
          dateWindowPromptWarning = dwWarn;
        }
        reasons.push(dwWarn);
        if (!record.batch_list_complete) {
          reasons.push(
            `【公告未提供完整批次范围】品牌与产品匹配，且该官方公告按号段或日期时间窗规则发布，未枚举全部单罐批次号（包含特征码：${record.affected_date_codes.join(', ')}），无法仅凭批次列表自动排除。`
          );
        }
      } else if (batchMatched === 'INCOMPLETE_OFFICIAL_LIST') {
        reasons.push(
          `【公告未提供完整批次范围】品牌与产品匹配，且该官方公告按号段规则发布，未枚举全部单罐批次号（包含特征码：${record.affected_date_codes.join(', ')}），无法仅凭批次列表自动排除。`
        );
      } else if (batchMatched === 'NOT_PROVIDED') {
        if (
          Array.isArray(record.batch_rules) &&
          record.batch_rules.some((r) => r.match_mode === 'DATE_WINDOW')
        ) {
          const dwRule = record.batch_rules.find((r) => r.match_mode === 'DATE_WINDOW')!;
          const dwWarn = `【需核对保质期 / 最佳食用期 (Best Before Date)】该官方公告按最佳食用期时间窗发布（${dwRule.description || ''}），请补充输入罐底批次号或保质期/最佳食用期进行核对。`;
          if (!dateWindowPromptWarning) {
            dateWindowPromptWarning = dwWarn;
          }
          reasons.push(dwWarn);
        }
        reasons.push(
          '【未提供批次号】您未填写批次号（Lot / Batch Code），系统只能核对品牌和产品名称，不能确认您手中的具体包装是否属于受影响批次。'
        );
      }

      if (dateMatched === 'EXACT') {
        reasons.push(`保质期（${normalizedInput.bestBeforeDate}）与召回批次保质期范围重合。`);
      } else if (dateMatched === 'MISMATCH') {
        reasons.push(
          `您填写的保质期（${normalizedInput.bestBeforeDate}）与公告列出的保质期（${record.affected_best_before_dates.join(', ')}）不同，但仍需以罐底批次号为准。`
        );
      }

      if (record.verification_status === 'CONFLICTING_SOURCES' && record.conflicting_source_detail) {
        reasons.push(`【多官方来源差异提示】${record.conflicting_source_detail.discrepancy_summary}`);
      }

      const priority =
        sizeMatched === 'EXACT' && dateMatched === 'EXACT'
          ? 'PRIORITY_2_PRODUCT_SIZE_DATE'
          : 'PRIORITY_3_PRODUCT_MARKET';

      matchedRecords.push({
        record,
        matchPriority: priority,
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
      continue;
    }

    // 优先级 4：精确同品牌 + 精确同产品，但属于不同国家/销售市场（跨市场隔离，不得错误合并，即使批次相同也必须作为待核验提示）
    if (isExactBrandAndProduct && !marketMatched) {
      reasons.push(
        `【跨市场同名产品提示】您查询的销售地区为 ${normalizedInput.countryOrMarket}，而该召回公告发布于 ${record.country_or_market} 市场（发布机构：${record.source_name}）。不同国家或市场的公告不会自动合并。`
      );
      if (isPositiveBatchOrRuleHit) {
        const crossWarn = `【跨市场同名产品批次碰撞预警】您当前查询的是 ${normalizedInput.countryOrMarket} 市场，但输入的批次号/日期码（${normalizedInput.batchNumber || normalizedInput.bestBeforeDate}）与 ${record.country_or_market} 市场的召回批次重合。请重点核实该罐奶粉是否为跨境海淘/流转商品！`;
        if (!crossChannelBatchWarning) {
          crossChannelBatchWarning = crossWarn;
        }
        reasons.push(
          `注意：您输入的批次号（${normalizedInput.batchNumber}）与 ${record.country_or_market} 市场召回批次重合，因销售国家不同，请重点核实该罐奶粉是否为跨境海淘/流转商品。`
        );
      } else if (batchMatched === 'NOT_PROVIDED') {
        reasons.push('您未提供批次号，建议核对罐底批次号及购买渠道是否为跨境直邮/海淘。');
      } else {
        reasons.push(
          `您输入的批次号（${normalizedInput.batchNumber}）未命中 ${record.country_or_market} 市场的召回批次列表（${record.affected_batch_numbers.slice(0, 5).join(', ')}）。`
        );
      }

      matchedRecords.push({
        record,
        matchPriority: 'PRIORITY_4_BRAND_OR_SIMILAR_CANDIDATE',
        brandMatched,
        productMatched,
        brandMatchType,
        productMatchType,
        marketMatched,
        batchMatched,
        matchedRuleDescription: batchEval.matchedRuleDescription,
        dateMatched,
        productionDateMatched,
        sizeMatched,
        stageMatched,
        reasonsWhyMatchedOrUncertain: reasons
      });
    }
  }

  // 若目标销售市场已有该品牌/产品的官方召回记录且用户批次已被明确排除（sameBrandDifferentBatchRecords 非空），
  // 则不再将其他国家/市场同样批次不匹配的同名记录作为 POSSIBLE_MATCH 候选，避免跨国同名公告干扰本国明确排除结论。
  // 但如果其他记录中该批次号精确命中或触发了形近字/结构化规则命中，则必须保留以发出跨渠道串味预警！
  if (sameBrandDifferentBatchRecords.length > 0) {
    for (let i = matchedRecords.length - 1; i >= 0; i--) {
      const m = matchedRecords[i];
      const hasBatchSignal =
        m.batchMatched === 'EXACT' ||
        m.batchMatched === 'BATCH_RANGE_HIT' ||
        m.batchMatched === 'REGEX_RULE_HIT' ||
        m.batchMatched === 'DATE_WINDOW_HIT' ||
        m.batchMatched === 'ALL_LOTS_HIT' ||
        m.batchMatched === 'LOOKALIKE_WARNING';
      if (
        !hasBatchSignal &&
        ((!m.marketMatched && m.batchMatched === 'MISMATCH') ||
          m.brandMatchType !== 'EXACT' ||
          m.productMatchType !== 'EXACT')
      ) {
        matchedRecords.splice(i, 1);
      }
    }
  }

  // 按匹配优先级稳定排序，保证精确产品匹配排在模糊候选前面
  matchedRecords.sort(
    (a, b) => MATCH_PRIORITY_ORDER[a.matchPriority] - MATCH_PRIORITY_ORDER[b.matchPriority]
  );

  const whitelistReassurance = findOfficialWhitelistReassurance(input);

  // 5. 根据匹配结果判定最终状态
  const exactBatchMatches = matchedRecords.filter(
    (m) =>
      m.matchPriority === 'PRIORITY_1_EXACT_BATCH' &&
      m.record.source_type !== 'MEDIA_CLUE'
  );

  const hasCrossRecordConflict =
    exactBatchMatches.length > 0 &&
    sameBrandDifferentBatchRecords.some(
      (s) =>
        s.marketMatched &&
        s.brandMatchType === 'EXACT' &&
        s.productMatchType === 'EXACT' &&
        s.record.source_name !== exactBatchMatches[0].record.source_name
    );

  // 状态 A: FOUND_MATCH -> 显示“发现匹配的召回公告”
  if (exactBatchMatches.length > 0) {
    const primary = exactBatchMatches[0];
    const hasConflict =
      hasCrossRecordConflict ||
      exactBatchMatches.some((m) => m.record.verification_status === 'CONFLICTING_SOURCES');

    const conflictExplanations = hasCrossRecordConflict
      ? [
          `【多官方来源差异提示】检测到不同官方来源（${primary.record.source_name} 与 ${sameBrandDifferentBatchRecords[0].record.source_name}）对该批次 "${normalizedInput.batchNumber}" 的收录范围存在不一致：前者将其列为召回批次，后者未将其纳入批次列表。系统按最审慎原则展示召回命中并保留双方原始链接供核对。`
        ]
      : [];

    return {
      status: 'FOUND_MATCH',
      statusTitle: hasConflict
        ? '发现匹配的召回公告（含多官方来源范围差异提示）'
        : '发现匹配的召回公告',
      statusSummary: `您输入的品牌“${input.brand}”、产品“${input.productName}”及批次/日期“${normalizedInput.batchNumber || normalizedInput.bestBeforeDate}”命中了 ${primary.record.source_name} 发布的召回公告${primary.record.is_demo_record ? '【演示数据】' : ''}。`,
      checkedAt,
      normalizedInput,
      rawInput: input,
      matchedRecords: exactBatchMatches,
      sameBrandDifferentBatchRecords,
      whyExplanation: [
        ...exactBatchMatches.flatMap((m) => m.reasonsWhyMatchedOrUncertain),
        ...conflictExplanations
      ],
      consumerActionAdvice: [
        '请立即停止使用已被公告明确列为召回范围的批次产品，切勿继续喂食婴幼儿。',
        primary.record.official_consumer_instructions,
        '若婴幼儿已经食用该批次产品且出现发热、嗜睡、拒奶、持续哭闹或腹泻呕吐等不适症状，请立即携带奶粉罐前往医疗机构就诊。'
      ],
      limitationsAndDisclaimers: [
        '本核验结论基于已收录的监管机构或企业公告，请务必点击下方原始公告链接核对罐身完整标签信息。',
        '本工具仅提供公开召回信息比对，不构成医疗诊断建议。'
      ],
      coveredSources: dataSources,
      searchGroundingCandidates: options.searchGroundingCandidates,
      aiTranslatedExplanation: options.aiTranslatedExplanation
    };
  }

  // 状态 B: POSSIBLE_MATCH -> 显示“存在相关公告，需要进一步核对”
  if (matchedRecords.length > 0) {
    const hasAmbiguity = matchedRecords.some((m) => m.record.batch_or_date_ambiguity);
    const hasIncompleteOfficialList = matchedRecords.some(
      (m) => !m.record.batch_list_complete
    );
    return {
      status: 'POSSIBLE_MATCH',
      statusTitle:
        hasAmbiguity || hasIncompleteOfficialList
          ? '存在相关公告，需要进一步核对（公告批次或规格存在歧义/未完整枚举）'
          : '存在相关公告，需要进一步核对',
      statusSummary:
        crossChannelBatchWarning ||
        lookalikeBatchWarning ||
        dateWindowPromptWarning ||
        '系统发现与您输入品牌或产品名称相关的召回或澄清公告，但由于缺少精确批次号、存在销售市场/产品版本差异（如进口品牌海外召回 vs 中国大陆国行版本）、或公告中批次与规格存在歧义，当前需您对照罐身与原始公告进一步人工核对。',
      checkedAt,
      normalizedInput,
      rawInput: input,
      matchedRecords,
      sameBrandDifferentBatchRecords,
      whyExplanation: matchedRecords.flatMap((m) => m.reasonsWhyMatchedOrUncertain),
      consumerActionAdvice: [
        !normalizedInput.batchNumber
          ? '请翻转奶粉罐查看罐底或罐顶喷码，补充填写准确的“批次号（Lot / Batch Code）”及“生产日期/保质期”后重新核对。'
          : '请仔细对照下方公告列出的受影响批次号、生产日期、包装规格、适用年龄阶段及中国大陆销售范围说明。',
        '不要因为进口品牌在海外发生召回，就直接认定中国大陆销售的同品牌产品也属于召回范围；请核实罐身是否有中文标签、国食注字号及实际购买渠道。',
        '若婴幼儿已食用且出现任何不适，请及时咨询儿科医生或当地医疗机构。'
      ],
      limitationsAndDisclaimers: [
        '品牌或产品名称相符并不代表该品牌下所有批次或所有销售地区均被召回；同理，在核对清楚批次与销售市场前也不能排除风险。',
        '不同国家或市场的同名产品通常由不同工厂、配方注册号或产线生产，公告不会跨市场混同合并，但跨境电商或海淘买家需核实实际货源地。'
      ],
      coveredSources: dataSources,
      searchGroundingCandidates: options.searchGroundingCandidates,
      aiTranslatedExplanation: options.aiTranslatedExplanation,
      crossChannelBatchWarning,
      lookalikeBatchWarning,
      dateWindowPromptWarning,
      whitelistReassurance: !crossChannelBatchWarning && !lookalikeBatchWarning ? whitelistReassurance : undefined
    };
  }

  // 检查是否查询了尚未在第一阶段全量接入的市场（如 EU / AU），且没有命中任何记录
  const isPhaseOneCoveredMarket = marketSources.some((ds) => ds.is_phase_one_active);
  if (!isPhaseOneCoveredMarket) {
    return {
      status: 'CHECK_INCOMPLETE',
      statusTitle: `本次无法完成核验：${normalizedInput.countryOrMarket} 市场官方数据库尚未全量接入`,
      statusSummary: `您查询的 ${normalizedInput.countryOrMarket} 市场处于扩展预留阶段，当前无法提供完整官方库核验结论。`,
      checkedAt,
      normalizedInput,
      rawInput: input,
      matchedRecords: [],
      sameBrandDifferentBatchRecords,
      whyExplanation: [
        `您选择的销售国家/地区（${normalizedInput.countryOrMarket}）尚未启用官方数据源同步或人工审核库。`,
        '遵循“宁可明确表示本次无法完成核验，也不在数据覆盖不足时给出安全保证”的原则，本次核验标记为 CHECK_INCOMPLETE。'
      ],
      consumerActionAdvice: [
        '请前往该国家/地区对应的官方食品安全监管机构网站（如欧盟 RASFF、澳新 FSANZ）直接核对。',
        '如该奶粉系在中国大陆、美国或英国购买，可切换对应销售国家/地区重新核对。'
      ],
      limitationsAndDisclaimers: [
        '未在当前有限数据源中命中记录，绝不代表产品未被当地监管机构召回。'
      ],
      coveredSources: dataSources,
      searchGroundingCandidates: options.searchGroundingCandidates,
      aiTranslatedExplanation: options.aiTranslatedExplanation
    };
  }

  // 状态 C: NO_MATCH_FOUND -> 显示“未发现匹配记录”，并列出查询范围和时间
  const activeMarketSourceNames = marketSources
    .filter((ds) => ds.is_phase_one_active)
    .map((ds) => ds.name)
    .join('、');

  const whyNoMatch: string[] = [];
  if (sameBrandDifferentBatchRecords.length > 0) {
    whyNoMatch.push(
      `已检索到同品牌/同产品（${sameBrandDifferentBatchRecords[0].record.product_brand} - ${sameBrandDifferentBatchRecords[0].record.product_name_zh || sameBrandDifferentBatchRecords[0].record.product_name}）的召回记录，但该公告已提供完整受影响批次清单，且您输入的批次号 "${normalizedInput.batchNumber}" 明确不在召回批次列表内。`
    );
    whyNoMatch.push(
      '根据确定性核验规则：品牌匹配但批次号明确不匹配（且公告批次列表完整无歧义）时，不判定您的产品属于该次召回范围。下方已列出同品牌召回公告原文供您透明核验。'
    );
  } else {
    whyNoMatch.push(
      `已在本次成功查询的来源（${activeMarketSourceNames}）中完成检索，未发现与品牌“${input.brand}”、产品“${input.productName}”${normalizedInput.batchNumber ? `及批次“${normalizedInput.batchNumber}”` : ''}相匹配的召回记录。`
    );
  }

    if (whitelistReassurance) {
      whyNoMatch.push(
        `【官方白名单辟谣声明】${whitelistReassurance.title}：${whitelistReassurance.reassurance_message}`
      );
    }

    if (queryIsAdultOrMaternal) {
      const stageCode =
        extractFormulaStage(input.ageStage) || extractFormulaStage(input.productName);
      if (stageCode === 'STAGE_MATERNAL') {
        whyNoMatch.push(
          '【孕产妇营养乳粉监管标准与跨品类隔离说明】该产品属于孕产妇调制乳粉/营养补充食品（执行标准 GB 31601 或 GB 19644，由国家市场监督管理总局食品生产许可证 SC 编码监管），与同品牌名下的“婴幼儿配方乳粉（1-3段，国食注字 YP）”产线独立隔离。当前国家及地方市场监管局食品抽检与召回公告中未发现该产品及批次的不合格或召回记录。'
        );
      } else {
        whyNoMatch.push(
          '【成人/中老年调制乳粉监管标准与跨品类隔离说明】该产品属于成人/中老年/全家营养乳粉（执行国家标准 GB 19644《食品安全国家标准 乳粉和调制乳粉》或原产国乳品标准，国内由食品生产许可证 SC 编码及海关进出口乳品检验检疫监管），与婴幼儿配方奶粉（1-3段）产线及配方注册体系完全独立隔离。当前官方召回与抽检通告库中未发现该产品及批次的异常记录。'
        );
      }
    }

    if (!normalizedInput.batchNumber) {
      whyNoMatch.push(
        '提示：您本次未填写批次号（Lot / Batch Code）。虽然当前未发现该产品名称的召回记录，但仍建议补充批次号与生产日期再次核验。'
      );
    }

    return {
      status: 'NO_MATCH_FOUND',
      statusTitle: '未发现匹配记录',
      statusSummary: `截至本次查询时间（${checkedAt.slice(0, 19).replace('T', ' ')} UTC），在本次已成功查询的 ${normalizedInput.countryOrMarket} 来源（${activeMarketSourceNames}）中，未找到匹配的召回公告记录。`,
      checkedAt,
      normalizedInput,
      rawInput: input,
      matchedRecords: [],
      sameBrandDifferentBatchRecords,
      whyExplanation: whyNoMatch,
      consumerActionAdvice: queryIsAdultOrMaternal
        ? [
            '请继续保留奶粉罐或袋装封口包装，每次冲调前检查乳粉颜色、气味及结块情况。',
            '国内生产的孕产妇及中老年/成人乳粉可核对罐身“SC”开头的14位食品生产许可证编号；海外原装进口成人乳粉（如澳洲蓝胖子、德运、新西兰安佳）可核对中文背标或入境货物检验检疫证明。',
            '若饮用后出现任何身体不适，请立即停止食用并前往医疗机构就诊。'
          ]
        : [
            '请继续保留奶粉罐包装，并在每次开罐前检查粉末性状、气味及铝箔封口完好度。',
            '若您是通过跨境代购或非官方授权渠道购买，建议同时通过国家市场监督管理总局特殊食品信息查询平台或品牌官方客服核实罐底批次。',
            '若婴幼儿饮用后出现任何异常症状，请勿依赖召回查询工具，应立即就医。'
          ],
      limitationsAndDisclaimers: [
      '重要声明：未发现匹配记录不代表产品“绝对安全”，也不代表已确认未召回。',
      `数据覆盖范围限制：本次核验仅覆盖 ${activeMarketSourceNames} 当前已收录的公开召回公告；其中中国大陆监管与品牌官网尚无统一公开实时自动 API，依赖公开网页核验与人工录入审核库。`,
      '监管机构可能在企业启动召回后一段时间才发布汇总通告，建议定期重新核对批次。'
    ],
    coveredSources: dataSources,
    searchGroundingCandidates: options.searchGroundingCandidates,
    aiTranslatedExplanation: options.aiTranslatedExplanation,
    whitelistReassurance
  };
}

export interface ParsedUnifiedQuery {
  input: VerificationQueryInput;
  needsConfirmation: boolean;
  uncertaintyReason?: string;
}

/**
 * 解析首页单一搜索框输入（支持输入品牌、产品名称、批次号，或任意组合）
 * 尽量直接解析并进入结果页；仅当关键字段（如仅输入了未知批次号而缺失品牌/产品名）无法确定时标记 needsConfirmation = true。
 */
export function parseUnifiedSearchQuery(
  rawQuery: string,
  records: RecallRecord[] = [],
  includeDemoRecords: boolean = true
): ParsedUnifiedQuery {
  const cleanedRaw = toHalfWidthAndStripZeroWidth(rawQuery).trim();
  if (!cleanedRaw) {
    return {
      input: {
        brand: '',
        productName: '',
        productType: 'INFANT_FORMULA',
        countryOrMarket: 'CN',
        batchNumber: '',
        includeDemoRecords
      },
      needsConfirmation: true,
      uncertaintyReason: '请输入奶粉品牌、产品名称或罐底批次号。'
    };
  }

  // 分词并识别其中的条形码、批次号 token、段数 token、规格 token
  const cleanedWithoutPrefix = cleanedRaw
    .replace(/(?:批次号|生产批号|批号|批次|\bLOT\b|\bBATCH\b)[:：\s#]*/gi, ' ')
    .trim();
  const rawTokens = cleanedWithoutPrefix.split(/[\s,，、/｜|]+/).filter(Boolean);

  // 优先检测输入中是否包含条形码（8~14位纯数字且命中包含明确品牌映射的条码库）
  let detectedBarcodeRes: ReturnType<typeof lookupBarcode> | null = null;
  const tokens = [...rawTokens];
  for (let i = 0; i < tokens.length; i++) {
    const rawTok = tokens[i];
    const tokDigits = rawTok.replace(/\D/g, '');
    if (
      tokDigits.length >= 8 &&
      tokDigits.length <= 14 &&
      (rawTok === tokDigits || /^\d[\d\s-]+\d$/.test(rawTok))
    ) {
      const bRes = lookupBarcode(tokDigits);
      if (bRes.found && bRes.brand_id) {
        detectedBarcodeRes = bRes;
        tokens.splice(i, 1);
        break;
      }
    }
  }

  // 若分词未命中，检测是否整体字符串为条形码
  if (!detectedBarcodeRes) {
    const allDigits = cleanedRaw.replace(/\D/g, '');
    if (
      allDigits.length >= 8 &&
      allDigits.length <= 14 &&
      (cleanedRaw === allDigits || /^\d[\d\s-]+\d$/.test(cleanedRaw))
    ) {
      const bRes = lookupBarcode(allDigits);
      if (bRes.found && bRes.brand_id) {
        detectedBarcodeRes = bRes;
      }
    }
  }

  let detectedBatch = '';
  let detectedStage = '';
  let detectedSize = '';
  const textTokens: string[] = [];

  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    // 识别段数
    if (/^[1-4]段$|^(一段|二段|三段|四段|孕产妇配方|孕妇粉|妈妈粉|中老年配方|中老年|成人全脂|成人脱脂)$/.test(tok)) {
      detectedStage =
        tok === '孕妇粉' || tok === '妈妈粉'
          ? '孕产妇配方'
          : tok === '中老年'
            ? '中老年配方'
            : tok;
      textTokens.push(tok);
      continue;
    }
    // 识别规格
    if (/^\d+(?:\.\d+)?(?:g|kg|oz|ml|克)$/i.test(tok)) {
      detectedSize = tok;
      continue;
    }
    // 识别是否为已知召回记录中的批次号
    const normCandBatch = normalizeBatchCode(tok);
    const matchesKnownRecordBatch =
      normCandBatch.length >= 4 &&
      records.some(
        (r) =>
          r.affected_batch_numbers.map(normalizeBatchCode).includes(normCandBatch) ||
          r.affected_date_codes.map(normalizeBatchCode).includes(normCandBatch)
      );

    // 识别通用批次号形态（含数字且长度 >= 5 的字母数字/日期码组合，排除 a2、1897、47 等品牌/系列词）
    const looksLikeBatchToken =
      normCandBatch.length >= 5 &&
      /\d/.test(normCandBatch) &&
      /^[A-Z0-9\-_.]+$/i.test(tok) &&
      lower !== 'a2' &&
      !tok.includes('1897');

    if (!detectedBatch && (matchesKnownRecordBatch || looksLikeBatchToken)) {
      detectedBatch = tok;
    } else {
      textTokens.push(tok);
    }
  }

  // 若成功反查出条形码对应商品，直接返回条码锁定的商品信息并结合剩余批次/段数
  if (detectedBarcodeRes) {
    const barcodeStage = detectedStage || detectedBarcodeRes.stage || '1段（0—6月龄）';
    const barcodeIsAdultOrMaternal = ['STAGE_MATERNAL', 'STAGE_SENIOR', 'STAGE_ADULT'].includes(
      extractFormulaStage(barcodeStage) ||
        extractFormulaStage(detectedBarcodeRes.product_name) ||
        ''
    );
    return {
      input: {
        brand: detectedBarcodeRes.brand_name,
        productName: detectedBarcodeRes.product_name,
        ageStage: barcodeStage,
        manufacturer: '',
        productType: barcodeIsAdultOrMaternal
          ? 'ADULT_MILK_POWDER'
          : detectedBarcodeRes.stage === '特医配方'
            ? 'SPECIAL_MEDICAL'
            : 'INFANT_FORMULA',
        countryOrMarket:
          detectedBarcodeRes.market === 'OTHER'
            ? 'CN'
            : detectedBarcodeRes.market,
        batchNumber: detectedBatch,
        productionDate: '',
        bestBeforeDate: '',
        packageSize: detectedSize || detectedBarcodeRes.specification || '',
        brandId: detectedBarcodeRes.brand_id,
        subBrandId: detectedBarcodeRes.sub_brand_id || null,
        productLineId: detectedBarcodeRes.product_line_id || null,
        skuId: detectedBarcodeRes.sku_id || null,
        includeDemoRecords
      },
      needsConfirmation: false
    };
  }

  const remainingText = textTokens.join(' ').trim();
  const normBatch = normalizeBatchCode(detectedBatch);
  const queryStageCode =
    extractFormulaStage(detectedStage) || extractFormulaStage(remainingText);
  const queryTextIsAdultOrMaternal =
    queryStageCode === 'STAGE_MATERNAL' ||
    queryStageCode === 'STAGE_SENIOR' ||
    queryStageCode === 'STAGE_ADULT';

  // 情况 1：输入中包含批次号，且该批次号直接命中已知召回记录
  if (normBatch) {
    const batchMatchedRecords = records.filter(
      (r) =>
        r.affected_batch_numbers.map(normalizeBatchCode).includes(normBatch) ||
        r.affected_date_codes.map(normalizeBatchCode).includes(normBatch)
    );

    if (batchMatchedRecords.length > 0) {
      // 如果用户还输入了品牌/产品文字，优先挑选品牌也匹配的记录
      const brandFiltered = remainingText
        ? batchMatchedRecords.filter(
            (r) =>
              classifyBrandMatch(remainingText, r.product_brand) !== 'NONE' ||
              classifyProductMatch(remainingText, r) !== 'NONE'
          )
        : batchMatchedRecords;

      const targetRecord = brandFiltered[0] || batchMatchedRecords[0];
      // 判断是否包含中文海淘/大陆查询语境（如用户输入了中文“爱他美”而非纯英文，则保留跨市场防误判提示）
      const hasChineseBrandInput =
        /[\u4e00-\u9fa5]/.test(remainingText) &&
        targetRecord.country_or_market !== 'CN';

      const resolvedMarket = hasChineseBrandInput
        ? 'CN'
        : targetRecord.country_or_market || 'CN';

      return {
        input: {
          brand: remainingText || targetRecord.product_brand.split('/')[0].trim(),
          productName: queryTextIsAdultOrMaternal
            ? remainingText
            : targetRecord.product_name_zh || targetRecord.product_name,
          ageStage:
            detectedStage ||
            (queryStageCode === 'STAGE_MATERNAL'
              ? '孕产妇配方'
              : queryStageCode === 'STAGE_SENIOR'
                ? '中老年配方'
                : queryStageCode === 'STAGE_ADULT'
                  ? '成人全脂'
                  : targetRecord.formula_category_and_stage || '1段（0—6月龄）'),
          manufacturer: targetRecord.manufacturer_name || '',
          productType: queryTextIsAdultOrMaternal
            ? 'ADULT_MILK_POWDER'
            : targetRecord.product_type || 'INFANT_FORMULA',
          countryOrMarket: resolvedMarket,
          batchNumber: detectedBatch,
          productionDate: targetRecord.production_dates?.[0] || '',
          bestBeforeDate: targetRecord.affected_best_before_dates?.[0] || '',
          packageSize: detectedSize || targetRecord.package_size.split('/')[0].trim(),
          includeDemoRecords
        },
        needsConfirmation: false
      };
    }
  }

  // 情况 2：用户仅输入了一个未知的批次号（没有输入任何品牌或产品名），关键字段缺失 -> 进入确认页补充品牌
  if (detectedBatch && !remainingText) {
    return {
      input: {
        brand: '',
        productName: '',
        ageStage: detectedStage || '1段（0—6月龄）',
        manufacturer: '',
        productType: 'INFANT_FORMULA',
        countryOrMarket: 'CN',
        batchNumber: detectedBatch,
        productionDate: '',
        bestBeforeDate: '',
        packageSize: detectedSize || '',
        includeDemoRecords
      },
      needsConfirmation: true,
      uncertaintyReason:
        '您输入了批次号，但尚未提供奶粉品牌或产品名称。请补充品牌与产品名称以便准确核对官方召回记录。'
    };
  }

  // 情况 3：用户输入了品牌或产品名称（可能同时带有未在召回列表中的安全批次号，或者未带批次号）
  const queryText = remainingText || cleanedRaw;
  // 若用户明确查询成人/中老年/孕妇奶粉（如“雀巢怡养中老年奶粉”、“飞鹤爱本”、“安满智孕宝”），不将其绑定到同品牌的婴幼儿召回记录上
  const matchedByProductOrBrand = queryTextIsAdultOrMaternal
    ? undefined
    : records.find(
        (r) =>
          classifyBrandMatch(queryText, r.product_brand) === 'EXACT' &&
          classifyProductMatch(queryText, r) === 'EXACT'
      ) ||
      records.find(
        (r) =>
          classifyBrandMatch(queryText, r.product_brand) === 'EXACT' ||
          classifyProductMatch(queryText, r) === 'EXACT'
      ) ||
      records.find(
        (r) =>
          classifyBrandMatch(queryText, r.product_brand) !== 'NONE' ||
          classifyProductMatch(queryText, r) !== 'NONE'
      );

  if (matchedByProductOrBrand) {
    const isExactBrand =
      classifyBrandMatch(queryText, matchedByProductOrBrand.product_brand) === 'EXACT';
    const isExactProduct =
      classifyProductMatch(queryText, matchedByProductOrBrand) === 'EXACT';
    const isFuzzyUserQuery = !isExactBrand && !isExactProduct;

    const hasChineseChars = /[\u4e00-\u9fa5]/.test(queryText);
    const resolvedMarket =
      matchedByProductOrBrand.country_or_market === 'CN'
        ? 'CN'
        : hasChineseChars
          ? 'CN'
          : matchedByProductOrBrand.country_or_market;

    const resolvedBrand = isFuzzyUserQuery
      ? queryText
      : matchedByProductOrBrand.product_brand.split('/')[0].trim();

    const resolvedProduct = isFuzzyUserQuery
      ? queryText
      : matchedByProductOrBrand.product_name_zh ||
        matchedByProductOrBrand.product_name;

    return {
      input: {
        brand: resolvedBrand,
        productName: resolvedProduct,
        ageStage:
          detectedStage ||
          matchedByProductOrBrand.formula_category_and_stage ||
          '1段（0—6月龄）',
        manufacturer: matchedByProductOrBrand.manufacturer_name || '',
        productType: matchedByProductOrBrand.product_type || 'INFANT_FORMULA',
        countryOrMarket: resolvedMarket,
        batchNumber: detectedBatch,
        productionDate: matchedByProductOrBrand.production_dates?.[0] || '',
        bestBeforeDate: '',
        packageSize:
          detectedSize ||
          matchedByProductOrBrand.package_size.split('/')[0].trim(),
        includeDemoRecords
      },
      needsConfirmation: false
    };
  }

  // 情况 4：用户输入了无召回记录的常规品牌/产品（如“飞鹤 星飞帆 20260512FH01”、“雅士利 菁珀”、“光明 致优”、“安满 智孕宝”、“雀巢 怡养”等）
  const brandToken = textTokens[0] || queryText;
  const defaultProductSuffix =
    queryStageCode === 'STAGE_MATERNAL'
      ? '孕产妇配方调制乳粉'
      : queryStageCode === 'STAGE_SENIOR'
        ? '中老年高钙调制乳粉'
        : queryStageCode === 'STAGE_ADULT'
          ? '全脂营养乳粉'
          : '婴幼儿配方奶粉';
  const productText =
    textTokens.length > 1
      ? textTokens.join(' ')
      : `${brandToken}${defaultProductSuffix}`;

  const defaultStageLabel =
    detectedStage ||
    (queryStageCode === 'STAGE_MATERNAL'
      ? '孕产妇配方'
      : queryStageCode === 'STAGE_SENIOR'
        ? '中老年配方'
        : queryStageCode === 'STAGE_ADULT'
          ? '成人全脂'
          : '1段（0—6月龄）');

  return {
    input: {
      brand: brandToken,
      productName: productText,
      ageStage: defaultStageLabel,
      manufacturer: '',
      productType: queryTextIsAdultOrMaternal ? 'ADULT_MILK_POWDER' : 'INFANT_FORMULA',
      countryOrMarket: 'CN',
      batchNumber: detectedBatch,
      productionDate: '',
      bestBeforeDate: '',
      packageSize: detectedSize || '',
      includeDemoRecords
    },
    needsConfirmation: false
  };
}

/**
 * 动态计算当前已收录召回公告库与官方数据源的「最新核验截止日期」(YYYY-MM-DD)
 * 优先取数据源最近成功同步时间 (last_success_at / last_query_at) 与记录最新核验时间 (last_checked_at / last_verified_at / collected_at / announcement_date) 的最大值，
 * 避免页面展示固定写死的旧日期。
 */
export function computeLatestDataCutoffDate(
  records: RecallRecord[],
  dataSources: DataSourceConfig[] = [],
  fallbackDate: string = '2026-10-31'
): string {
  let maxDate = '';

  const considerDateCandidate = (raw?: string | null) => {
    if (!raw || typeof raw !== 'string') return;
    const trimmed = raw.trim();
    const match = trimmed.match(/^(20\d{2}-\d{2}-\d{2})/);
    if (match) {
      const candidate = match[1];
      if (candidate > maxDate) {
        maxDate = candidate;
      }
    }
  };

  for (const ds of dataSources) {
    considerDateCandidate(ds.last_success_at);
    considerDateCandidate(ds.last_query_at);
  }

  for (const rec of records) {
    if (rec.is_test_fixture || rec.is_demo_record) continue;
    considerDateCandidate(rec.last_checked_at);
    considerDateCandidate(rec.last_verified_at);
    considerDateCandidate(rec.collected_at);
    considerDateCandidate(rec.source_updated_at);
    considerDateCandidate(rec.announcement_date);
    considerDateCandidate(rec.source_published_at);
  }

  return maxDate || fallbackDate;
}


