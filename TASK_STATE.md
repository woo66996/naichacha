# 项目阶段任务状态与上下文锚点档案 (TASK_STATE.md)

> **用途说明**：本文件用于跨回合、跨上下文压缩（Compaction）持久化记录当前项目的版本基线、多阶段任务（Phase 1 ~ Phase N）拆分进度及独立验证（Subagent / 实机检测）状态。

---

## 一、当前项目版本基线

- **当前运行版本**：`V1.3.2 (Hero 开放式暖光舞台 + V1 经典紧凑查询/召回样式 + WebRTC 实时摄像头扫码/拍罐底双通道交互)`
- **上一归档快照**：`V1.1`（存放于 `/backups/v1.1-pre-ui-redesign/`，标注：*“通过部分安全，性能，功能测试，待完善UI界面”*）
- **最新交互优化（V1.3.2）**：
  1. **主搜索框文案精调**：占位符统一为 **`输入条码或品牌，支持拼音`**，在移动端与桌面端均清晰完整。
  2. **「扫码」与「拍罐底」调用摄像头 + 本地相册双通道（`CameraCaptureModal.tsx`）**：
     - 在 `metadata.json` 中开启 `"requestFramePermissions": ["camera"]`。
     - 点击首页 **「扫码」** 或 **「拍罐底」** 时，立即开启 WebRTC (`navigator.mediaDevices.getUserMedia`) 实时摄像头取景窗（MacBook 调用前置摄像头、手机优先调用后置摄像头，支持切换镜头、实时 `BarcodeDetector` 自动感应条码、一键抓拍帧识别），同时在底部提供 **「从相册 / 本地选图」** 副按钮与微信小程序 `wx.scanCode` 原生桥接支持。
  3. **弱化目录外手动输入品牌 & 主操作按钮文案精简**：首屏默认不显示手动品牌入口，点击「全部品牌」后以低调小字展示 `品牌没显示？ 手动输入`；主查询按钮显示 `立即查询`。

---

## 二、已完成的分阶段任务：`src/App.tsx` 模块化减负瘦身工程（全 4 阶段收官）

- **任务背景**：`src/App.tsx` 原体量达 `5,391` 行（约 242 KB），为避免吞吐过量 Context 及降低跨模块耦合风险，按 `/AGENT_RULES.md`「Smart 上下文动态分阶段 + 严禁自做自查」宪章拆分为 **4 个高内聚阶段（Phase 1 ~ Phase 4）** 渐进剥离。
- **最终成果汇总**：
  - `src/App.tsx` 由 **`5,391` 行** 瘦身至 **`1,574` 行**（累计削减 **`3,817` 行 / -70.8%**），退化为纯粹的顶层状态与路由协调器。
  - 同时清理移除 `src/components/` 下 **7 个 V1.0 历史废弃未引用组件文件**（共削减 **`3,457` 行** 死代码）。

### 阶段划分与实时状态

- **[DONE] Phase 1：剥离纯格式化字典与次级静态/独立视图（已减重 1,041 行，`src/App.tsx` 由 5,391 行降至 4,350 行）**
  - `src/utils/recallFormatters.ts`（380 行）：抽离召回公告标题字典、平实摘要字典、浅暖色涉事批号胶囊格式化函数、官方可读链接映射与四级法定定性徽章函数。
  - `src/utils/recallFormatters.test.ts`：新增独立单元测试套件（`node --test` 共 44 项测试 100% 通过）。
  - `src/components/ComplianceDisclaimerSection.tsx`（151 行）：抽离法定合规声明与国家级追溯通道组件。
  - `src/components/RecallDetailView.tsx`（293 行）：抽离「官方召回公告详情页 (`RECALL_DETAIL`)」独立视图组件。
  - `src/components/ConfirmProductView.tsx`（414 行）：抽离「产品信息确认页 (`CONFIRM`)」独立视图组件。
  - **独立验证结果**：`matchingEngine.test.ts` + `recallFormatters.test.ts` 共 44 项独立断言全绿（0 失败）；`playwright-cli` 实机浏览器检测移动端（`390×844`，`submitBottomY = 721px`）与桌面端（`1440×900`）零溢出、零报错，详情页与合规声明折叠展开完全正常。

