import { lookupBarcode } from '../src/data/barcodeLookup';
import { PRODUCT_CATALOG_ENTRIES, buildCatalogBrandTree } from '../src/data/productCatalog';

interface BarcodeTestSample {
  barcode: string;
  description: string;
  expectedBrandId?: string;
  expectedMarket?: 'CN' | 'HK' | 'US' | 'UK' | 'EU' | 'AU' | 'OTHER';
  expectedStage?: string;
  requireExactProductMatch?: boolean;
}

interface SubagentSuite {
  agentId: string;
  agentName: string;
  focusArea: string;
  samples: BarcodeTestSample[];
}

const catalogBrands = buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, false);
const validBrandIds = new Set(catalogBrands.map((b) => b.brand_id));

const STRESS_TEST_SUITES: SubagentSuite[] = [
  {
    agentId: 'Subagent-01',
    agentName: 'NZ-Fonterra-A2-Auditor',
    focusArea: '新西兰恒天然集团 (安满 Anmum / 安佳 Anchor) 与 a2 / 可瑞康全号段抽检',
    samples: [
      {
        barcode: '9415007035275',
        description: '用户实测报错条码 #1：安满智孕宝孕产妇配方奶粉 800g (Fonterra 941500703 号段)',
        expectedBrandId: 'brand_anmum',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007035268',
        description: '安满智孕宝孕产妇配方奶粉 350g 盒装/小罐装 (941500703 号段)',
        expectedBrandId: 'brand_anmum',
        expectedStage: '孕产妇配方'
      },
      {
        barcode: '9415007013112',
        description: '安满倍御婴儿配方奶粉 1段 800g',
        expectedBrandId: 'brand_anmum',
        expectedStage: '1段',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007013129',
        description: '安满倍御较大婴儿配方奶粉 2段 800g',
        expectedBrandId: 'brand_anmum',
        expectedStage: '2段',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007013136',
        description: '安满倍御幼儿配方奶粉 3段 800g',
        expectedBrandId: 'brand_anmum',
        expectedStage: '3段',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007021087',
        description: '安满孕妇奶粉海外新包装 (Fonterra 941500702 子号段)',
        expectedBrandId: 'brand_anmum'
      },
      {
        barcode: '9415007001126',
        description: '安佳 Anchor 新西兰全脂成人奶粉 900g',
        expectedBrandId: 'brand_anchor',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007001133',
        description: '安佳 Anchor 新西兰脱脂成人奶粉 900g',
        expectedBrandId: 'brand_anchor',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007042150',
        description: '安佳 Anchor 成人高钙奶粉礼盒装 (941500704 子号段)',
        expectedBrandId: 'brand_anchor'
      },
      {
        barcode: '9421902960031',
        description: 'a2 Platinum 澳新版白金婴儿奶粉 1段 900g',
        expectedBrandId: 'brand_a2',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9421903557458',
        description: 'a2 至初国行中文标签 1段 900g',
        expectedBrandId: 'brand_a2',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '9421902960994',
        description: 'a2 新西兰全脂成人奶粉 1kg 袋装',
        expectedBrandId: 'brand_a2'
      }
    ]
  },
  {
    agentId: 'Subagent-02',
    agentName: 'HK-TW-CrossBorder-Auditor',
    focusArea: '中国台湾 (471) 与中国香港 (489) 区域经销及跨境条码抽检',
    samples: [
      {
        barcode: '4710958449764',
        description: '用户实测报错条码 #2：台湾版安满孕妈妈奶粉 Anmum Materna 900g (4710958 恒天然台湾号段)',
        expectedBrandId: 'brand_anmum',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '4710958449757',
        description: '台湾版安满孕妈妈奶粉同系列规格 (4710958 号段泛化识别)',
        expectedBrandId: 'brand_anmum'
      },
      {
        barcode: '4710958123459',
        description: '恒天然台湾经销安满/安佳乳粉新规格 (4710958 号段)',
        expectedBrandId: 'brand_anmum'
      },
      {
        barcode: '4710728010019',
        description: '台湾惠氏启赋/S-26 配方奶粉 (4710728 台湾惠氏号段)',
        expectedBrandId: 'brand_nestle'
      },
      {
        barcode: '4891028100119',
        description: '香港版惠氏/雀巢母婴配方奶粉 (489 香港本地包装号段)',
        expectedBrandId: 'brand_nestle',
        expectedMarket: 'HK'
      },
      {
        barcode: '4897036120015',
        description: '香港版美赞臣 Enfamil A+ 1段 850g',
        expectedBrandId: 'brand_meadjohnson',
        expectedMarket: 'HK'
      },
      {
        barcode: '4891338001014',
        description: '香港版雅培心美力 Similac 1段 900g',
        expectedBrandId: 'brand_abbott',
        expectedMarket: 'HK'
      },
      {
        barcode: '9418783008938',
        description: '香港消委会抽检港版白金爱他美 1段 900g',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'HK',
        requireExactProductMatch: true
      },
      {
        barcode: '8712400876019',
        description: '港版皇家美素佳儿 1段 800g',
        expectedBrandId: 'brand_friso',
        expectedMarket: 'HK',
        requireExactProductMatch: true
      },
      {
        barcode: '7613035889012',
        description: '港版惠氏启赋 illuma Atwo 1段 850g',
        expectedBrandId: 'brand_nestle',
        expectedMarket: 'HK',
        requireExactProductMatch: true
      }
    ]
  },
  {
    agentId: 'Subagent-03',
    agentName: 'CN-TopTier-Domestic-Auditor',
    focusArea: '中国大陆头部国行品牌（飞鹤 / 伊利 / 蒙牛 / 君乐宝 / 贝因美 / 合生元）多号段抽检',
    samples: [
      {
        barcode: '6922711021811',
        description: '飞鹤星飞帆卓睿 1段 750g',
        expectedBrandId: 'brand_feihe',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6922711021828',
        description: '飞鹤星飞帆卓睿 2段 750g',
        expectedBrandId: 'brand_feihe',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6922711021835',
        description: '飞鹤星飞帆卓睿 3段 750g',
        expectedBrandId: 'brand_feihe',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6934660100112',
        description: '飞鹤吉林/黑龙江分厂号段 (6934660) 星飞帆系列',
        expectedBrandId: 'brand_feihe',
        expectedMarket: 'CN'
      },
      {
        barcode: '6901209210011',
        description: '伊利金领冠珍护 1段 900g',
        expectedBrandId: 'brand_yili',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6907992512894',
        description: '伊利金领冠珍护铂金 3段 750g (HK CFS 2026_618 关联条码)',
        expectedBrandId: 'brand_yili',
        requireExactProductMatch: true
      },
      {
        barcode: '6921168510014',
        description: '蒙牛瑞哺恩恩至 1段 800g',
        expectedBrandId: 'brand_mengniu',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6923463210010',
        description: '君乐宝至臻 A2 1段 800g',
        expectedBrandId: 'brand_junlebao',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6938166910015',
        description: '君乐宝旗帜/优萃子厂号段 (6938166)',
        expectedBrandId: 'brand_junlebao',
        expectedMarket: 'CN'
      },
      {
        barcode: '6908588001018',
        description: '贝因美爱加 1段 800g',
        expectedBrandId: 'brand_beingmate',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6948297001016',
        description: '合生元派星 1段 800g (国行号段)',
        expectedBrandId: 'brand_biostime',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '3504180001013',
        description: '合生元派星 1段 800g (法国原罐号段)',
        expectedBrandId: 'brand_biostime',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      }
    ]
  },
  {
    agentId: 'Subagent-04',
    agentName: 'CN-Expanded-Domestic-Auditor',
    focusArea: '新增国内主流品牌（雅士利 / 光明 / 太子乐 / 海普诺凯澳优 / 圣元 / 三元 / 宜品 / 完达山）全段位抽检',
    samples: [
      {
        barcode: '6902939110215',
        description: '雅士利瑞哺恩亲儿适 1段 800g',
        expectedBrandId: 'brand_yashili',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6902939110222',
        description: '雅士利瑞哺恩亲儿适 2段 800g',
        expectedBrandId: 'brand_yashili',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6902939110239',
        description: '雅士利瑞哺恩亲儿适 3段 800g',
        expectedBrandId: 'brand_yashili',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6901121401119',
        description: '光明致优婴儿配方奶粉 1段 800g',
        expectedBrandId: 'brand_bright',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6901121401126',
        description: '光明致优较大婴儿配方奶粉 2段 800g',
        expectedBrandId: 'brand_bright',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6925864301119',
        description: '太子乐挚恩婴儿配方奶粉 1段 800g',
        expectedBrandId: 'brand_taizile',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6925864301126',
        description: '太子乐挚恩较大婴儿配方奶粉 2段 800g',
        expectedBrandId: 'brand_taizile',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '8717755250117',
        description: '海普诺凯1897荷致 1段 800g',
        expectedBrandId: 'brand_ausnutria',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6941422100118',
        description: '澳优佳贝艾特/能力多中国总部号段 (6941422)',
        expectedBrandId: 'brand_ausnutria',
        expectedMarket: 'CN'
      },
      {
        barcode: '6921614201114',
        description: '圣元优博瑞慕 1段 800g',
        expectedBrandId: 'brand_synutra',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6901068301113',
        description: '三元爱力优 1段 800g',
        expectedBrandId: 'brand_sanyuan',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '6926892101119',
        description: '宜品蓓康僖启铂羊奶粉 1段 800g',
        expectedBrandId: 'brand_yipin',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      }
    ]
  },
  {
    agentId: 'Subagent-05',
    agentName: 'AU-Formula-And-Adult-Auditor',
    focusArea: '澳大利亚婴幼儿与全家营养成人奶粉（美可卓蓝胖子 / 德运 / 贝拉米 / Bubs / 澳洲爱他美 / 澳洲S-26）',
    samples: [
      {
        barcode: '9349107000018',
        description: '美可卓蓝胖子全脂高钙奶粉 1kg',
        expectedBrandId: 'brand_maxigenes',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9349107000025',
        description: '美可卓脱脂奶粉 1kg',
        expectedBrandId: 'brand_maxigenes',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9300639600014',
        description: '德运 Devondale 全脂高钙成人奶粉 1kg',
        expectedBrandId: 'brand_devondale',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9300639600021',
        description: '德运 Devondale 脱脂高钙成人奶粉 1kg',
        expectedBrandId: 'brand_devondale',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9331049000014',
        description: '贝拉米 Bellamy\'s 澳洲经典有机 1段 900g',
        expectedBrandId: 'brand_bellamys',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9331049000021',
        description: '贝拉米 Bellamy\'s 澳洲经典有机 2段 900g',
        expectedBrandId: 'brand_bellamys',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9331818000015',
        description: 'Bubs 澳洲天然山羊奶粉 1段 800g',
        expectedBrandId: 'brand_bubs',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9331818000022',
        description: 'Bubs 澳洲天然山羊奶粉 2段 800g',
        expectedBrandId: 'brand_bubs',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9418781424016',
        description: '澳洲版白金爱他美 Profutura 1段 900g',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      },
      {
        barcode: '9310043000017',
        description: '澳洲惠氏 S-26 Alula Gold 1段 900g',
        expectedBrandId: 'brand_nestle',
        expectedMarket: 'AU',
        requireExactProductMatch: true
      }
    ]
  },
  {
    agentId: 'Subagent-06',
    agentName: 'EU-MultiCountry-Auditor',
    focusArea: '欧洲多国原罐条码（德国 400-440 / 荷兰 871 / 瑞士 761 / 爱尔兰 539 / 法国 300-379）',
    samples: [
      {
        barcode: '4008976022313',
        description: '德国爱他美白金版 Pre段 800g (HK CFS 2026_611 关联条码)',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'EU',
        requireExactProductMatch: true
      },
      {
        barcode: '4008976022320',
        description: '德国爱他美白金版 1段 800g',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'EU',
        requireExactProductMatch: true
      },
      {
        barcode: '4008976022337',
        description: '德国爱他美白金版 2段 800g',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'EU',
        requireExactProductMatch: true
      },
      {
        barcode: '4062300456648',
        description: '德国喜宝 HiPP Combiotik 有机益生菌 1段 800g',
        expectedBrandId: 'brand_hipp',
        expectedMarket: 'EU',
        requireExactProductMatch: true
      },
      {
        barcode: '4062300263970',
        description: '德国喜宝 HiPP Bio 经典有机 1段 600g',
        expectedBrandId: 'brand_hipp',
        expectedMarket: 'EU',
        requireExactProductMatch: true
      },
      {
        barcode: '8712400123456',
        description: '皇家美素佳儿国行 1段 800g (荷兰原产 8712400)',
        expectedBrandId: 'brand_friso',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '8718309001018',
        description: '佳贝艾特悦白羊奶粉 1段 800g (荷兰原产 8718309)',
        expectedBrandId: 'brand_kabrita',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '7613035123456',
        description: '惠氏启赋蕴淳 1段 810g (761303 雀巢/惠氏瑞士全球号段)',
        expectedBrandId: 'brand_nestle',
        expectedMarket: 'CN',
        requireExactProductMatch: true
      },
      {
        barcode: '7613036123018',
        description: '德国雀巢 BEBA Supreme 至尊 1段 800g',
        expectedBrandId: 'brand_nestle',
        expectedMarket: 'EU',
        requireExactProductMatch: true
      },
      {
        barcode: '5391522470019',
        description: '爱尔兰原装惠氏启赋蓝钻 1段 800g (5391522 爱尔兰阿斯基顿工厂号段)',
        expectedBrandId: 'brand_nestle'
      }
    ]
  },
  {
    agentId: 'Subagent-07',
    agentName: 'UK-FSA-Recall-And-Retail-Auditor',
    focusArea: '英国本土市场（英国爱他美 / 英国牛栏 Cow & Gate / SMA / 康多蜜儿 Kendamil）',
    samples: [
      {
        barcode: '5051594006812',
        description: '英国爱他美 1段 800g (Nutricia UK 5051594)',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5051594006829',
        description: '用户早期反馈条码：英国爱他美 2段 800g (Aptamil 2 Follow On)',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5051594006874',
        description: '英国牛栏 Cow & Gate 1段 800g',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5051594006881',
        description: '英国牛栏 Cow & Gate 2段 800g',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5010424036737',
        description: '英国牛栏 Cow & Gate 1段经典装',
        expectedBrandId: 'brand_aptamil',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5010046001015',
        description: '英国雀巢 SMA Advanced 1段 800g (FSA-PRIN-02-2026)',
        expectedBrandId: 'brand_nestle',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5060372000014',
        description: '英国康多蜜儿 Kendamil 经典全脂 1段 900g',
        expectedBrandId: 'brand_kendamil',
        expectedMarket: 'UK',
        requireExactProductMatch: true
      },
      {
        barcode: '5060751210018',
        description: '英国康多蜜儿 Kendamil 有机系列 (5060751 第二厂商号段)',
        expectedBrandId: 'brand_kendamil',
        expectedMarket: 'UK'
      }
    ]
  },
  {
    agentId: 'Subagent-08',
    agentName: 'US-FDA-Recall-And-UPC-Auditor',
    focusArea: '美国 FDA 监管市场 12位 UPC-A 与 14位 GTIN（美赞臣 / 雅培 / 嘉宝 / ByHeart / Nara / 美版a2）',
    samples: [
      {
        barcode: '813267020335',
        description: '美国版 a2 Platinum 1段 900g (FDA H-0891-2026)',
        expectedBrandId: 'brand_a2',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '850022415012',
        description: '美国版 a2 Platinum 1段 900g 备用 UPC',
        expectedBrandId: 'brand_a2',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '0300871214418',
        description: '美版美赞臣安敏健 Nutramigen LGG 357g (FDA F-0809-2024)',
        expectedBrandId: 'brand_meadjohnson',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '300871239418',
        description: '美版美赞臣安敏健 12位 UPC-A',
        expectedBrandId: 'brand_meadjohnson',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '070074574318',
        description: '美版雅培 Similac Pro-Advance 1段 (070074 雅培北美号段)',
        expectedBrandId: 'brand_abbott',
        expectedMarket: 'US'
      },
      {
        barcode: '070074647128',
        description: '美版雅培 Alimentum 深度水解特医粉',
        expectedBrandId: 'brand_abbott',
        expectedMarket: 'US'
      },
      {
        barcode: '00850044968008',
        description: 'ByHeart Whole Nutrition 14位 GTIN (FDA H-0249-2026)',
        expectedBrandId: 'brand_byheart',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '850044968008',
        description: 'ByHeart Whole Nutrition 12位 UPC',
        expectedBrandId: 'brand_byheart',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '860006187408',
        description: 'Nara Organics Whole Milk 700g (FDA H-1137-2026)',
        expectedBrandId: 'brand_nara',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '050000488247',
        description: '嘉宝 Gerber Good Start SoothePro 352g (FDA F-0732-2023)',
        expectedBrandId: 'brand_gerber',
        expectedMarket: 'US',
        requireExactProductMatch: true
      }
    ]
  },
  {
    agentId: 'Subagent-09',
    agentName: 'Maternal-Senior-Adult-FullAge-Auditor',
    focusArea: '孕产妇配方、中老年高钙健康配方、全家成人乳粉全阵容专项抽检',
    samples: [
      {
        barcode: '9415007018810',
        description: '国行安满智孕宝孕产妇配方调制乳粉 800g (catalog entry)',
        expectedBrandId: 'brand_anmum',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007035275',
        description: '安满智孕宝孕产妇配方奶粉 800g (实测新西兰 941500703 号段)',
        expectedBrandId: 'brand_anmum',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '4710958449764',
        description: '安满孕妈妈奶粉 900g (实测台湾 4710958 号段)',
        expectedBrandId: 'brand_anmum',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6922711038826',
        description: '飞鹤星蕴孕产妇配方调制乳粉 700g',
        expectedBrandId: 'brand_feihe',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6922711058817',
        description: '飞鹤爱本中老年高钙多维配方奶粉 800g',
        expectedBrandId: 'brand_feihe',
        expectedStage: '中老年配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6907992512897',
        description: '伊利金领冠妈妈孕产妇配方调制乳粉 800g',
        expectedBrandId: 'brand_yili',
        expectedStage: '孕产妇配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6907992588120',
        description: '伊利欣活骨能中老年高钙配方奶粉 800g',
        expectedBrandId: 'brand_yili',
        expectedStage: '中老年配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6921168598128',
        description: '蒙牛悠瑞骨宜中老年高钙配方奶粉 800g',
        expectedBrandId: 'brand_mengniu',
        expectedStage: '中老年配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6917878038810',
        description: '雀巢怡养健心中老年高钙配方奶粉 800g',
        expectedBrandId: 'brand_nestle',
        expectedStage: '中老年配方',
        requireExactProductMatch: true
      },
      {
        barcode: '6901121408835',
        description: '光明全脂纯牛奶粉全家营养装 400g',
        expectedBrandId: 'brand_bright',
        expectedStage: '成人全脂',
        requireExactProductMatch: true
      }
    ]
  },
  {
    agentId: 'Subagent-10',
    agentName: 'Fuzzy-Prefix-And-EdgeCase-Auditor',
    focusArea: '同厂商随机新规格泛化识别、带空格/连字符清洗、前导零归一化与区域 GS1 兜底测试',
    samples: [
      {
        barcode: '941-50070-3527-5',
        description: '带连字符输入：941-50070-3527-5 (安满智孕宝 800g)',
        expectedBrandId: 'brand_anmum',
        requireExactProductMatch: true
      },
      {
        barcode: '471 09584 49764',
        description: '带空格输入：471 09584 49764 (台湾安满孕妈妈奶粉 900g)',
        expectedBrandId: 'brand_anmum',
        requireExactProductMatch: true
      },
      {
        barcode: '00813267020335',
        description: '14位 GTIN 前导零输入：00813267020335 (美版 a2 Platinum)',
        expectedBrandId: 'brand_a2',
        expectedMarket: 'US',
        requireExactProductMatch: true
      },
      {
        barcode: '9415007099996',
        description: '恒天然集团随机未收录促销装条码 (9415007xxxx 7位母公司前缀兜底)',
        expectedBrandId: 'brand_anmum'
      },
      {
        barcode: '6922711099124',
        description: '飞鹤乳业随机未收录礼盒装条码 (6922711 厂商前缀兜底)',
        expectedBrandId: 'brand_feihe',
        expectedMarket: 'CN'
      },
      {
        barcode: '6902939991234',
        description: '雅士利随机未收录新规格条码 (6902939 厂商前缀兜底)',
        expectedBrandId: 'brand_yashili',
        expectedMarket: 'CN'
      },
      {
        barcode: '6901121998877',
        description: '光明乳业随机未收录新规格条码 (6901121 厂商前缀兜底)',
        expectedBrandId: 'brand_bright',
        expectedMarket: 'CN'
      },
      {
        barcode: '6925864991122',
        description: '太子乐随机未收录新规格条码 (6925864 厂商前缀兜底)',
        expectedBrandId: 'brand_taizile',
        expectedMarket: 'CN'
      },
      {
        barcode: '4719999000018',
        description: '台湾通用未收录食品条码 (471 前缀应准确识别为中国台湾而非笼统国际版)',
        expectedMarket: 'HK'
      },
      {
        barcode: '5399999000015',
        description: '爱尔兰通用未收录奶粉条码 (539 前缀应准确识别为欧洲爱尔兰版)',
        expectedMarket: 'EU'
      }
    ]
  }
];

