# 版本快照备份说明：v1.0 (Cloudflare 双入口基线版)

- **备份时间**：2026-11-07
- **备份目录**：`/backups/v1-cloudflare-baseline/`
- **包含文件**：
  - `App.v1.tsx`（改造前完整前端交互与视图代码，5073 行）
  - `index.v1.css`（改造前完整样式表，739 行）
  - `index.v1.html`（改造前 HTML 入口）

## v1.0 核心里程碑状态
1. **Cloudflare P0–P2 全链路就绪**：
   - 跨平台存储与增量追加内核 `src/server/edgeStoreAndSync.ts`（支持 `RECALL_STORE_KV` + 内存零配置兜底）
   - Cloudflare Pages Functions 边缘路由 `functions/api/[[route]].ts` + `wrangler.toml`
   - 家里日常增量追加接口 `POST /api/admin/append-recall`（支持 `ADMIN_API_TOKEN` 鉴权与精简字段自动补全）
   - 首页动态截止日期 `computeLatestDataCutoffDate`
2. **权威数据源与品牌覆盖**：
   - 收录 23 条真实官方召回公告（含中国 SAMR/GACC、香港 CFS、美国 FDA、英国 FSA、澳洲 FSANZ、新西兰 MPI）
   - 27 大国内外主流奶粉与全年龄段乳粉品牌目录、80+ 真实 GTIN 条形码与 GS1 号段
3. **测试基线**：
   - `src/utils/matchingEngine.test.ts` 共 37 项单元测试 100% 通过（37/37 pass）。

## 一键回滚到 v1.0 的命令
如果需要随时恢复到 UI 改造前的 v1.0 界面，只需在项目根目录执行：
```bash
cp backups/v1-cloudflare-baseline/App.v1.tsx src/App.tsx && \
cp backups/v1-cloudflare-baseline/index.v1.css src/index.css && \
cp backups/v1-cloudflare-baseline/index.v1.html index.html
```