- **[DONE] Phase 2：剥离两大独立弹窗（扫码反查 Modal + 罐底喷码图解 Modal）与核验结果页视图 (`RESULT`)（已减重 1,229 行，`src/App.tsx` 由 4,350 行进一步降至 3,121 行，累计瘦身 2,270 行）**
  - `src/utils/recallFormatters.ts` & `src/utils/recallFormatters.test.ts`：追加抽离四态判读状态配置纯函数 `getResultStatusPresentation` 及其独立单元断言（共 45 项单元断言 100% 通过）。
  - `src/components/modals/BarcodeLookupModal.tsx`（304 行）：独立封装条形码 (GTIN) 拍照/输入反查与品牌自动锁定弹窗。
  - `src/components/modals/BatchGuideModal.tsx`（160 行）：独立封装各品牌罐底喷码与保质期位置图解弹窗。
  - `src/components/VerificationResultView.tsx`（834 行）：独立封装四态召回核验结果页视图 (`RESULT`)。
  - **独立验证结果**：`matchingEngine.test.ts` + `recallFormatters.test.ts` 共 45 项独立测试全绿（0 失败）；`playwright-cli` 实机浏览器检测扫码反查弹窗、喷码图解弹窗、核验结果页四态切换全部通过，控制台 0 Error / 0 Warning。

- **[DONE] Phase 3：剥离首屏开放式 Hero 暖光舞台、已收录的召回公告列表专区、保质期日历浮层组件及清理废弃组件（再减重 544 行，`src/App.tsx` 由 3,121 行降至 2,577 行，累计瘦身 2,814 行）**
  - `src/components/HomeHeroStage.tsx`（185 行）：独立封装顶栏导航与首屏开放式暖光母婴室 Hero 舞台。
  - `src/components/ExpiryCalendarPopover.tsx`（175 行）：独立封装保质期快捷日历选择浮层。
  - `src/components/LatestRecallsSection.tsx`（274 行）：独立封装已收录的召回公告按年分组列表专区。
  - `src/utils/recallFormatters.ts` & `src/utils/recallFormatters.test.ts`：追加抽离日历网格计算纯函数 `buildCalendarMonthGrid` 及其独立单元断言。
  - 清理删除 7 个未引用的 V1.0 历史遗留组件文件（共清除 3,457 行冗余代码）。
  - **独立验证结果**：`matchingEngine.test.ts` + `recallFormatters.test.ts` 共 46 项独立单元断言 100% 通过；`playwright-cli` 实机浏览器检测移动端首屏高度、保质期日历浮层点选回填、召回公告品牌筛选切换全部通过。

- **[DONE] Phase 4（最终收官）：剥离首页核心查询主卡片（四步级联选择器 + 批号/OCR/条码智能横幅）与目录查询构造纯函数（再减重 1,003 行，`src/App.tsx` 由 2,577 行降至 1,574 行，累计瘦身 3,817 行 / -70.8%）**
  - `src/components/HomeQueryCard.tsx`（1,103 行）：独立封装首页核心查询主卡片（`#home-query-card`），涵盖双 Tab 切换、品牌搜索与条码智能识别横幅、热门/全部品牌胶囊池、目录外手动输入模式、「版本 → 系列 → 段位」渐进式级联选择器、罐底批号与拍罐底 OCR 上传、保质期输入与日历浮层挂载及主提交按钮。
  - `src/utils/recallFormatters.ts`（610 行）& `src/utils/recallFormatters.test.ts`：追加抽离目录查询输入组装纯函数 `buildQueryInputFromCatalogSelection` 及其独立单元断言。
  - **独立验证结果**：`matchingEngine.test.ts` + `recallFormatters.test.ts` 共 **47 项独立单元断言 100% 通过（0 失败）**；`playwright-cli` 实机浏览器检测移动端首屏红线（`submitBottomY = 721px < 844px`，`mobileOverflow = false`）、品牌与版本/系列级联展开（`["中国大陆版", "美国版"]`、`seriesVisible = true`）、批号输入提交跳转结果页（`POSSIBLE_MATCH`）全部通过，控制台 0 Error / 0 Warning。