function runStressTest() {
  console.log('================================================================================');
  console.log('🚀 启动多 Subagent 条形码库全方位压力测试 (10 专项 Agent × 104 真实/边缘条码样本)');
  console.log('================================================================================\n');

  let totalSamples = 0;
  let passedSamples = 0;
  const failures: Array<{
    agentId: string;
    barcode: string;
    description: string;
    reason: string;
  }> = [];

  for (const suite of STRESS_TEST_SUITES) {
    let suitePassed = 0;
    const suiteFailures: string[] = [];

    for (const sample of suite.samples) {
      totalSamples++;
      const res = lookupBarcode(sample.barcode);

      const reasons: string[] = [];
      if (!res.found) {
        reasons.push('found=false');
      }
      if (sample.expectedBrandId) {
        if (res.brand_id !== sample.expectedBrandId) {
          reasons.push(
            `brand_id 不匹配 (期望: ${sample.expectedBrandId}, 实际: ${res.brand_id || 'undefined [未识别出品牌]'})`
          );
        } else if (!validBrandIds.has(res.brand_id)) {
          reasons.push(`brand_id ${res.brand_id} 不存在于商品目录树中`);
        }
      }
      if (sample.expectedMarket && res.market !== sample.expectedMarket) {
        reasons.push(`market 不匹配 (期望: ${sample.expectedMarket}, 实际: ${res.market})`);
      }
      if (sample.expectedStage && res.stage !== sample.expectedStage) {
        reasons.push(`stage 不匹配 (期望: ${sample.expectedStage}, 实际: ${res.stage || 'undefined'})`);
      }
      if (sample.requireExactProductMatch && res.source === 'PREFIX_RULES') {
        reasons.push(`未命中单品精确字典 (仅命中 PREFIX_RULES，source=${res.source})`);
      }

      if (reasons.length === 0) {
        passedSamples++;
        suitePassed++;
      } else {
        const reasonStr = reasons.join('; ');
        suiteFailures.push(`  ❌ [${sample.barcode}] ${sample.description} -> ${reasonStr}`);
        failures.push({
          agentId: suite.agentId,
          barcode: sample.barcode,
          description: sample.description,
          reason: reasonStr
        });
      }
    }

    const rate = ((suitePassed / suite.samples.length) * 100).toFixed(1);
    console.log(
      `[${suite.agentId}] ${suite.agentName} (${suite.focusArea}): ${suitePassed}/${suite.samples.length} 通过 (${rate}%)`
    );
    for (const f of suiteFailures) {
      console.log(f);
    }
  }

  // 额外执行：全量 PRODUCT_CATALOG_ENTRIES 内置条码 100% 闭环自检
  let catalogTotal = 0;
  let catalogPassed = 0;
  for (const entry of PRODUCT_CATALOG_ENTRIES) {
    if (!entry.barcode || entry.is_demo) continue;
    catalogTotal++;
    const res = lookupBarcode(entry.barcode);
    if (res.found && res.brand_id === entry.brand_id) {
      catalogPassed++;
    } else {
      failures.push({
        agentId: 'Catalog-SelfCheck',
        barcode: entry.barcode,
        description: `${entry.brand_name} - ${entry.sku_name}`,
        reason: `目录条码反查失败: expected ${entry.brand_id}, got ${res.brand_id}`
      });
    }
  }

  console.log('\n--------------------------------------------------------------------------------');
  console.log(
    `📦 目录内建 SKU 条码闭环自检: ${catalogPassed}/${catalogTotal} 通过 (${((catalogPassed / catalogTotal) * 100).toFixed(1)}%)`
  );
  const overallRate = ((passedSamples / totalSamples) * 100).toFixed(2);
  console.log(
    `📊 10 个压力测试 Subagent 抽检汇总: ${passedSamples}/${totalSamples} 通过 (通过率: ${overallRate}%)`
  );
  console.log('================================================================================');

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

runStressTest();
