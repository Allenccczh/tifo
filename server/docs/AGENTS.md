# Server Docs Index

- `architecture.md`: global guard model, anonymous whitelist, service boundary
- `implementation.md`: concrete guest-mode controller changes and browse filter expansion
- `testing.md`: unit-test and smoke-check guidance, including browse filter queries
- `setup.md`: local environment and startup commands

Use these files as the server-side reference set for guest browse and filter behavior.

## Server scope

This package is the NestJS API for TiFo. The main bootstrap files are `src/main.ts` and `src/app.module.ts`.

## Key areas

- `src/modules/auth/` -- WeChat login, phone+password login (register/login/bind), JWT issuance, and user profile metadata
- `src/modules/player/` and `src/modules/team/` -- profile lifecycle and browse endpoints
- `src/modules/job/` and `src/modules/application/` -- recruitment posts and player applications
- `src/modules/team-member/` -- team roster, invites, join requests, and multi-role identities
- `src/modules/favorite/` and `src/modules/profile-view/` -- bookmarks and "who viewed me" tracking
- `src/modules/match/` -- match browse
- `src/modules/dict/` -- dictionaries (positions, tactical roles, competitions, role categories)
- `src/modules/ad-banner/` -- public home-page banners + click tracking
- `src/modules/status-card/` -- shareable status / resume cards
- `src/modules/admin/` -- moderation and audit logging
- `src/modules/chat/` -- self-hosted IM: REST message store + native-`ws` gateway (`/ws/chat`) for real-time delivery
- `src/modules/file/` -- upload validation and file-record creation
- `src/common/` -- decorators, guards, filters, interceptors, pipes, shared helpers, and utilities (`encryption.ts` for AES-256-GCM field-level encryption)
- `src/config/` -- boot-time env validation (`env.validation.ts`) and the single access point for `JWT_SECRET` / `ENCRYPTION_KEY` (`secrets.config.ts`)

## Module docs

- `../src/modules/auth/docs/AGENTS.md` -- auth module overview
- `../src/modules/player/docs/AGENTS.md` -- player module overview
- `../src/modules/team/docs/AGENTS.md` -- team module overview
- `../src/modules/job/docs/AGENTS.md` -- recruitment posts overview
- `../src/modules/application/docs/AGENTS.md` -- job applications overview
- `../src/modules/team-member/docs/AGENTS.md` -- team roster / invites overview
- `../src/modules/favorite/docs/AGENTS.md` -- favorites/bookmarks overview
- `../src/modules/profile-view/docs/AGENTS.md` -- "who viewed me" overview
- `../src/modules/match/docs/AGENTS.md` -- match browse overview
- `../src/modules/dict/docs/AGENTS.md` -- dictionary data overview
- `../src/modules/ad-banner/docs/AGENTS.md` -- home banner overview
- `../src/modules/status-card/docs/AGENTS.md` -- status-card overview
- `../src/modules/admin/docs/AGENTS.md` -- admin moderation overview
- `../src/modules/chat/docs/AGENTS.md` -- self-hosted IM overview
- `../src/modules/file/docs/AGENTS.md` -- upload flow overview
- `../src/common/docs/AGENTS.md` -- shared infrastructure overview
- `../prisma/docs/AGENTS.md` -- database schema overview and entity relationships

## Deployment

Production runs on Tencent Cloud Lighthouse via Docker Compose. Deploy from local with `bash server/deploy.sh`.

**Infrastructure files (server root):**

- `Dockerfile` — multi-stage build: Node 24 Alpine, pnpm install, prisma generate, nest build
- `docker-compose.yml` — three services: mysql (MySQL 8), server (NestJS), nginx (reverse proxy on ports 80/443 with SSL)
- `nginx.conf` — TLS termination on 443, HTTP-to-HTTPS redirect on 80, proxies `/api/v1` and `/uploads` to server:3000
- `deploy.sh` — one-click deploy script: pack → upload → build → restart
- `.env.production` — production secrets (not committed, lives on server)
- `.env.example` — template with all required variables

**Entrypoint:** container runs `prisma migrate deploy` then `node dist/src/main`.

**Health endpoint:** `GET /api/v1/status` (public, no auth) — returns `{ code: 0, message: "ok", data: { status: "healthy" } }`. Defined in `src/app.controller.ts`.

**Persistent volumes:** `mysql_data` (database), `uploads_data` (uploaded files).
