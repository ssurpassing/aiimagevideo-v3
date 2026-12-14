# AIImageVideo V3 — Complete Project Handoff & Architecture Guide

> **Repository**: `https://github.com/ssurpassing/aiimagevideo-v3` (`main`)
> **Production**: https://aiimagevideo.io on Tencent Cloud, via Cloudflare. The www host redirects to the apex.
> **Preview hostname**: v3.aiimagevideo.io shares the production app and database. Browser pages redirect to the apex. Do not use it as an isolated test environment.
> **Local Credentials (Gitignored)**: See `deploy/LOCAL_SECRETS.md` on the local workstation.

---

## 1. Current Project Progress & Status

### 2026-12-14 AI 自动审核与发布

- 每次 refreshResearch 保存快照后，按版本哈希将新增 SEO 内容和未人工编辑的 research-* CC0 草稿交给后台文本模型分批审核。设计订阅只用于匹配原创配方，同一配方按提示词去重，使用本地 CC0 参考图和其来源。模型审文本和来源元数据，不核验图片像素。没有额外付费生成流程。
- 只采取结构化明确通过的决定。无效、漏项、超时和服务错误不发布，后续扫描重试。未通过保留，已撤回不重发。后台 /admin?view=seo 提供逐项结果、原因、上线链接和撤回。控制记录为 editor:* 和 editorialRun，历史为 v3_ops_event 的 editorial 与 audit。
- 4 个新专题从审核通过的快照生成，加入 /use-cases 和 sitemap。已有 4 个专题只加英文示例，/ai-product-video-generator 沿用原 HTML 与链接，在服务端插入转义后的批准内容。未更改 DNS、支付或域名。自动审核部分取代下方原有人工发布路径。
- 本地类型检查及 52 项测试通过。

### 2026-12-14 设计采集、Explore 商业素材与 SEO 监测

