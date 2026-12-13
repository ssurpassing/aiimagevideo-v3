# AIImageVideo V3 — AI Visual & Video Director Studio

Production-ready multimodal AI creative studio combining a Lovart-style **Spatial Visual Project Board**, **26 live Image & 4K Video models**, **free server-side FFmpeg multi-scene video stitching**, **daily automated Playbook harvesting**, and **Programmatic SEO**.

- **Staging URL**: `https://v3.aiimagevideo.io`
- **Repository**: `https://github.com/ssurpassing/aiimagevideo-v3`
- **AI Agent Rules**: See [`AGENTS.md`](./AGENTS.md)
- **Full Architecture, Progress & Runbooks**: See [`docs/PROJECT_HANDOFF.md`](./docs/PROJECT_HANDOFF.md)

## Quick Start

```bash
npm install
npm run typecheck
npm run dev        # http://localhost:3005
npm run build      # Next.js standalone production build
```

## Docker Deployment (Self-Hosted)

```bash
cd deploy
docker compose up -d --build app
```

> All runtime environment secrets and local server credentials are strictly gitignored (`.env*`, `deploy/.env*`, `deploy/LOCAL_SECRETS.md`).
