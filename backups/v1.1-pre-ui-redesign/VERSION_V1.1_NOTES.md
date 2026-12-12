# 版本快照备份说明：V1.1

- **版本号**：V1.1
- **备份时间**：2026-11-11
- **版本标注**：**通过部分安全，性能，功能测试，待完善UI界面**
- **备份目录**：`/backups/v1.1-pre-ui-redesign/`
- **包含文件**：
  - `App.v1.1.tsx`（UI 焕新前完整前端交互与视图代码，含浅暖色无描边涉事批号胶囊、未填浅色占位符统一与无障碍修复）
  - `index.v1.1.css`（UI 焕新前完整样式表）
  - `index.v1.1.html`（含 `zh-CN`、`Noto Serif SC`、OG/Twitter Cards 与 JSON-LD 结构化数据）
  - `barcodeLookup.v1.1.ts`（含外部平台条码库升级 + 全角/零宽字符清洗）
  - `matchingEngine.v1.1.ts`（含全角/零宽字符容错与缺省参数加固）

## V1.1 核心里程碑状态
1. **安全、性能与功能测试验证（39/39 单元测试全通过）**：
   - 前端构建产物零敏感密钥泄露，Admin 增量接口升级恒定时间比对，Express 与 Cloudflare Edge 双端 `/api/ocr` 5MB 体积限制与 MIME 白名单对齐，`/api/feedback` 与 `/api/manual-submissions` URL 协议白名单校验，补齐 `X-Content-Type-Options: nosniff` 与 `Referrer-Policy` 安全响应头。
   - `vite.config.ts` 完成三包拆分（`index` / `formula-catalog` / `vendor`），核心核验引擎 1,000 次连续比对平均 4.72ms/次，条码反查引擎 0.021ms/次。
   - 支持 32 大奶粉品牌、100+ 真实条形码与 30+ GS1 国际厂商号段，支持中文输入法全角批号/条码与微信零宽字符自动归一化。
2. **待推进事项**：
   - 待完善符合母婴用户心理的移动端优先（Mobile-First）+ 网页端自适应美化界面。

## 一键回滚到 V1.1 的命令
如需随时恢复到 V1.1 版本，只需在项目根目录执行：
```bash
cp backups/v1.1-pre-ui-redesign/App.v1.1.tsx src/App.tsx && \
cp backups/v1.1-pre-ui-redesign/index.v1.1.css src/index.css && \
cp backups/v1.1-pre-ui-redesign/index.v1.1.html index.html
```