- 沿用服务器每日 /api/cron/harvest-playbooks 的 GET/POST 排程。after 独立执行 refreshResearch，防重入锁 5 分钟。仅运行研究可向同一个已鉴权端点 POST {"researchOnly":true}，不触发 GitHub、Serper 或付费补图。研究快照在 v3_ops_control 的 research 和 researchMaps，历史变化在 v3_ops_event 的 research 事件。失败时保留该来源的最近成功基线。
- 设计索引来自 Packaging of the World、The Dieline、designboom、Colossal 的公开 RSS，保留来源标题和链接，按主题匹配站内提示词。后台可转为私有草稿。Poly Haven、ambientCG、Cleveland Museum of Art 每日各轮询一个开放素材候选，校验来源并用 R2 持久化预览，按来源去重。新采集内容不自动公开，模板管理员负责审核。Openverse 待复核素材不接入。
- Explore 新增 product-photo、commercial-ad、packaging、material-background，首批 12 个已审核 CC0 素材及自写模板见 src/lib/kb/commercial.ts。参考图具名标注，文件在 public/playbooks/cc0。所有权说明见 [Poly Haven](https://polyhaven.com/license)、[ambientCG](https://docs.ambientcg.com/license/)、[CMA](https://www.clevelandart.org/open-access)。
- /admin?view=seo 监测 5 家竞品的 9 份地图，以目标主题和默认语言路径为限。首次成功采集为基准。按 9 组买家意图生成英文 Markdown 文案草稿，区分已有场景与候选页面，未发布。运营日报只接收固定关键词与聚合数据。按时段首个 view 分组，生成及首付按账号去重，所有渠道，非关键词排名或因果归因。保留原 briefOpen 独立统计。
- 本地类型检查与 48 项自动化测试通过。首次扫描五家站点命中 255 个相关网址，形成 9 份草稿。Poly Haven 兼容 Diffuse、Albedo 及独立颜色层。部署需同步 public/playbooks/cc0 目录并在镜像构建前确认文件完整。

### 2026-12-14 明确需求的提示词整理

- 方案模式识别独立、明确的单件创作描述后，在服务端按句分行，保留语言、数字、限制和引号内文案。沿用附件及模型参数归一化，直接返回一张可编辑的提示词卡，不请求文本模型、检索或付费生成。按钮显示实际参数对应的积分。
- 问答、调研、多方案、分镜、模板和选卡精修继续交给 Agent。识别为启发式，未匹配的描述保留常规流程。原提示词直发与直接生成不变。
- 本地模拟聊天流验证游艇案例，桌面和移动浏览器均验证了编辑后点击才提交新提示词。未发真实付费请求。

### 2026-12-14 单条广告成片与方案确认

- 复查游艇广告案例，实际仅检索、报价和发布三张卡，没有提交生成。旧消息未记录 workflowMode，不能反推用户当时的选择。
- 对识别出的单件需求，策划模式合并误拆的卡片并明确未生成，直接模式不发布方案板，所选模型、画幅或报价不匹配时先澄清。只有生成接口受理后才回复已提交。保留主动要求多方案及纯讨论的流程。
- 用模拟模型、数据库和媒体服务跑通聊天流，模拟三卡返回得到一张 9:16 游艇视频卡，直接模式仅一次模拟提交。未重跑历史订单。

### 2026-12-14 直接生成可选原提示词直发

- Studio 首屏和画板侧栏共用开关，默认关闭。开启后输入框仅提交当前提示词（去首尾空白）、所选模型参数及附件角色，复用作品卡的 /api/generate 和 direct- 任务恢复，不调用 /api/chat，不附带聊天上下文。文本 Agent 的判断也会跳过，媒体服务校验和上游审核照常执行。拒绝后不会自动切换路径。
- 回车换行，点击标价按钮才提交。切到策划、精修、新建或加载画板时关闭。游客登录只恢复草稿，不自动发起任务。
- 本地 Chromium 模拟登录和接口响应，验证桌面 Flux 3 Klein、移动 Veo 3.1 Lite 的多行问句、参考图、比例、报价、开关复位和恢复对话，未付费生成。

### 2026-12-14 真人素材与色情创作分开处理
- 站点额外内容要求聚焦色情创作意图。姓名、真人、拥抱、亲吻、泳装、内衣目录、舞台姿势本身不作为拒绝依据，不推测上游会拒绝。上游服务自身的限制继续生效。
- 文本阶段使用 Agent 上下文指引，不加用户输入关键词黑名单或额外付费审核。生成服务明确不支持真人参考时，前台及后台创作详情分别展示模型素材限制，和色情审核区分。
- 类型检查与 41 项测试通过。诊断测试使用模拟返回，无付费生成。

### 2026-12-14 创作对话判断与审核诊断
- src/lib/ai/creative-review.ts 提供创意总监的语境判断指引。对普通时尚、舞台、运动、虚构成年人日常情感和否定描述等按完整需求判断。关键事实不明确才追问，用户澄清后重评。保留必要限制及上游审核。
- 文本服务明确报告内容过滤时，空回复不再进入默认画板回退。管理员创作详情区分文本服务过滤、疑似文本模型拒答、生成服务审核错误。历史自然语言标签仅为中英文回复的启发式提示，不参与实际拦截。诊断标记不随工作室会话回放。
- 生成错误分类改用具体服务信号，普通权限、配额和技术错误不再因单独出现 policy 等词被归到审核。审核提示区优先编辑，不自动重试。账务与退款逻辑不变。
- 本地类型检查与 40 项测试通过。未重放用户私人提示词，未触发付费生成。文本模型实际误判率仍需上线后人工抽查。

### 2026-12-13 商业客户 SEO 第二轮
- 新增护肤品和珠宝摄影两个场景，消费电子沿用 3d-hardware-product-renders。首页、场景目录和站点地图提供入口。精华液和耳机展示站内已有案例，戒指为自绘 SVG 构图示意。
- 三个行业各有图片和短视频两份可编辑的多语言需求。使用 /studio?brief=... 和可选 shot=motion。视频方案要求提供起始图片，进入页面不会创建付费任务。登录后保留方案。
- 后台 SEO 使用原有首次场景统计，按图片和视频分六行展示。事件对象末尾的 /motion 只标识视频方案，不是落地页。统计覆盖全部渠道，同一浏览器会话只计入期间内首次进入的方案。增长分析会识别该标识。
- 类型检查和 38 项测试通过。后续按实际生成与首付观察两个入口，同一任务不另建竞争页面。

### 2026-12-13 商业客户 SEO 第一轮
- 新增 Amazon 商品图片与 Shopify 摄影，进入场景目录、首页底部、sitemap。调整商品广告页及六个静态页。旧页再次导出由 scripts/legacy/commercial.py 合并定向入口。案例图片为构图参考。
- /studio?brief= 使用 src/lib/seo/workflows.ts 白名单，预置可编辑需求与在售模型，不自动发送。原 mission 自动策划逻辑不变。
- 管理后台 SEO 页统计所选期间会话首次打开的商业需求、上传和提交。完成生成及首笔 V3 已支付订单按账号在该期间首次进入后计数，关联而非因果，不区分自然和其他渠道。浏览器禁用跟踪、跨设备和跨会话登录可能导致漏记。无新增数据库表。
- 增长分析使用近 30 天汇总提出可验证实验，不自动发布。搜索词数据参考 [关键词与页面规划](SEO_CUSTOMER_KEYWORDS_2026-12-13.md)。Google 服务账号读取仍返回 403。本次未新增付费采集与生成。
- 类型检查与 37 项测试通过，含旧页可达性、六语言需求模板、统计去重与管理员排除。

### 2026-12-13 首页展示改造
- 手机首屏改为创作框与三张可点击的案例图，桌面左右分栏。示例按钮仅填入可编辑的需求。作品详情保留拆解与复用入口。
- 精选区从已发布且有封面的模板里优先选不同分类，支持远程封面，筛选项跟随实际数据。手机双列展示。六种语言同步更新。
- 本地浏览器 375×812 英文首张作品起点从约 1449px 提前到 414px。三个示例详情页均验证返回 200。

### 2026-12-13 移动端改造（本地验证记录）
- Studio 作品卡支持手机按原比例查看、展开参数核价、全屏切图、下载和继续调整。继续调整会带回选中的作品、模型与兼容比例，聊天支持回到最新消息。新增文案覆盖六种语言。
- 用临时样例在 320×640 和 360×740 验证了预览切图、选图回聊及单卡改分辨率核价，样例已移除。类型检查与 36 项测试通过。未做真机手势测试或付费生成。

- 调整首页标题换行、导航、定价首屏和模板搜索筛选区。Studio 缩短首屏，手机聊天与画布共享扣除切换栏后的高度，讨论时显示聊天，短屏聚焦输入时收起参数栏。模型面板仅在大屏精确指针设备上自动聚焦搜索。
- 本地浏览器抽测 320、360、390 像素手机宽度、768 像素平板及 1280 像素桌面分栏。临时对话样例验证 375×400 可用视口中回复和发送按钮可见。未触发付费任务。仍需 iOS Safari、Android 真机软键盘和登录后真实画板验证。

### 2026-12-13 生产交接（截至 `a31137a`）

这里记录本次发布批次。数量为当日快照，后续以模型目录、线上 Sitemap 和后台数据为准。以下提交可用 `git show <提交号>` 追溯。

| 模块 | 交付范围与验证边界 | 相关提交 |
| --- | --- | --- |
| 计费与留存 | 老订阅续费沿用原价和额度。普通、购买过积分包的非会员、有效会员的视频分别保留 3、7、30 天。积分包的积分永久有效。旧站付费权益须按实际付款核对，赠送积分不迁移。 | `9925909`、`6898c3f` |
| 旧站与域名 | 新站接管首页。旧站保留静态引流页，创作按钮跳转 Studio，静态页面不依赖旧数据库。保留原网址和新站路由优先级，停用旧服务前单独确认回滚及账单。 | `8170dff`、`2b8cc3c`、`78fef31` |
| 模型与 Studio | 调整 Kie 请求参数、报价、扣费和 Seedance 路由。沿用原对话框讨论需求或执行创作。新增需求梳理、生成报价、查找本人素材、视频抽帧和拼接工具，见 `src/lib/ai/studio-tools.ts`。 | `5c02ece`、`a5f61f9`、`683e042` |
| 管理端 | 中英文切换、稳定性监控、用户分页与登录记录、筛选导出、创作对话与实际提示词审计、群体画像、意图统计和 AI 运营报告。修复空报告与输出预算。 | `f9da753`、`4115c76`、`f7e4d0c`、`892758b`、`683e042`、`04e4019` |
| 模板采集 | GitHub 多源 Markdown 和 JSON。可转存的图片优先存原文件与 WebP 预览，保留署名，支持视频取帧。缺图任务使用 Flux 3 Klein，按北京时间每天最多 100 张。浏览器加载失败显示标题卡。 | `7a53fc0`、`683e042`、`c039336`、`f4ba936` |
| 搜索与流量报表 | 后台 SEO 面板、只读签名认证和每日数据刷新已部署。两个 Google 资源授权均未完成，详见下文。 | `a31137a` |

#### 线上检查与待办

- 封面回填了 6 张 GitHub 附件和 3 张经核对的 Pixexid 作品。R2 原文件与来源逐字节一致。浏览器滚动实测 73 张图片和 27 张视频封面全部加载。其余来源仍可能使用外链。本轮临时生成的 4 张示意图已由源图替换，花费约 0.032 美元。
- [Sitemap](https://aiimagevideo.io/sitemap.xml) 当日有 614 个独立网址。旧站 471 个，新站 143 个（5 个主页面、30 个模型、8 个场景、100 个模板）。新版全部返回 HTTP 200，HTML 未见 noindex。Search Console 当时显示已编入索引 328 页，统计范围为对应站点资源。
- 待修复：首页、定价、模板列表缺 canonical。模板 Sitemap 查询有 2,000 条上限，部分 lastModified 使用请求时间。
- 2026-12-13 已在 Search Console 重新提交 https://aiimagevideo.io/sitemap.xml ，Google 确认提交成功。提交后列表仍显示上次读取为 12 月 8 日、发现 420 页，待核对下次读取结果。
- 现有模板支持后台新建、编辑和发布。通用 SEO 文件批量导入、Agent 自主新建和维护落地页、版本回滚、前端 GA4 全链路埋点及转化归因仍属规划。报表 API 接通也不能证明新站访客事件已发送。
- 发布验证：`a31137a` 类型检查、29 项测试和 GitHub CI 通过，生产首页 HTTP 200。未因此批次验证所有付费模型和真实扣款。

#### Google 只读报表接续步骤

1. 已启用 Google Search Console API 和 Google Analytics Data API。专用项目 `aiimagevideo-seo`，服务账号 `seo-reader@aiimagevideo-seo.iam.gserviceaccount.com`，无项目管理角色。生产配置项为 `OPS_GOOGLE_READER`、`OPS_GOOGLE_KEY_ID`、`OPS_GSC_SITE`、`OPS_GA4_PROPERTY`。Compose 将服务器 `deploy/.env.google` 只读挂载到 `/run/aiiv-google`。私钥仅留服务器。当前公钥证书于 2027-12-13 到期，提前轮换并验证新签名。
2. 最近复测：Google 令牌签发成功，但 [Search Console 用户管理](https://search.google.com/search-console/users?resource_id=https%3A%2F%2Faiimagevideo.io%2F) 提示找不到邮箱，[GA4](https://analytics.google.com/analytics/web/#/p547711896) 提示邮箱没有对应账号。服务器未读到报表。同步延迟是待验证原因。后台定期刷新数据，无法自动完成 Google 侧用户授权。
3. 重试前先检查已有权限。使用分别拥有对应资源权限的 Google 账号，为同一服务账号添加上述 URL 前缀资源的“受限”权限和 GA4 媒体资源 `547711896` 的“查看者”权限，勾选无费用、无收入指标，关闭通知。不得扩大到整个 Analytics 账号。网站数据流衡量 ID 为 `G-3CM7E28KCD`。
4. 验收时检查 `src/lib/ops/search-console.ts` 两个刷新函数的实际结果、`v3_ops_control` 中 `gsc` 与 `ga4` 的日期与行数，以及后台 SEO 面板。两者分别取截至三天前和昨天的 28 天内前 25 个页面，显示点击与展示、活跃用户与浏览量。区分接口失败和成功返回零行。通过后更新本节。

### ✅ Completed & Live on `https://aiimagevideo.io`
- **Spatial AI Creative Director Studio (`/studio`)**
  - Dual workflow mode: **`⚡ Direct Generate`** (1-click skip-planning render) vs **`✨ AI Creative Plan`** (web research + playbook RAG + 1–4 tailored concept cards).
  - Strict card-count adherence (1–4 cards with adaptive 1/2/3-col grid) and strict real-URL subject fidelity (reads target URL via `analyze_webpage`).
  - Built-in Serper live web search, Google image search, webpage analyzer, and daily-harvested Playbook RAG.
  - Reference image upload (magic-byte validated JPEG/PNG/WebP/GIF) with 7 explicit purpose roles (`subject`, `character`, `style`, `composition`, `logo`, `first_frame`, `last_frame`) and model compatibility hints.
  - Per-project isolation (`sessionId`), unsent draft persistence, same-tab active-board resume, and full PostgreSQL task state recovery (`pending`/`processing`/`completed`/`failed`) when navigating away and returning.
  - Card version history (`V1/V2/V3`) + interactive Before/After drag-slider comparison (`VersionCompareModal.tsx`).
  - Contextual AI Next-Step action chips per finished image/video + Image-to-Video conversion assistant.
  - Friendly localized error recovery card (explicit auto-refund badge, `Retry`, and 2 instant 1-click switch-model-and-render fallback chips).
  - User-configurable default Image & Video models (`☆ 设为默认` persisted in `localStorage` + respected by `/api/chat`).
- **Multi-Scene Video Continuity & Free FFmpeg Stitcher**
  - Alpine Docker container ships with **`ffmpeg 9.1` & `ffprobe 9.1`**.
  - **Last-Frame Handoff (`POST /api/videos/extract-frame`)**: Extracts exact final JPG frame from any video, uploads to R2, and pins it as `first_frame` for Scene 2 continuity (triggered automatically on `延续下一个镜头` or 1-click `取尾帧续拍`).
  - **Free Multi-Clip Stitcher (`POST /api/videos/stitch` + `VideoStitchModal.tsx`)**: Combine 2–8 video clips from the current board and `/assets`, reorder, choose `Hard Cut (0ms)` or `Crossfade (0.4s)`, auto-normalize resolution/30fps/48kHz audio (synthesizes silent track if missing), save with tiered retention to R2 & `ai_task` (`costCredits: 0`, `model: 'ffmpeg-stitch'`).
- **Live Flagship Kie.ai Models + Webhook Engine**
  - Image models, e.g. (`Nano Banana 3`, `Nano Banana 2.1`, `Nano Banana Pro`, `Seedream 5.5`, `GPT Image 2.6 Flare/Eco`, `Kling Image 4.0`, `Flux 3 Klein`, `Flux Kontext Pro`, `Grok Image 2.0`, `Qwen Image 3.0 Pro`, `Ideogram V3`, `Recraft Remove BG`, `Topaz 4K Upscale`).
  - Video models, e.g. (`Veo 3.1 Lite`, `HappyWan`, `Kling 4.0 Reference/Keyframe`, `Kling O3 Omni`, `Gemini Omni 1.2 Flash`, `Wan 3.0 Video`, `MiniMax H3`, `Grok Video 1.5`, `LTX 2.5 Fast`, `Seedance 1.0 Pro Fast`, `PixVerse V6 Max`).
  - Single-source-of-truth parameter normalization & pricing (`normalizeMediaParams()` in `src/lib/ai/model-catalog.ts`).
  - HMAC-signed Kie.ai `callBackUrl` (`/api/webhooks/kie`) + atomic status locking + R2 mirroring for images and tiered video retention (128 MiB per generated video) + automatic refund on failure.
- **Assets Library (`/assets`) & Background Task Center (`TaskCenterBell.tsx`)**
  - Date-grouped gallery (`All / Image / Video / Favorites / References`), search, batch download, video stitcher entry, and 1-click last-frame next-shot launch.
  - Live `TopNav` credit balance refresh via `aiiv:credits-updated` event.
- **Pricing, Subscriptions & One-Time Credit Packs (`/pricing`, `/settings/billing`)**
  - Clean Monthly / Yearly (`买10送2 · 省17%`) subscription toggle (`$15 / $49 / $99` monthly; `$150 / $490 / $990` yearly).
  - 3 One-Time Never-Expiring Credit Top-Up Packs (`$15 / 800cr`, `$39 / 2,200cr`, `$99 / 6,000cr`) via Stripe `mode: 'payment'`.
  - Transparent Popular Model Credit Reference bar on `/pricing`.
  - Atomic FIFO credit consumption (`pg_advisory_xact_lock`, expiring subscription grants consumed before permanent top-up packs).
  - Idempotent Stripe webhook handling (`checkout.session.completed` + `invoice.payment_succeeded` supporting both v2025+ and legacy `invoice.subscription` payloads for grandfathered subscribers).
- **Programmatic SEO Suite**
  - `/models` & `/models/[slug]` (model pages with `SoftwareApplication` + `FAQPage` + `BreadcrumbList` JSON-LD).
  - `/use-cases` & `/use-cases/[slug]` (8 commercial workflow pages).
  - `/playbooks` & `/playbooks/[slug]` (daily-harvested templates with interactive Remix customizer).
  - Dynamic `sitemap.ts` & `robots.ts` with automatic `noindex` / `Disallow: /` staging protection on `v3.*` hosts.
- **6-Language Internationalization (`zh`, `en`, `ja`, `ko`, `es`, `fr`)**
  - Unified dictionaries across `messages.ts`, `ui-extra.ts`, `v3-i18n.ts`, and `sprint2-i18n.ts`.
- **Admin Operations Console (`/admin`)**
  - Hidden from public nav (direct URL `/admin`, strictly gated by DB `admin`/`super_admin` role).
  - Overview, System Health & Token Telemetry, Growth/Persona AI Analyst, Playbooks CRUD, Harvester Sources & LLM Config, Users & Credit Adjustments, Billing/MRR, Tasks Monitor, Runtime Settings.
- **Infrastructure & Security Hardening**
  - Self-hosted Docker stack (`aiiv-app`, `aiiv-postgres` PG17, `aiiv-caddy` auto-HTTPS) + daily AES-256 encrypted PostgreSQL backups to Cloudflare R2 (`deploy/backup-db-to-r2.sh`).
  - Audited & fixed: Host-header admin bypass removed, SSRF DNS+redirect+OOM guard (`src/lib/security/ssrf.ts`), upload magic-byte validation, JSON-LD XSS escaping, cross-user session IDOR checks, open-redirect hardening, atomic webhook/refund locking.

### ⏳ Post-cutover checks
1. **Acceptance checks requiring separate test setup or payment approval**:
   - Test a live Stripe test/real checkout for a subscription & a one-time credit pack, confirming `checkout.session.completed` webhook credits arrive cleanly.
   - Test real multi-scene stitching end-to-end in the Studio UI (`取尾帧续拍` → Scene 2 → `✂ 拼接短片`).
2. **Production cutover completed 2026-12-13**
   - The apex serves V3 and the static guides in public/guide-pages. Keep the R2 media hostname. Retain Vercel and Supabase until the rollback window and final payment checks are complete.
   - Set APP_URL and NEXT_PUBLIC_APP_URL to https://aiimagevideo.io in deploy/.env. Build the production image with the same public URL. Run the maintenance worker only on the live app.
   - Google callback /api/auth/callback/google and Stripe endpoint /api/payment/notify/stripe remain on the apex. Check the sitemap and submit it in Search Console.
   - Before reverting to the old application reconcile all new accounts, paid orders and credits to avoid losing changes or granting credits twice.
3. **Optional Post-Launch Enhancements**:
   - Brand Kit / Memory persistence (save brand logo, hex palette, tone of voice per user).
   - Server-side `git pull` deploy script on `/opt/aiimagevideo-v3` (currently SFTP/Docker rebuild; can link to GitHub deploy key).

---

## 2. Codebase Map

| Directory / File | Responsibility |
| :--- | :--- |
| `src/app/page.tsx` + `src/components/LandingPage.tsx` | Public homepage (logged-in users stay logged in with TopNav balance) |
| `src/app/studio/page.tsx` + `src/components/VisualAgentBoard.tsx` | Main Spatial AI Creative Director Board |
| `src/components/AgentComposer.tsx` | Hero & sidebar dual-mode composer, 26-model picker, `☆ 设为默认`, reference roles |
| `src/components/VideoStitchModal.tsx` | Free 2–8 clip FFmpeg video stitcher modal |
| `src/components/AssetsLibraryClient.tsx` | `/assets` gallery, favorites, batch download, last-frame next-shot & stitcher |
| `src/components/TaskCenterBell.tsx` | Header background render tracker |
| `src/components/VersionCompareModal.tsx` | V1/V2/V3 interactive drag-slider version comparison |
| `src/app/pricing/page.tsx` | Monthly/Yearly toggle subscriptions + One-Time Credit Packs + Model Credit Reference |
| `src/app/settings/billing/page.tsx` | Self-service profile, active plan, Stripe portal, usage ledger |
| `src/app/playbooks/**`, `src/app/models/**`, `src/app/use-cases/**` | Programmatic SEO pages + Explore Playbooks + Remix customizer |
| `src/lib/ai/model-catalog.ts` | Single source of truth for all live models and MODEL_COUNTS, specs, pricing, `normalizeMediaParams()` |
| `src/lib/ai/media-engine.ts` | Kie.ai payload builder, HMAC callbacks, atomic finalization/refunds, polling |
| `src/lib/media/ffmpeg.ts` | Server-side `ffmpeg` last-frame extraction & multi-clip stitching (`cut` / `crossfade`) |
| `src/lib/billing/stripe-plans.ts` & `stripe.ts` | Subscription/pack specs, Stripe Checkout (`subscription` + `payment`), idempotent webhooks |
| `src/lib/billing/credits.ts` | Atomic FIFO credit consumption (`pg_advisory_xact_lock`) & grants |
| `src/lib/security/ssrf.ts` & `rate-limit.ts` | DNS-checked SSRF/redirect/OOM guard & sliding-window rate limiter |
| `src/lib/i18n/*` & `src/lib/studio/sprint2-i18n.ts` | Full 6-language localization (`zh`, `en`, `ja`, `ko`, `es`, `fr`) |
| `src/lib/db/schema.ts` | All Drizzle PostgreSQL table definitions (core auth/billing/tasks + `v3_*` tables) |
| `deploy/` | `docker-compose.yml`, `Caddyfile`, `backup-db-to-r2.sh` (plus gitignored `LOCAL_SECRETS.md`) |

---

## 3. Database & Runtime Configuration Architecture
- **PostgreSQL 17** runs inside container `aiiv-postgres` (DB name: `aiimagevideo`, user: `aiiv`, port bound strictly to `127.0.0.1:5432`).
- **Core Shared Tables**: `user`, `session`, `account`, `verification`, `role`, `user_role`, `config`, `order`, `subscription`, `credit`, `ai_task`.
- **V3 Tables**: `v3_kb_source`, `v3_kb_playbook`, `v3_kb_harvest_run`, `v3_creative_session`, `v3_creative_message`, `v3_system_log`, `v3_llm_usage`, `v3_ai_ops_report`.
- **Runtime Secrets Table (`public.config`)**: Live third-party credentials (`kie_api_key`, `stripe_secret_key`, `stripe_signing_secret`, `google_client_id`, `google_client_secret`, `r2_account_id`, `r2_access_key`, `r2_secret_key`, `r2_bucket_name`, `r2_domain`, `serper_api_key`, `llm_api_key`, `llm_base_url`, `llm_model`) are stored in `public.config` and editable via `/admin/settings` (masked in UI).
- **Daily Encrypted Backups**: Cron on the server runs `/opt/aiimagevideo-v3/deploy/backup-db-to-r2.sh`, dumping PostgreSQL, encrypting with AES-256-CBC + PBKDF2, and uploading to Cloudflare R2 `_private_db_backups/`.

---

## 4. Operational Runbook (Non-Secret)

### Typecheck & Build Locally
```bash
npm run typecheck
npm run build
```

### Deploy Changes to the shared production app
1. Run `npm run typecheck` locally and ensure exit code `0`.
2. Sync modified files to `/opt/aiimagevideo-v3/` (normalize CRLF → LF) OR pull from Git on the server.
3. Rebuild and restart ONLY the `app` container (leaves `aiiv-postgres` and `aiiv-caddy` running without downtime):
   ```bash
   cd /opt/aiimagevideo-v3/deploy && docker compose up -d --build --no-deps app
   ```
4. Verify health:
   ```bash
   docker ps
   docker logs --tail 50 aiiv-app
   curl -s -o /dev/null -w "%{http_code}\n" https://aiimagevideo.io/
   ```

### Troubleshooting Quick Reference
- **502 immediately after `docker compose up`**: Normal for ~1–2s while Next.js standalone binds port `3000`; retry `curl` after 3s.
- **Kie.ai callback not firing**: Check `NEXT_PUBLIC_APP_URL` in `/opt/aiimagevideo-v3/deploy/.env` and inspect `/admin/telemetry` for `kie-webhook` logs.
- **Stripe renewal missed**: Check `/admin/billing` and Stripe Dashboard Webhook delivery logs pointing to `/api/payment/notify/stripe`.
- **FFmpeg error**: Run `docker exec aiiv-app ffmpeg -version` to confirm Alpine `ffmpeg` is present.

## Local release checks and maintenance

- Use Node 22, `npm ci`, `npm run typecheck`, `npm test`, then `npm run build`. Tests use an in-memory PostgreSQL instance without app credentials.
- Docker Compose enables `V3_MAINTENANCE=1` in the app. Every five minutes it checks inactive Kie tasks and removes expired objects under `v3/retained/` only. R2 credentials must allow listing the bucket and deleting these objects. Verify cleanup errors on the billing and telemetry screens.
- Video retention is set at creation for generated and stitched media. Free accounts get 3 days, buyers of one-time packs get 7 days, active members get 30 days. Existing files outside the prefix and credit-pack expiry are unchanged.
- Pending V3 images reach their final upstream check after 30 minutes, videos after 120 minutes. A failed settlement restores the original debit buckets without changing their expiry. Check the billing review lists (up to 50 rows per category) and Stripe delivery status before manual corrections.
- Daily harvest uses the GitHub Actions secret `CRON_SECRET` and optional repository variable `V3_APP_URL`. It defaults to staging. Use a single scheduler per deployment.
- With both products online verify shared paths such as `/models`, asset URLs and APIs against the intended route owners before changing any public routing. Check the generated fallback list in `.next/routes-manifest.json`.

## V3 管理与监控

- 入口 `/admin`。后台独立使用中文或英文，默认中文。旧概览移到 `/admin/snapshot`。运营窗口按 UTC+8，对照上个等长时段，默认排除管理员和标记的测试账号。队列导出仅当前页。在线按最近 5 分钟有活动的登录用户统计。漏斗按标签页内的访问标识串联，跨设备会漏计，功能使用后的付款为关联指标。
- `V3_MAINTENANCE=1` 开启 5 分钟采样。数据库首次使用自动创建 v3_ops_event 和 v3_ops_control。普通事件保留 210 天，审计、告警、恢复和日报单独保留。监控含内部流量，资源连续两次超标才告警。Kie 余额约每 10 分钟读取，R2 每小时只读盘点，超过 100 页显示部分数据。视频清理由独立任务执行。GitHub Actions V3 availability 每小时计划四次检查预发布首页和 /api/health。
- 每日按北京时间汇总昨天数据。默认不会自动调用付费模型。可在应用私有环境变量配置 OPS_DAILY_AI_LOCALE 为 zh 或 en。手动分析也使用模型。OPS_TELEGRAM_TOKEN 与 OPS_TELEGRAM_CHAT_ID 同时配置后才向外发送异常与恢复。旧版 Search Console OAuth 备用路径需要 OPS_GSC_SITE、OPS_GSC_CLIENT_ID、OPS_GSC_CLIENT_SECRET 和 OPS_GSC_REFRESH_TOKEN，展示截至三天前的 28 天内前 25 个页面。
- 成本按成功任务积分与模型目录比例、聊天估算、手工月成本和费率计算。月成本按 30 天折算。续费优先使用账单实收，缺失时用订阅价格估计。未扣 Stripe 实际退款、争议和税费。模型同步只查询已有任务，不创建新任务。人工核对告警后再操作。

- 后台「用户创作记录」在 `/admin/creations`。列表含管理员、独立任务和未关联账号的画板，按邮箱、关键词、模型、状态和北京时间筛选。详情以画板 ID 和所属账号关联，显示该画板保存的全部对话及任务。方案提示词来自 AI 返回的概念卡，实际提示词来自任务表。无关联时不推断用户原话。查看详情写入 viewCreation 审计，不记录提示词正文。已过期视频不返回预览地址。
