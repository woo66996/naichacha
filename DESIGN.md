# DESIGN.md — Impeccable 设计规范与 UI-P0 诊断报告

## 一、美学方向：温润医疗级母婴安心风 (Warm Clinical Maternal Trust)

结合 `impeccable.style` 反 AI 模板感（Anti-Slop）原则与 `frontend-design` 规范，确立本项目的核心视觉语言：
- **领域参考基准**：瑞士医学检验报告单（Swiss Clinical Laboratory Report）+ 高定母婴编辑出版物（Editorial Broadsheet）。
- **核心设计哲学**：用**留白、清晰的字重对比、等宽对齐数字（Tabular Monospace）和精细的 1px 细线网格**取代目前页面中泛滥的圆角胶囊（Pills）与碎块化边框。

---

## 二、色彩、字体与空间令牌 (60-30-10 & Typography)

### 1. 60-30-10 色彩配比
- **60% 主画布（Dominant Neutral Canvas）**：
  - 温润羊皮暖白 `#FAF8F4`（降低手机屏幕刺眼眩光，传递温和安心感）
- **30% 结构表面与分割线（Structural Surfaces）**：
  - 纯净检验卡表面 `#FFFFFF`，次级下沉工作区 `#F4F1EA`
  - 精细暖灰分割线 `#E5E0D5`（严禁使用 `border-l-4` 粗左边框，严禁卡片套卡片超过 1 层阴影）
- **10% 语义强调色（Semantic & Action Budget）**：
  - **主操作色（Primary Clinical Teal）**：深医疗松石绿 `#174E43`（沉稳、权威、可信赖）
  - **四态核验结论色（必须搭配明确图标与文字标签，绝不仅靠颜色表达状态）**：
    - `FOUND_MATCH`（命中召回）：深绯红 `#B42318` / 底色 `#FEF3F2` / 描边 `#FECDCA`
    - `POSSIBLE_MATCH`（需人工核对）：琥珀金 `#B54708` / 底色 `#FFFAEB` / 描边 `#FEDF89`
    - `NO_MATCH_FOUND`（未发现匹配）：鼠尾草绿 `#166534` / 底色 `#F0FDF4` / 描边 `#BBF7D0`
    - `CHECK_INCOMPLETE`（信息不足）：岩灰 `#475467` / 底色 `#F8FAFC` / 描边 `#E2E8F0`

### 2. 2+1 字体排印体系 (`typeset`)
- **标题与品牌（Display）**：`'Plus Jakarta Sans'`, `'PingFang SC'`, `'Noto Sans SC'`（紧凑字距 `-0.02em`，行高 `1.25`，强制 `text-wrap: balance` 杜绝孤字行）。
- **正文阅读（Body）**：`'DM Sans'`, `'PingFang SC'`, `'Noto Sans SC'`（字号 `14px–15px`，行高 `1.65`，每行宽度控制在 `65ch` 以内）。
- **批号 / 条形码 / 日期 / 统计数字（Data & Telemetry）**：`'JetBrains Mono'`, `ui-monospace` + 强制 `font-variant-numeric: tabular-nums`，让罐底批号中的 `0` 与 `O`、`1` 与 `I`、`2` 与 `Z` 一目了然。

### 3. 去胶囊化与元数据纪律 (`quieter` & Zero-Pill Discipline)
- **静态元数据禁止套胶囊**：公告列表中的发布日期、国家/地区、监管机构名称，统一改为**无边框纯文本 + `·` 分隔符**（例如：`2026-01-21 · 澳新食品标准局 (FSANZ) · 澳大利亚 · 特医配方`），仅保留最多 1 个法定风险级别标识。
- **交互式选择器矩阵化**：将原本散落一地的圆角小胶囊（`.spec-chip`），升级为**规整的网格选择磁贴（Grid Tiles）与分段控制器（Segmented Controls）**，触控高度统一 $\ge 40\text{px}$（移动端 $\ge 44\text{px}$）。

---

## 三、Impeccable `critique`：当前 v1.0 界面 P0–P2 缺陷诊断清单

对照 Nielsen 可用性原则与 `impeccable` 反模式规则，当前 `src/App.tsx` 存在以下核心视觉痛点：

| 优先级 | 缺陷定位 | Impeccable 诊断分类 | 改造方案（将在 UI-P1 / UI-P2 落地） |
| :--- | :--- | :--- | :--- |
| **P0** | **首屏缺少顶部导航契约，视觉锚点松散** | `distill` / `layout` | 增加符合 3-Zone Top Bar Contract 的极简实验室风顶栏（品牌标识 · 核心区块锚点与官方源状态 · 扫码快捷入口），桌面端容器拓宽至舒适的 `960px` 双栏/宽幅节奏，告别 720px “窄条孤岛感”。 |
| **P0** | **「品牌 / 版本 / 系列 / 段位」四层全部使用同款圆角胶囊，视觉疲劳** | `quieter` / `Zero-Pill` | 品牌选择升级为**整齐的网格磁贴（Brand Grid Pills -> Structured Brand Matrix）**；版本与段位升级为**分段控制器（Segmented Bar）**，层级区分瞬间清晰。 |
| **P1** | **罐底批号与保质期输入区显得单薄，拍照/扫码入口不够直观** | `polish` / `affordance` | 将「罐底批号 + 保质期 + 拍罐底 OCR」整合为带有**实验室仪表框质感的核心核验舱（Verification Console）**，并在罐底喷码指引弹窗中嵌入 Google Nano Banana 生成的高清罐底喷码与条码对位视觉图。 |
| **P1** | **核验结果页（Result Page）像普通网页提示框，缺乏权威报告感** | `typeset` / `structure` | 重构为**「瑞士医疗检验报告单（Clinical Verification Report）」**样式：顶部结论印章抬头 + **【您的输入 vs 官方召回基准】左右双栏等宽对照表** + 独立白名单定心丸模块。 |
| **P2** | **召回公告列表每行堆叠了过多彩色小标签（市场Tag + 法定定性Tag + 范围Tag + 批号盒）** | `quieter` / `Zero-Pill` | 执行静态元数据去胶囊化：顶部用干净的 `MM-DD · 监管局 · 销售市场` 文本引导，标题突出，涉事批号采用清爽的等宽代码带展示。 |
