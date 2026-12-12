import { BatchGuideInfo } from '../types/recall';

/**
 * 品牌专属罐底/包装喷码与保质期图文指引字典（P1 交互核心能力）
 * 解决家长“千厂千面”喷码看不懂、容易将生产日期误当批次号、中外日期格式混淆等痛点
 */
export const BRAND_BATCH_GUIDES: Record<string, BatchGuideInfo> = {
  // 1. 美素佳儿 (Friso / 皇家美素佳儿)
  brand_friso: {
    brand_id: 'brand_friso',
    brand_name: '美素佳儿 (Friso / 皇家美素佳儿)',
    location_summary: '铁罐装印于罐底左侧最后一行；纸盒装印于盒顶左侧；液态即喂奶印于瓶身',
    batch_format_desc: '7位英文字母与数字混合（铁罐/纸盒）或 9位纯数字（即喂瓶装）',
    date_format_desc: '欧洲/荷兰日.月.年 (DD.MM.YYYY) 格式',
    date_format_example: '如罐底标注 25.08.2027 代表 2027年8月25日 到期',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期 (PROD DATE)',
        example: '25.08.2025',
        explanation: '表示 2025年8月25日 生产，切勿将此日期直接当作批号！'
      },
      {
        line_number: 2,
        label: '保质期至 (EXP / BEST BEFORE)',
        example: '25.08.2027',
        explanation: '表示 2027年8月25日 到期，欧洲多采用 日.月.年 逆序排列。'
      },
      {
        line_number: 3,
        label: '生产批次号 (LOT / BATCH)',
        example: 'NL7382A 或 8129482',
        explanation: '罐底左侧最后一行的 7 位字母数字代码，核验召回时请填入此行！'
      }
    ],
    lookalike_warning: '罐底点阵喷码中字母 I 与数字 1、字母 O 与数字 0 极易混淆，建议在强光下确认。',
    trace_hint: '荷兰原产皇家美素佳儿可登录香港官网“安心报告系统”输入批号查阅每批质检报告。'
  },

  // 2. 爱他美 (Aptamil / 达能)
  brand_aptamil: {
    brand_id: 'brand_aptamil',
    brand_name: '爱他美 (Aptamil / 达能)',
    location_summary: '罐底中心或边缘黑色激光/油墨点阵喷码（分为两行版与三行版）',
    batch_format_desc: '8-10位字母数字，或按 Best Before 最佳食用期时间窗判定',
    date_format_desc: '欧洲日月年 (DD/MM/YYYY 或 DD.MM.YYYY)',
    date_format_example: '如罐底标注 31/10/2026 代表 2026年10月31日 到期',
    diagram_lines: [
      {
        line_number: 1,
        label: '最佳食用期 (BEST BEFORE)',
        example: '31/10/2026 或 2026-10-31',
        explanation: '达能英国/欧洲自愿召回常按此时间窗划定（如 2026-06-10 至 2027-01-25）。'
      },
      {
        line_number: 2,
        label: '工厂产线代号与时间',
        example: 'W 14:26 或 IE 01',
        explanation: '工厂与灌装产线标识（如爱尔兰或德国包装厂）。'
      },
      {
        line_number: 3,
        label: '生产批次号 (BATCH CODE)',
        example: '20261031 或 408125075',
        explanation: '若公告给出单罐批号，请填入此行；若公告为时间窗召回，请在上方填写保质期。'
      }
    ],
    lookalike_warning: '很多海淘英版爱他美家长会把保质期（如 31/10/2026）当作批号输入，系统已支持保质期时间窗联合核验。',
    trace_hint: '中国大陆国行版（卓傲、领熠）持有“国食注字”中文标签并采用独立供应链，不属于海外英版回收范围。'
  },

  // 3. 雀巢与惠氏启赋 (Nestlé / Wyeth illuma)
  brand_nestle: {
    brand_id: 'brand_nestle',
    brand_name: '雀巢 (Nestlé) / 惠氏启赋 (illuma)',
    location_summary: '铁罐底部第一或第二行印刷，配合两维溯源码',
    batch_format_desc: '标准 10 位字母与数字混合码（如 51550742F1、525411423B）',
    date_format_desc: '国行采用 年/月/日 (YYYY-MM-DD)，欧版采用 日/月/年',
    date_format_example: '如 51550742F1（前4位常包含年份与生产批次序列）',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产批次号 (10位代码)',
        example: '51550742F1',
        explanation: '雀巢全球统一 10 位识别码，召回通告均严格以此代码逐批公示。'
      },
      {
        line_number: 2,
        label: '保质期 / 到期日',
        example: '2027-06-30 或 30/06/2027',
        explanation: '保质期终止日期。'
      },
      {
        line_number: 3,
        label: '生产时间与机台号',
        example: '08:45 M03',
        explanation: '精确灌装时分及车间机台，通常不作为主要检索字段。'
      }
    ],
    lookalike_warning: '请格外注意字母 F 与数字 E、数字 0 与字母 O、数字 1 与字母 I 的区分。',
    trace_hint: '2026年雀巢自愿回收明确：国行版启赋全系列、国行超启能恩均未使用涉事批次原料，安全放心。'
  },
  brand_illuma: {
    brand_id: 'brand_illuma',
    brand_name: '惠氏启赋 (illuma)',
    location_summary: '罐底清晰钢印喷码，搭配顶部或罐底防伪二维码',
    batch_format_desc: '10位字母数字码（如 51190017C2）或国行中文喷码',
    date_format_desc: '国行包装为 YYYYMMDD，欧洲跨境版为 DD.MM.YYYY',
    date_format_example: '如国行喷码：20260315 / 20280314 / 51190017C2',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期',
        example: '2026/03/15',
        explanation: '生产出厂日期。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '2028/03/14',
        explanation: '到期日，通常为两年期。'
      },
      {
        line_number: 3,
        label: '罐底生产批次号 (LOT)',
        example: '51190017C2',
        explanation: '请核对此行代码，跨境海淘版本与国行版本批号体系独立。'
      }
    ],
    lookalike_warning: '若您输入欧版召回批次但选了国行启赋，系统会触发“跨渠道同名串味”强拦截提醒您核查中文标签。',
    trace_hint: '扫描罐底二维码可查看原料与成品出厂双重质检报告。'
  },

  // 4. 飞鹤 (Feihe) — 中国大陆国行领军品牌
  brand_feihe: {
    brand_id: 'brand_feihe',
    brand_name: '飞鹤 (Feihe / 星飞帆)',
    location_summary: '罐底清晰三行点阵喷码 + “一罐一码”官方追溯二维码',
    batch_format_desc: '汉字或字母数字混合批号（如 20260315A01 或 B260315）',
    date_format_desc: '中国大陆标准 年/月/日 (YYYY-MM-DD 或 YYYYMMDD)',
    date_format_example: '20260315 代表 2026年3月15日',
    diagram_lines: [
      {
        line_number: 1,
        label: '第一行：生产日期',
        example: '20260315',
        explanation: '代表 2026年3月15日 出厂，这是生产日期，不是批号。'
      },
      {
        line_number: 2,
        label: '第二行：保质期至',
        example: '20280314',
        explanation: '代表 2028年3月14日 之前食用最佳。'
      },
      {
        line_number: 3,
        label: '第三行：生产批号与班次',
        example: 'HLJ2026031501A',
        explanation: '包含工厂代号（如 HLJ 黑龙江）与批次流水号，请输入此行。'
      }
    ],
    lookalike_warning: '国行飞鹤喷码规整清晰，主要需区分第一行（生产日）与第三行（批次号）。',
    trace_hint: '配合微信扫描罐底防伪二维码，可直接直达国家政务服务平台及工信部婴配乳粉追溯系统。'
  },

  // 5. 美赞臣 (Enfamil / Nutramigen)
  brand_meadjohnson: {
    brand_id: 'brand_meadjohnson',
    brand_name: '美赞臣 (Enfamil / Nutramigen 安敏健)',
    location_summary: '罐底中心点阵喷码（特医配方如安敏健常印于罐底边缘）',
    batch_format_desc: '6位英文字母组合（如 ZL3FHG、ZL3FMH、ZL3F7D）',
    date_format_desc: '美国/英国月日年 (1 JAN 2025 或 01/07/2025)',
    date_format_example: '如 USE BY 01 JAN 2025 代表 2025年1月1日',
    diagram_lines: [
      {
        line_number: 1,
        label: '保质期终止 (USE BY / EXP)',
        example: '01 JAN 2025',
        explanation: '美版/英版常采用 英文月份简写（JAN/FEB/MAR/APR/MAY/JUN/JUL/AUG/SEP/OCT/NOV/DEC）。'
      },
      {
        line_number: 2,
        label: '核心批次号 (LOT CODE)',
        example: 'ZL3FHG 或 ZL3F7D',
        explanation: '美赞臣海外召回（FDA F-0809-2024 / FSA PRIN-01-2024）的精确 6 位字符！'
      },
      {
        line_number: 3,
        label: 'UPC 条码后四位或工厂识别码',
        example: '12.6 OZ / 400G',
        explanation: '注意区分包装规格（美版 12.6oz/19.8oz vs 英版 400g）。'
      }
    ],
    lookalike_warning: '部分批次中的 Z 容易被看作 2，字母 L 容易看作数字 1，系统内置形近字容错会主动提示。',
    trace_hint: '美赞臣国行版（蓝臻、铂睿）由国内独立工厂生产，不属于海外 Nutramigen 特医召回批次。'
  },

  // 6. 德国喜宝 (HiPP)
  brand_hipp: {
    brand_id: 'brand_hipp',
    brand_name: '德国喜宝 (HiPP)',
    location_summary: '罐底或纸盒顶部激光刻印',
    batch_format_desc: '4位数字 + 2位字母（如 2415AB）',
    date_format_desc: '德国标准日.月.年 (DD.MM.YYYY)',
    date_format_example: '如 15.09.2027 代表 2027年9月15日 到期',
    diagram_lines: [
      {
        line_number: 1,
        label: '到期日 (Mindestens haltbar bis)',
        example: '15.09.2027',
        explanation: '德国最佳食用期格式，注意保质期通常为 13-18 个月。'
      },
      {
        line_number: 2,
        label: '出厂流水与批次代码',
        example: '2415AB 08:30',
        explanation: '4 位数字加 2 位字母为喜宝核心批次号。'
      }
    ],
    lookalike_warning: '喜宝纸盒包装易磨损，若数字磨损模糊切勿凭猜测喂养。',
    trace_hint: '国行版喜宝有中文标签并加贴防伪标签，海外版为全德文包装。'
  },

  // 7. a2 (至初 / 白金版)
  brand_a2: {
    brand_id: 'brand_a2',
    brand_name: 'a2 牛奶公司 (The a2 Milk Company)',
    location_summary: '新西兰原装铁罐底部点阵激光喷码',
    batch_format_desc: '包含新西兰工厂流水号与独立批号',
    date_format_desc: '澳新格式多为 DD/MM/YYYY 或 DD MMM YYYY',
    date_format_example: '如 18/06/2026 代表 2026年6月18日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期 (PROD)',
        example: '18/06/2024',
        explanation: '新莱特乳业生产出厂日期。'
      },
      {
        line_number: 2,
        label: '保质期 (USE BY)',
        example: '18/06/2026',
        explanation: '到期时间。'
      },
      {
        line_number: 3,
        label: '批次与检验码 (BATCH)',
        example: 'NZ240618-A',
        explanation: '请输入后方的字母数字批号进行核查。'
      }
    ],
    lookalike_warning: '自 2014 年起 a2 曾微调过罐底喷码排列，如见斜杠请按 日/月/年 阅读。',
    trace_hint: '国行版 a2 至初拥有国家配方注册号，不受 2026 美版 a2 Platinum 召回通报波及。'
  },

  // 8. 雅士利 (Yashili / 瑞哺恩亲儿适 / 菁珀 / 中老年奶粉)
  brand_yashili: {
    brand_id: 'brand_yashili',
    brand_name: '雅士利 (Yashili / 菁珀 / 亲儿适)',
    location_summary: '铁罐底部三行激光点阵喷码 + 罐底“一罐一码”防伪追溯二维码',
    batch_format_desc: '通常为 8 位日期 + 工厂与班次代码（如 20260318YSL01 或 NZ260318A）',
    date_format_desc: '中国大陆标准 年/月/日 (YYYYMMDD 或 YYYY/MM/DD)',
    date_format_example: '如 20260318 代表 2026年3月18日',
    diagram_lines: [
      {
        line_number: 1,
        label: '第一行：生产日期',
        example: '2026/03/18',
        explanation: '代表出厂灌装日期，请勿直接当作批次号。'
      },
      {
        line_number: 2,
        label: '第二行：保质期至',
        example: '2028/03/17',
        explanation: '到期截止日。'
      },
      {
        line_number: 3,
        label: '第三行：生产批号 (LOT)',
        example: 'YSL2026031802A',
        explanation: '罐底第三行完整字母数字编码即为核验所需的生产批号。'
      }
    ],
    lookalike_warning: '新西兰原罐进口菁珀系列与国内工厂产线喷码字体略有不同，请注意区分字母 S 与数字 5。',
    trace_hint: '雅士利婴配粉执行国食注字严苛标准，中老年高钙奶粉执行 GB 19644 调制乳粉标准。'
  },

  // 9. 光明 (Bright Dairy / 致优 / 光明牧场 / 优倍中老年 / 全家纯牛奶粉)
  brand_bright: {
    brand_id: 'brand_bright',
    brand_name: '光明乳业 (Bright Dairy / 致优 / 光明牧场)',
    location_summary: '铁罐装（致优/牧场/中老年）印于罐底；袋装全家奶粉印于包装背面封口处或底边',
    batch_format_desc: '8位日期 + 2-6位产线班次字母数字（如 20260410SH02）',
    date_format_desc: '中国大陆标准 年/月/日 (YYYYMMDD)',
    date_format_example: '如 20260410 A03 代表 2026年4月10日生产',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期 (生产日)',
        example: '20260410',
        explanation: '铁罐罐底第一行或软袋背面封口钢印前 8 位。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '20280409',
        explanation: '罐装通常为 24 个月，软袋装全脂奶粉通常为 12-18 个月。'
      },
      {
        line_number: 3,
        label: '生产批号及机台代码',
        example: '20260410SH02',
        explanation: '核验召回时请输入包含尾缀字母数字的完整生产批号。'
      }
    ],
    lookalike_warning: '袋装纯牛奶粉热压封口处钢印较浅，建议侧对光线查看数字 0、6、8。',
    trace_hint: '光明致优等婴幼儿配方奶粉可通过罐底追溯码查询黑龙江光明松鹤乳品出厂检验报告。'
  },

  // 10. 太子乐 (Taizile / 挚恩 / 北纬47°)
  brand_taizile: {
    brand_id: 'brand_taizile',
    brand_name: '太子乐 (Taizile / 挚恩 / 北纬47°)',
    location_summary: '铁罐罐底中心清晰三行激光喷码 + 追溯二维码',
    batch_format_desc: '生产日期 + 哈尔滨工厂班次流水号（如 20260501TZL01）',
    date_format_desc: '中国大陆标准 年/月/日 (YYYY/MM/DD)',
    date_format_example: '2026/05/01 代表 2026年5月1日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期',
        example: '2026/05/01',
        explanation: '哈尔滨太子乳品工业有限公司出厂日期。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '2028/04/30',
        explanation: '有效期截止日期。'
      },
      {
        line_number: 3,
        label: '生产批号',
        example: 'TZL20260501A',
        explanation: '罐底第三行批号，用于官方抽检与召回比对。'
      }
    ],
    lookalike_warning: '请注意区分喷码中的字母 T、Z 与数字 7、2。',
    trace_hint: '全系国行新国标配方均接入国家婴配乳粉追溯小程序。'
  },

  // 11. 安满 (Anmum / 智孕宝孕产妇奶粉 / 倍御婴配粉)
  brand_anmum: {
    brand_id: 'brand_anmum',
    brand_name: '安满 (Anmum / 智孕宝 / 倍御)',
    location_summary: '新西兰恒天然原装铁罐底部激光喷码',
    batch_format_desc: '新西兰工厂批号（常见 6-10 位字母数字，如 NZ2603A 或 849201）',
    date_format_desc: '国行中文版多为 YYYY/MM/DD，港澳/澳新跨境版多为 DD/MM/YYYY',
    date_format_example: '如 15/06/2027 代表 2027年6月15日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期 (PROD / MFG)',
        example: '2025/06/16 或 16/06/2025',
        explanation: '恒天然新西兰工厂灌装日期。'
      },
      {
        line_number: 2,
        label: '保质期至 (EXP / BEST BEFORE)',
        example: '2027/06/15 或 15/06/2027',
        explanation: '到期日。'
      },
      {
        line_number: 3,
        label: '批次号 (BATCH / LOT)',
        example: 'FNT250616B',
        explanation: '罐底独立批次号，核验时请填入此行。'
      }
    ],
    lookalike_warning: '安满智孕宝属于【孕产妇配方调制乳粉 (GB 31601)】，安满倍御属于【婴幼儿配方乳粉】，两者监管分类不同。',
    trace_hint: '国行版罐底配有恒天然进口溯源码，可查询新西兰原产地证书与入境检疫证明。'
  },

  // 12. 澳优 / 海普诺凯1897 (Ausnutria / Hyproca)
  brand_ausnutria: {
    brand_id: 'brand_ausnutria',
    brand_name: '海普诺凯1897 / 澳优 (Hyproca 荷致)',
    location_summary: '荷兰原罐底部激光刻印 + 罐盖/罐底双码防伪溯源',
    batch_format_desc: '荷兰工厂标准批号（8-10位数字与字母，如 NL260412A）',
    date_format_desc: '国行罐底通常同时标注 YYYY/MM/DD 格式',
    date_format_example: '如 2026/04/12 代表 2026年4月12日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期',
        example: '2026/04/12',
        explanation: '荷兰 Ausnutria B.V. 工厂生产日期。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '2028/04/11',
        explanation: '到期截止日。'
      },
      {
        line_number: 3,
        label: '生产批次号 (LOT)',
        example: 'NL26041201',
        explanation: '罐底第三行批号，核验时请输入此代码。'
      }
    ],
    lookalike_warning: '罐底金属反光较强，拍照识别或肉眼核对时请避开顶光直射。',
    trace_hint: '支持扫描罐底二维码查验荷兰工厂出厂质检及中国海关入境检验检疫双报告。'
  },

  // 13. 圣元优博 (Synutra / 优博瑞慕)
  brand_synutra: {
    brand_id: 'brand_synutra',
    brand_name: '圣元优博 (Synutra / 优博瑞慕)',
    location_summary: '罐底中心黑色或激光点阵三行喷码',
    batch_format_desc: '日期 + 产线批次代码（如 20260320SY01）',
    date_format_desc: '中国大陆标准 YYYYMMDD',
    date_format_example: '20260320 代表 2026年3月20日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期',
        example: '20260320',
        explanation: '出厂生产日期。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '20280319',
        explanation: '有效期至。'
      },
      {
        line_number: 3,
        label: '生产批号',
        example: '20260320SY01',
        explanation: '罐底完整批号代码。'
      }
    ],
    lookalike_warning: '请注意区分第一行纯数字日期与第三行带字母尾缀的批次号。',
    trace_hint: '圣元优博瑞慕国行版可通过罐底追溯码查询青岛/法国工厂奶源与质检详情。'
  },

  // 14. 三元 (Sanyuan / 爱力优 / 极致A2成人奶粉)
  brand_sanyuan: {
    brand_id: 'brand_sanyuan',
    brand_name: '北京三元 (Sanyuan / 爱力优)',
    location_summary: '罐装印于罐底中心；盒装/袋装印于封口或盒顶',
    batch_format_desc: '8位日期 + 北京/河北产线代码（如 20260405SYA2）',
    date_format_desc: '中国大陆标准 YYYYMMDD',
    date_format_example: '20260405 代表 2026年4月5日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期',
        example: '20260405',
        explanation: '生产出厂日期。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '20280404',
        explanation: '到期日。'
      },
      {
        line_number: 3,
        label: '生产批号',
        example: '20260405SY01',
        explanation: '核验召回与抽检公告时请填写此批号。'
      }
    ],
    lookalike_warning: '请核对罐身正面为“爱力优婴幼儿配方”还是“极致A2全脂成人乳粉”。',
    trace_hint: '北京三元历年国家市场监管总局抽检合格率表现优异，支持一罐一码溯源。'
  },

  // 15. 宜品 (Yipin / 蓓康僖羊奶粉)
  brand_yipin: {
    brand_id: 'brand_yipin',
    brand_name: '宜品 (Yipin / 蓓康僖启铂羊奶粉)',
    location_summary: '铁罐底部激光点阵喷码 + 溯源防伪码',
    batch_format_desc: '8位日期 + 工厂批次代号（如 20260328YP01）',
    date_format_desc: '中国大陆标准 YYYY/MM/DD',
    date_format_example: '2026/03/28 代表 2026年3月28日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期',
        example: '2026/03/28',
        explanation: '生产日期。'
      },
      {
        line_number: 2,
        label: '保质期至',
        example: '2028/03/27',
        explanation: '保质期截止日。'
      },
      {
        line_number: 3,
        label: '生产批号',
        example: 'YP20260328A',
        explanation: '罐底第三行完整批号。'
      }
    ],
    lookalike_warning: '纯羊奶粉罐底喷码中字母 B、P 与数字 8、9 需仔细辨认。',
    trace_hint: '支持扫描罐底二维码核验纯羊乳蛋白配方注册号及当批质检报告。'
  },

  // 16. 美可卓 / 蓝胖子 (Maxigenes) & 德运 (Devondale) & 安佳 (Anchor) — 澳新成人全脂/脱脂奶粉
  brand_maxigenes: {
    brand_id: 'brand_maxigenes',
    brand_name: '美可卓 / 蓝胖子 (Maxigenes 澳洲成人奶粉)',
    location_summary: '圆肚铁罐底部黑色点阵喷码（通常为两至三行）',
    batch_format_desc: '澳洲工厂 BATCH 代码（如 B250812 或 6-8位字母数字）',
    date_format_desc: '澳大利亚标准 日/月/年 (DD/MM/YYYY 或 DD MMM YYYY)',
    date_format_example: '如 BEST BEFORE 12/08/2027 代表 2027年8月12日 到期',
    diagram_lines: [
      {
        line_number: 1,
        label: '最佳食用期 (BEST BEFORE)',
        example: '12/08/2027',
        explanation: '澳洲日期格式为 日/月/年，切勿误读月份与日期。'
      },
      {
        line_number: 2,
        label: '生产批次号 (BATCH / LOT)',
        example: 'MX250812A',
        explanation: '罐底标注 BATCH 旁的代码即为批次号。'
      }
    ],
    lookalike_warning: '蓝胖子属于【成人及全家全脂/脱脂调制乳粉】，不适用于 0-12月龄婴儿作为母乳替代品。',
    trace_hint: '正品罐盖带有防伪溯源标贴，可查验澳洲原装进口报关单号。'
  },
  brand_devondale: {
    brand_id: 'brand_devondale',
    brand_name: '德运 (Devondale 澳洲袋装成人奶粉)',
    location_summary: '1kg 软袋背面右上角或底部白色信息框内黑色激光喷码',
    batch_format_desc: '澳洲 Saputo 工厂批号（时间 + 7-10位数字字母组合）',
    date_format_desc: '澳大利亚标准 日/月/年 (DD/MM/YYYY 或 DD MMM YY)',
    date_format_example: '如 EXP 20/09/2026 代表 2026年9月20日 到期',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期与到期日 (PROD / EXP)',
        example: '20/09/2025 - 20/09/2026',
        explanation: '袋装背面白色框内第一行通常并列印刷生产日与到期日（日/月/年）。'
      },
      {
        line_number: 2,
        label: '工厂批次与时间 (BATCH)',
        example: '09:42 B839201',
        explanation: '第二行中的字母数字串即为生产批次号。'
      }
    ],
    lookalike_warning: '软袋包装褶皱易导致数字 3 与 8、字母 B 与 8 变形，拍照或手输前请先抚平袋身。',
    trace_hint: '德运属于澳洲进口成人及全家高钙乳粉，与婴幼儿配方乳粉实行完全隔离的监管核验。'
  },
  brand_anchor: {
    brand_id: 'brand_anchor',
    brand_name: '安佳 (Anchor 新西兰全脂/脱脂乳粉)',
    location_summary: '铁罐底部或盒装顶部恒天然标准三行喷码',
    batch_format_desc: '恒天然工厂代码 + 批次流水号（如 NZ250901A）',
    date_format_desc: '日/月/年 (DD/MM/YYYY) 或国行中文版 YYYY/MM/DD',
    date_format_example: '如 01/09/2027 代表 2027年9月1日',
    diagram_lines: [
      {
        line_number: 1,
        label: '生产日期 (PROD)',
        example: '01/09/2025',
        explanation: '新西兰工厂灌装日期。'
      },
      {
        line_number: 2,
        label: '保质期至 (EXP)',
        example: '01/09/2027',
        explanation: '到期截止日。'
      },
      {
        line_number: 3,
        label: '生产批次号 (BATCH)',
        example: 'ANC25090102',
        explanation: '用于质量追溯与官方抽检比对的批次代码。'
      }
    ],
    lookalike_warning: '安佳成人全脂/脱脂奶粉（条码前缀 941500700）与同属恒天然的安满婴配/孕产妇粉（941500701）号段相邻，系统已为您自动精准区分。',
    trace_hint: '执行 GB 19644 乳粉标准，适合 3 岁以上儿童、学生及成人日常饮用与烘焙。'
  },

  // 17. 伊利 (Yili 金领冠 / 欣活中老年 / 金领冠妈妈) & 蒙牛 (Mengniu 瑞哺恩 / 悠瑞中老年)
  brand_yili: {
    brand_id: 'brand_yili',
    brand_name: '伊利 (金领冠婴配粉 / 欣活中老年 / 金领冠妈妈)',
    location_summary: '铁罐罐底中心清晰三行激光喷码 + 双重追溯二维码',
    batch_format_desc: '8位生产日期 + 产线机台批号（如 20260418YL01）',
    date_format_desc: '中国大陆标准 YYYYMMDD',
    date_format_example: '20260418 代表 2026年4月18日',
    diagram_lines: [
      {
        line_number: 1,
        label: '第一行：生产日期',
        example: '20260418',
        explanation: '出厂生产日期。'
      },
      {
        line_number: 2,
        label: '第二行：保质期至',
        example: '20280417',
        explanation: '有效期截止日。'
      },
      {
        line_number: 3,
        label: '第三行：生产批号',
        example: '20260418B02A',
        explanation: '核验时请填入罐底第三行完整批号。'
      }
    ],
    lookalike_warning: '伊利旗下金领冠（婴配粉）、欣活（中老年配方）、金领冠妈妈（孕产妇粉）共享 6907992 厂商号段，系统支持按适用人群精准隔离核验。',
    trace_hint: '微信扫描罐底二维码可直查伊利集团智慧质量追溯平台。'
  },
  brand_mengniu: {
    brand_id: 'brand_mengniu',
    brand_name: '蒙牛 (瑞哺恩婴配粉 / 悠瑞中老年奶粉)',
    location_summary: '铁罐罐底三行激光喷码 + 罐底溯源二维码',
    batch_format_desc: '8位日期 + 工厂与班次代码（如 20260422MN01）',
    date_format_desc: '中国大陆标准 YYYY/MM/DD 或 YYYYMMDD',
    date_format_example: '20260422 代表 2026年4月22日',
    diagram_lines: [
      {
        line_number: 1,
        label: '第一行：生产日期',
        example: '2026/04/22',
        explanation: '出厂生产日期。'
      },
      {
        line_number: 2,
        label: '第二行：保质期至',
        example: '2028/04/21',
        explanation: '有效期至。'
      },
      {
        line_number: 3,
        label: '第三行：生产批号',
        example: 'MN20260422A01',
        explanation: '罐底第三行完整批号代码。'
      }
    ],
    lookalike_warning: '蒙牛悠瑞系列（骨宜/力宜）属于中老年调制乳粉，与婴幼儿配方乳粉召回库严格隔离。',
    trace_hint: '支持扫描罐底二维码查验同批产品出厂检验合格报告。'
  }
};

