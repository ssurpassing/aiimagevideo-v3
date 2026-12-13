# AIImageVideo V3 — Complete Project Handoff & Architecture Guide

> **Repository**: `https://github.com/ssurpassing/aiimagevideo-v3` (`main`)
> **Staging Live Site**: `https://v3.aiimagevideo.io` (noindex + `Disallow: /` staging guard active)
> **Legacy Production (Untouched)**: `https://aiimagevideo.io` (Vercel + legacy Supabase)
> **Local Credentials (Gitignored)**: See `deploy/LOCAL_SECRETS.md` on the local workstation.

---

## 1. Current Project Progress & Status

### ✅ Completed & Live on `https://v3.aiimagevideo.io`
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
- **26 Live Flagship Kie.ai Models + Webhook Engine**
  - 14 Image models (`Nano Banana 3`, `Nano Banana 2.1`, `Nano Banana Pro`, `Seedream 5.5`, `GPT Image 2.6 Flare/Eco`, `Kling Image 4.0`, `Flux 3 Klein`, `Flux Kontext Pro`, `Grok Image 2.0`, `Qwen Image 3.0 Pro`, `Ideogram V3`, `Recraft Remove BG`, `Topaz 4K Upscale`).
  - 12 Video models (`Veo 3.1 Lite`, `HappyWan`, `Kling 4.0 Reference/Keyframe`, `Kling O3 Omni`, `Gemini Omni 1.2 Flash`, `Wan 3.0 Video`, `MiniMax H3`, `Grok Video 1.5`, `LTX 2.5 Fast`, `Seedance 1.0 Pro Fast`, `PixVerse V6 Max`).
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
- **Programmatic SEO Suite (91 Dynamic Sitemap URLs)**
  - `/models` & `/models/[slug]` (26 pages with `SoftwareApplication` + `FAQPage` + `BreadcrumbList` JSON-LD).
  - `/use-cases` & `/use-cases/[slug]` (8 commercial workflow pages).
  - `/playbooks` & `/playbooks/[slug]` (52+ daily-harvested templates with interactive Remix customizer).
  - Dynamic `sitemap.ts` & `robots.ts` with automatic `noindex` / `Disallow: /` staging protection on `v3.*` hosts.
- **6-Language Internationalization (`zh`, `en`, `ja`, `ko`, `es`, `fr`)**
  - Unified dictionaries across `messages.ts`, `ui-extra.ts`, `v3-i18n.ts`, and `sprint2-i18n.ts`.
- **Admin Operations Console (`/admin`)**
  - Hidden from public nav (direct URL `/admin`, strictly gated by DB `admin`/`super_admin` role).
  - Overview, System Health & Token Telemetry, Growth/Persona AI Analyst, Playbooks CRUD, Harvester Sources & LLM Config, Users & Credit Adjustments, Billing/MRR, Tasks Monitor, Runtime Settings.
- **Infrastructure & Security Hardening**
  - Self-hosted Docker stack (`aiiv-app`, `aiiv-postgres` PG17, `aiiv-caddy` auto-HTTPS) + daily AES-256 encrypted PostgreSQL backups to Cloudflare R2 (`deploy/backup-db-to-r2.sh`).
  - Audited & fixed: Host-header admin bypass removed, SSRF DNS+redirect+OOM guard (`src/lib/security/ssrf.ts`), upload magic-byte validation, JSON-LD XSS escaping, cross-user session IDOR checks, open-redirect hardening, atomic webhook/refund locking.

### ⏳ Pending / Next Steps (Before & After Production Cutover)
1. **Final User Acceptance on `v3.aiimagevideo.io`**:
   - Test a live Stripe test/real checkout for a subscription & a one-time credit pack, confirming `checkout.session.completed` webhook credits arrive cleanly.
   - Test real multi-scene stitching end-to-end in the Studio UI (`取尾帧续拍` → Scene 2 → `✂ 拼接短片`).
2. **Production Domain Cutover (`aiimagevideo.io`)** — ONLY when user gives explicit go-ahead:
   - Serve V3 at the root. Public legacy guides are stored in public/guide-pages and routed by next.config.ts using src/lib/seo/guide-paths.json. No legacy backend is needed for these pages. Preserve the R2 media domain. See scripts/legacy/export.py for pre-cutover regeneration.
   - Before retiring the old infrastructure, reconcile legacy users, credits, active subscriptions, payment events and ownership of stored assets. Verify access, policies, a restorable backup and rollback. Do not cancel Vercel or Supabase as part of deploying the guides.
   - Update `deploy/Caddyfile` & `deploy/.env` (`NEXT_PUBLIC_APP_URL=https://aiimagevideo.io`), rebuild `aiiv-app` so `robots.ts` & `layout.tsx` automatically switch from `noindex` to `index, follow`!
   - Point Cloudflare DNS `aiimagevideo.io` & `www.aiimagevideo.io` to `43.135.173.129`.
   - Add Google OAuth redirect URI `https://aiimagevideo.io/api/auth/callback/google` (already active for legacy) and confirm Stripe Webhook points to `https://aiimagevideo.io/api/payment/notify/stripe`.
   - Submit `https://aiimagevideo.io/sitemap.xml` in Google Search Console.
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
| `src/lib/ai/model-catalog.ts` | Single source of truth for all 26 models, specs, pricing, `normalizeMediaParams()` |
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

### Deploy Changes to `v3.aiimagevideo.io`
1. Run `npm run typecheck` locally and ensure exit code `0`.
2. Sync modified files to `/opt/aiimagevideo-v3/` (normalize CRLF → LF) OR pull from Git on the server.
3. Rebuild and restart ONLY the `app` container (leaves `aiiv-postgres` and `aiiv-caddy` running without downtime):
   ```bash
   cd /opt/aiimagevideo-v3/deploy && docker compose up -d --build app
   ```
4. Verify health:
   ```bash
   docker ps
   docker logs --tail 50 aiiv-app
   curl -s -o /dev/null -w "%{http_code}\n" https://v3.aiimagevideo.io/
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
- 每日按北京时间汇总昨天数据。默认不会自动调用付费模型。可在应用私有环境变量配置 OPS_DAILY_AI_LOCALE 为 zh 或 en。手动分析也使用模型。OPS_TELEGRAM_TOKEN 与 OPS_TELEGRAM_CHAT_ID 同时配置后才向外发送异常与恢复。Search Console 只读 OAuth 需要 OPS_GSC_SITE、OPS_GSC_CLIENT_ID、OPS_GSC_CLIENT_SECRET 和 OPS_GSC_REFRESH_TOKEN，展示截至三天前的 28 天内前 25 个页面。
- 成本按成功任务积分与模型目录比例、聊天估算、手工月成本和费率计算。月成本按 30 天折算。续费优先使用账单实收，缺失时用订阅价格估计。未扣 Stripe 实际退款、争议和税费。模型同步只查询已有任务，不创建新任务。人工核对告警后再操作。

- 后台「用户创作记录」在 `/admin/creations`。列表含管理员、独立任务和未关联账号的画板，按邮箱、关键词、模型、状态和北京时间筛选。详情以画板 ID 和所属账号关联，显示该画板保存的全部对话及任务。方案提示词来自 AI 返回的概念卡，实际提示词来自任务表。无关联时不推断用户原话。查看详情写入 viewCreation 审计，不记录提示词正文。已过期视频不返回预览地址。
