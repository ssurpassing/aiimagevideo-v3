# AIImageVideo V3 — AI Creative Director & Automated Playbook pSEO Engine

Clean greenfield V3 rebuild of **AIImageVideo.io**:
- **Flagship Product**: RAG-powered AI Creative Strategy Chatbox (`/`), delivering structured Visual Decision Reports + one-click Nano Banana 2.1 / Pro generation with reference image upload & multi-turn refinement.
- **Growth Engine**: Automated daily GitHub prompt harvester (`/api/cron/harvest-playbooks`) publishing structured SSR Google pSEO landing pages (`/playbooks/[slug]`) + dynamic `/sitemap.xml`, funneling organic traffic straight into Chatbox via `/?playbook=<slug>`.
- **Isolated Production Database**: Dedicated Supabase Postgres project (`aiimagevideo-v3`), with all 16 public tables RLS-protected from day 1, and the 2 active Stripe subscribers + active credits + runtime configs cleanly migrated.
- **Scheme B Legacy SEO Continuity**: `next.config.ts` transparently rewrites legacy Google-indexed paths (`/models/*`, `/blog/*`, `/ai-*-generator`, etc.) to `LEGACY_ORIGIN=https://legacy.aiimagevideo.io`.

## Local Development

```bash
npm install
npm run dev       # http://localhost:3005
npm run harvest   # Run one live GitHub playbook harvest
npm run build     # Production build
```

## Production Switchover Checklist (Scheme B)
1. Point legacy Vercel project `velocentra-media-pro` to `legacy.aiimagevideo.io` (and add a lightweight top banner linking to `https://aiimagevideo.io`).
2. Create new Vercel project for `aiimagevideo-v3` with:
   - `DATABASE_URL` (new Supabase `hoqqxvamstglzemkgxnh` pooler URL)
   - `AUTH_SECRET` (same as legacy for seamless sessions)
   - `CRON_SECRET`
   - `NEXT_PUBLIC_APP_URL=https://aiimagevideo.io`
   - `LEGACY_ORIGIN=https://legacy.aiimagevideo.io`
3. Bind `aiimagevideo.io` & `www.aiimagevideo.io` to the new V3 Vercel project.
4. Confirm Stripe webhook endpoint `https://aiimagevideo.io/api/payment/notify/stripe` stays active for automatic renewals.
