# AIImageVideo V3 — AI Agent Operating Guide (`AGENTS.md`)

> Read this file first before making any code, infrastructure, or database changes in `D:\Projects\aiimagevideo-v3`.
> Full architecture, progress & runbooks live in `docs/PROJECT_HANDOFF.md`.
> Local-only server credentials & connection details (gitignored, NEVER commit) live in `deploy/LOCAL_SECRETS.md`.

## 1. Product & Architecture Snapshot
- **App**: AIImageVideo V3 — Multimodal AI Visual & Video Director Studio (Lovart-style Spatial Project Board + Daily Playbook Library + Programmatic SEO + Free FFmpeg Multi-Scene Video Stitcher).
- **Stack**: Next.js 15.3.6 (App Router, `output: 'standalone'`), React 19, TypeScript, Tailwind CSS v4, Drizzle ORM, PostgreSQL 17, Better Auth, Vercel AI SDK v5 (`@ai-sdk/react`), Stripe, Cloudflare R2, Kie.ai (26 live Image & 4K Video models), SophNet LLM (DeepSeek), Serper Web/Image Search, Alpine Docker + `ffmpeg 9.1` + Caddy 2.
- **Live Staging / Pre-Launch URL**: `https://v3.aiimagevideo.io` (Tencent Cloud Silicon Valley server, Docker Compose).
- **Production Domain Boundary (STRICT RULE)**:
  - **NEVER** modify DNS, SSL, Vercel config, or live database for production `https://aiimagevideo.io` unless the user explicitly approves final cutover!
  - All testing and deployments target **`https://v3.aiimagevideo.io`** until cutover.

## 2. Hard Business & Engineering Invariants
1. **Pricing & 3×+ Profit Margin**:
   - `1 Kie credit = $0.005`. Model catalog (`src/lib/ai/model-catalog.ts`) prices models at `~1.1×` Kie credits (`1 App credit ≈ $0.00455` cost).
   - Subscriptions start at **`$15/mo`** (`$15 / $49 / $99` monthly; `$150 / $490 / $990` yearly = 买 10 送 2 省 17%) + 3 never-expiring One-Time Credit Packs (`$15 / $39 / $99`) in `src/lib/billing/stripe-plans.ts`. Every tier maintains **3.0×–4.1×** gross margin.
   - **Grandfathered Legacy Subscribers**: Existing active Stripe subscribers keep their original price & `existingSub.creditsAmount` on renewal (`src/lib/billing/stripe.ts`). Do NOT break legacy `invoice.subscription` webhook compatibility.
2. **Value-First AI Model Recommendations**:
   - By default, AI Creative Director (`src/app/api/chat/route.ts`) recommends high-value models (`Nano Banana 3` 7cr, `Flux 3 Klein` 3cr, `Seedream 5.5` 7cr; `Veo 3.1 Lite` 17cr, `Seedance 1.0 Pro Fast` 9cr, `Gemini Omni 1.2 Flash` 22cr) and respects `userDefaultModels` saved by the user (`src/lib/studio/user-prefs.ts`).
   - Do NOT recommend expensive 110–235cr models (`Kling 4.0`, `HappyWan`) unless explicitly requested or set as default.
   - Obey user's exact requested card count (1–4 cards) and real URL/product subject (never invent unrelated placeholder items).
3. **Single Source of Truth for Models & Parameters**:
   - All 26 live models live in `src/lib/ai/model-catalog.ts`. Use `MODEL_COUNTS` for counts (NEVER hardcode `44` or `26`) and `normalizeMediaParams()` for BOTH UI quoting and backend billing.
4. **6-Language Localization (`zh`, `en`, `ja`, `ko`, `es`, `fr`)**:
   - Every user-facing string must go through `src/lib/i18n/messages.ts`, `src/lib/i18n/ui-extra.ts`, `src/lib/i18n/v3-i18n.ts`, or `src/lib/studio/sprint2-i18n.ts`. Avoid raw `isZh ? ... : ...` for major UI elements.
5. **Security Rules**:
   - NEVER commit `.env*`, `deploy/.env*`, `deploy/LOCAL_SECRETS.md`, or any API keys/passwords to Git.
   - NEVER reintroduce `Host`-header admin bypass (`src/lib/auth/admin-guard.ts`).
   - All remote fetches of user-supplied URLs must go through `safeFetchPublicBuffer()` in `src/lib/security/ssrf.ts`.
   - Escape `<` as `\\u003c` in all JSON-LD `dangerouslySetInnerHTML` blocks.
   - Use atomic `WHERE ... AND status IN ('pending', 'processing') RETURNING id` guards for Kie webhooks/refunds and `WHERE order_no = ... AND status <> 'paid' RETURNING *` for Stripe webhooks.

## 3. Standard Commands & Deployment Flow
```bash
# 1. Local TypeScript verification (MUST exit 0 before deploy/commit)
npm run typecheck

# 2. Local dev server (http://localhost:3005)
npm run dev

# 3. Git commit & push (origin: https://github.com/ssurpassing/aiimagevideo-v3.git)
git status
git add <files>
git commit -m "feat/fix: concise description"
git push origin main
```
- **Server Deploy**: See `deploy/LOCAL_SECRETS.md` for SSH credentials and one-command deploy (`SFTP/git pull` → `cd /opt/aiimagevideo-v3/deploy && docker compose up -d --build app`). Note: build takes ~85s on server (`aiiv-app` + `aiiv-postgres` + `aiiv-caddy`).
- **QA Discipline**: When testing live in browser, NEVER click paid Stripe checkout or paid Kie generation buttons unless the user explicitly asks to spend credits. Free tools (`/api/videos/extract-frame`, `/api/videos/stitch`) cost 0 credits.