/**
 * 通用兜底喷码指南
 */
export const DEFAULT_BATCH_GUIDE: BatchGuideInfo = {
  brand_id: 'default',
  brand_name: '通用奶粉包装喷码识别指南',
  location_summary: '一般位于铁罐罐底（中心或边缘）、纸盒包装盒顶、或即喂液态奶瓶身',
  batch_format_desc: '通常为 6-12 位英文字母与数字组合，常标记在 LOT 或 BATCH 字符旁',
  date_format_desc: '中外日期格式差异巨大：中国多为 YYYY-MM-DD，欧洲/澳新多为 DD/MM/YYYY，美国多为 MM/DD/YYYY',
  date_format_example: '如 15/08/2027 代表 2027年8月15日，不是 2015年！',
  diagram_lines: [
    {
      line_number: 1,
      label: '生产日期 (MFG / PROD)',
      example: '2025-08-15 或 15/08/2025',
      explanation: '出厂日期。切勿将生产日期误当成召回批次号！'
    },
    {
      line_number: 2,
      label: '保质期至 (EXP / BEST BEFORE)',
      example: '2027-08-14 或 14/08/2027',
      explanation: '部分欧美官方召回仅公布此时间范围，建议在查询时一并填入。'
    },
    {
      line_number: 3,
      label: '生产批次号 (LOT / BATCH)',
      example: 'CN20250815A 或 51550742F1',
      explanation: '唯一生产班次标识代码，是官方召回公告的核心核验依据！'
    }
  ],
  lookalike_warning: '工业点阵喷码极易模糊，特别是 0 与 O、1 与 I、2 与 Z、8 与 B，请在明亮光线下多角度确认。',
  trace_hint: '中国大陆销售的合规婴幼儿配方乳粉均具备“国食注字”注册号及罐底可追溯二维码，建议配合扫码核验。'
};

/**
 * 根据所选品牌获取对应的专属喷码图文指引
 */
export function getBatchGuideForBrand(brandId?: string | null): BatchGuideInfo {
  if (!brandId) return DEFAULT_BATCH_GUIDE;
  const guide = BRAND_BATCH_GUIDES[brandId];
  return guide || DEFAULT_BATCH_GUIDE;
}
