# Cloudflare Pages 上线与家里日常增量维护指南 (`CLOUDFLARE_DEPLOY.md`)

本项目采用 **「核心内核唯一 + 双入口无损并存」** 架构：
- **本地 / AI Studio 预览环境**：使用 `server.ts`（Express + 本地 JSON 文件缓存），开箱即用。
- **Cloudflare 生产环境**：使用 `dist`（前端静态资源）+ `functions/api/[[route]].ts`（Cloudflare Pages Functions 边缘无服务接口）+ `RECALL_STORE_KV`（边缘 KV 增量数据库）。
- **未来微信/支付宝小程序**：直接复用 Cloudflare 部署后的同一套 `https://<你的域名>/api/*` 接口（已内置标准 CORS 与统一 JSON 契约，无需重写核验算法）。

---

## 一、首次部署到 Cloudflare Pages（2 种方式任选）

### 方式 A：通过 GitHub 自动构建部署（推荐，零命令行）
1. 将本仓库代码推送到你的 GitHub 仓库（单主干 `main` 即可，无需拆分分支）。
2. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) -> 左侧菜单 **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**。
3. 选择你的仓库，填写构建配置：
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. 点击 **Save and Deploy**。Cloudflare 会自动编译前端静态页面，并将 `/functions/api/[[route]].ts` 自动识别并部署为全球边缘 API 路由。

### 方式 B：在家里电脑用 Wrangler CLI 一键发布
```bash
# 1. 安装依赖并编译前端静态产物到 dist/
npm install
npm run build

# 2. 使用 Wrangler 直接部署到 Cloudflare Pages
npx wrangler pages deploy dist --project-name=baby-formula-recall-checker
```

---

## 二、绑定 Cloudflare KV 与环境变量（让增量数据永久保存）

> 💡 **为什么只用 KV 就够，不需要马上配 D1？**
> 全球及国内婴幼儿配方奶粉官方召回公告每年新增约几十条，加上 27 大品牌目录与 80+ 条码号段，总数据量不到 500KB。使用 Cloudflare KV 可以实现全球边缘节点 **<5ms 内存级读取**，且完全在 Cloudflare 免费额度内。

### 1. 创建并绑定 `RECALL_STORE_KV`
1. 在 Cloudflare Dashboard -> **Workers & Pages** -> **KV** -> 点击 **Create a namespace**，名称填：`RECALL_STORE_KV`。
2. 进入你的 Pages 项目 -> **Settings** -> **Functions** -> **KV namespace bindings** -> 点击 **Add binding**：
   - **Variable name（变量名必须严格一致）**: `RECALL_STORE_KV`
   - **KV namespace**: 选择刚刚创建的 `RECALL_STORE_KV`
3. 保存后重新触发一次部署（或在本地 `wrangler.toml` 中取消 `[[kv_namespaces]]` 注释并填入 `id`）。

### 2. 配置环境变量（Secrets）
在 Pages 项目 -> **Settings** -> **Environment variables** 中添加：
- `ADMIN_API_TOKEN`（必填，用于家里追加公告时的安全鉴权）：设置一个你自己的高强度密钥，例如 `my-home-recall-secret-2026`。
- `GEMINI_API_KEY`（可选，用于「拍罐底识别批号 / 拍条形码识别」）：填入你的 Gemini API Key。若未配置，手动输入批号、条形码数字查询和级联目录核验依然 100% 正常工作。

---

## 三、家里日常维护：如何“只追加、不全量重传”？

你不需要每次有新召回都去改代码全量发布，也不需要担心首页显示死板的过期日期。首页副标题的 **「数据截止 YYYY-MM-DD」** 会根据最新一次追加或同步的时间**自动刷新**。

### 方法 1：一键触发官方源增量巡检（自动去重追加）
你可以在家里电脑、手机快捷指令或第三方定时任务（如 cron-job.org）向线上发送一个 POST 请求，系统会自动拉取 openFDA、香港食安中心 (CFS) 并核验中国 SAMR/GACC、澳洲 FSANZ、新西兰 MPI 等基准源：

```bash
curl -X POST "https://你的域名.pages.dev/api/cron/sync" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 方法 2：家里发现新公告时，用一条命令增量追加（`POST /api/admin/append-recall`）
当你在家里看到国家市场监管总局（SAMR）、各省市抽检、香港食安中心或澳洲/新西兰发布了新的奶粉召回公告，只需发送精简字段，系统会自动：
1. 关联品牌目录（如自动识别 `飞鹤` -> `brand_feihe`、`爱他美` -> `brand_aptamil`）；
2. 生成确定性 SHA-256 内容指纹；
3. **如果是新公告**：直接追加到 KV 顶部（`INSERTED`）；
4. **如果是已有公告补充新批号**：自动合并批号并记录变更历史（`UPDATED`），绝不覆盖丢失原有数据；
5. 自动将首页「数据截止日期」推进到最新日期。

#### 单条追加示例（可直接复制在终端执行）：
```bash
curl -X POST "https://你的域名.pages.dev/api/admin/append-recall" \
  -H "Content-Type: application/json" \
  -H "X-Admin-Token: 你的_ADMIN_API_TOKEN" \
  -d '{
    "recall_id": "NZ-MPI-2026-11-DEMO",
    "product_brand": "a2",
    "product_name_zh": "澳新版 a2 白金版 1段婴儿配方奶粉 900g",
    "country_or_market": "NZ",
    "package_size": "900g",
    "formula_category_and_stage": "1段（0—6月龄）",
    "affected_batch_numbers": ["NZ20261108A", "NZ20261109B"],
    "affected_best_before_dates": ["2028-05-08"],
    "source_name": "新西兰初级产业部食品安全局 (MPI)",
    "source_url": "https://www.mpi.govt.nz/food-safety-home/food-recalls-and-complaints/recalled-food-products/",
    "recall_reason": "包装封口抽检预防性回收，仅涉上述2个批次。",
    "announcement_date": "2026-11-08"
  }'
```

#### 批量追加多条示例：
将载荷包裹在 `"records": [ { ... }, { ... } ]` 数组中即可一次请求追加多条记录。

---

## 四、后续微信 / 支付宝小程序接入说明

所有边缘接口均已配置标准跨域头（`Access-Control-Allow-Origin: *`）：
- **条形码扫码瞬时识别**：小程序调用 `wx.scanCode` / `my.scan` 拿到 EAN-13/UPC 条码字符串后，直接请求 `GET https://你的域名.pages.dev/api/barcode/lookup?code=6922711021811` 即可秒级锁定品牌、版本、系列与段位。
- **批次召回核验**：直接请求 `POST https://你的域名.pages.dev/api/verify`，返回四态结构化结论（`FOUND_MATCH` / `POSSIBLE_MATCH` / `NO_MATCH_FOUND` / `CHECK_INCOMPLETE`）与官方白名单定心丸说明。
