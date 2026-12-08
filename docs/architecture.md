# TiFo architecture

## Overview

TiFo is a three-package monorepo:

- `app/` is a Taro React client that targets WeChat Mini Program first and H5 second.
- `server/` is a NestJS API backed by Prisma and MySQL.
- `admin/` is a React + Vite + Ant Design web admin panel served at `/admin`.

The normal runtime path is page -> service -> `request.ts` -> HTTP -> controller -> service -> Prisma. The admin panel follows the same pattern but uses Axios instead of Taro.request.

## System boundaries

### App

- Entry points live in `app/src/app.ts` and `app/src/app.config.ts`.
- Domain pages are grouped under `app/src/pages/` for `home`, `profile`, `chat`, `admin-landing`, and `common`.
- Pages are split into sub-packages (`subPackages` in `app.config.ts`) for lazy loading. There is no `tabBar`; the main package holds only `home`, `chat/list`, `profile`, and `admin-landing`, while detail, edit, job, social, and utility pages are loaded on demand. `lazyCodeLoading: 'requiredComponents'` is enabled.
- Network access is centralized in `app/src/utils/request.ts` and thin domain service files under `app/src/services/`.
- Authentication state is centralized in `app/src/stores/auth.ts`.
- `app/src/pages/admin-landing/` is a lightweight main-package entry for admins (gated by `roles.includes('admin')`) that surfaces the web admin-panel URL to copy; regular users never land there.

### Server

- Startup and global middleware live in `server/src/main.ts`.
- Module registration and global guards live in `server/src/app.module.ts`.
- Business logic is split across `server/src/modules/` by domain (15 modules): `auth`, `player`, `team`, `job`, `application`, `team-member`, `favorite`, `profile-view`, `match`, `dict`, `ad-banner`, `status-card`, `chat`, `file`, `admin`. See `server/docs/AGENTS.md` and each module's `docs/AGENTS.md`.
- Shared infrastructure lives in `server/src/common/` for decorators, guards, filters, interceptors, pipes, shared types, and utilities (including `encryption.ts` for AES-256-GCM field encryption).

### Admin

- `admin/` is a standalone React 19 + Vite 8 + TypeScript SPA using Ant Design 5 and ProComponents.
- Auth uses the same JWT as the app, but stored under `admin_token` in localStorage and gated to admins via `roles.includes('admin')` (with a legacy `userType === 9` fallback).
- Axios interceptor injects Bearer token and handles 401 logout, mirroring the app's `request.ts` pattern.
- Pages: dashboard (stats), audit (player/team review), users (list/edit), content (matches, jobs, applications, ad-banners, dict, files), settings (audit logs).
- Build output (`admin/dist/`) is deployed to `server/public/admin/` and served by NestJS ServeStaticModule at `/admin`.

## Key design decisions

1. Global auth is enforced on the server. `server/src/common/guards/jwt.guard.ts` checks `@Public()` metadata so anonymous traffic is opt-in rather than the default.
2. The client keeps request composition thin. Service files such as `app/src/services/player.service.ts` and `app/src/services/match.service.ts` only shape endpoint calls; shared behavior stays in `app/src/utils/request.ts`.
3. Guest browsing is a client-side mode, not a server-side guest identity. The app records guest state in `app/src/stores/auth.ts`, while protected actions are blocked by `app/src/utils/guestGuard.ts` and public browse endpoints remain the only anonymous API surface.
4. Profile data is audit-driven. Player and team writes reset `auditStatus` and review happens through the admin module.
5. Chat is split across app and server. The app owns list and room UX, while the server persists messages and brokers real-time delivery over a self-hosted WebSocket gateway (`/ws/chat`).
6. Sensitive PII fields are encrypted at rest. `server/src/common/utils/encryption.ts` provides AES-256-GCM encryption; the player service encrypts `idNumber` before persistence and decrypts on read, with a graceful fallback for legacy plaintext values.
7. Design tokens flow through a two-layer bridge. SCSS variables in `app/src/styles/tifo-variables.scss` define the brand palette (soft/base/strong tiers), and `app/src/app.scss` maps them to `--tifo-*` and `--nutui-*` CSS custom properties so NutUI components render with the TiFo palette at runtime.
8. Shared card styling is extracted into `app/src/styles/_card-mixins.scss`, providing a `card-base` mixin for the warm gradient surface, shadow, active press effect, and NutUI tag overrides used by browse cards.

## Component relationships

- `app/src/pages/home/home.tsx` loads positions from `dict.service.ts` and uses `usePlayerList`, `useTeamAgentList`, and `useJobList` for discovery feeds. The hooks share pagination and request guards through `useListHook`.
- `app/src/pages/profile/profile.tsx` combines auth state, login flow, and player review submission.
- `app/src/pages/chat/list/list.tsx` and `app/src/pages/chat/room/room.tsx` call `chat.service.ts` (REST) and subscribe to `app/src/utils/chat-socket.ts` (WebSocket), backed by `server/src/modules/chat/chat.service.ts` and `server/src/modules/chat/chat.gateway.ts`. Messages are persisted in the `Message` table; real-time delivery uses a native-`ws` gateway at `/ws/chat`.
- `server/src/modules/admin/admin.service.ts` depends on player and team records to drive audit actions and audit-log creation.

## Data flow

1. The app boots through `app/src/app.ts`, where `rehydrate()` restores persisted auth.
2. Pages call domain service helpers under `app/src/services/`.
3. `app/src/utils/request.ts` injects the Bearer token when present and rejects non-zero API envelopes.
4. NestJS controllers delegate to module services.
5. Module services query Prisma models defined in `server/prisma/schema.prisma`.

## Deployment infrastructure

Production server runs on Tencent Cloud Lighthouse with three Docker Compose services:
- **nginx** — reverse proxy on ports 80 (redirects to HTTPS) and 443 (TLS termination), forwards to server:3000. Includes a `/admin` location block that proxies to the NestJS server.
- **server** — NestJS app built via multi-stage Dockerfile (Node 24 Alpine), exposes `GET /status` health endpoint. Serves the admin SPA from `public/admin/` via ServeStaticModule.
- **mysql** — MySQL 8 with persistent volume

SSL is handled by nginx with certificates mounted from `server/ssl/`. Domain `cuji-dev.cloud` uses a Tencent Cloud SSL certificate (ICP filing required for domain access on mainland servers).

Deploy script (`server/deploy.sh`) packs source files locally (including admin build output), uploads via `rsync` over SSH, builds the Docker image on the server, and restarts services. Prisma migrations run automatically on container startup.

## Related docs

- `api.md` for endpoint surface and auth expectations
- `data-model.md` for entity relationships and contract mapping
- `implementation.md` for the integration patterns that recur across modules
- `../app/docs/AGENTS.md` for app-specific guidance
- `../server/docs/AGENTS.md` for server-specific guidance
- `../admin/docs/AGENTS.md` for admin panel guidance

Historical notes remain in `engineering/architecture.md` and `product/system-design.md`.

*Updated: 2026-06-06 — refreshed page groups, admin-landing entry, and roles-based admin gating*
