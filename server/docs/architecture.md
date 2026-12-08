# Server Architecture

## Overview

The server keeps a global JWT guard enabled and uses `@Public()` as a narrow whitelist for anonymous traffic. Guest mode does not introduce a guest identity, token, or session. It works by exposing a small set of read-only endpoints that already map to public content.

## Auth Boundary

- `JwtAuthGuard` remains the default guard for all controllers.
- `@Public()` is used only on endpoints that serve public browse data.
- Role-protected and write endpoints remain unchanged.

## Anonymous Read-Only Whitelist

The endpoints below are the core anonymous browse surface. The source of truth is the `@Public()` decorator on each controller (everything else hits the global `JwtAuthGuard`):

- `GET /dict/*` (whole controller is public)
- `POST /auth/login/wechat`, `POST /auth/login/phone`, `GET /auth/users/:id/roles`
- `GET /players`, `GET /players/:id`
- `GET /teams`, `GET /teams/by-user/:userId`, `GET /teams/:id`
- `GET /matches`, `GET /matches/by-team-name`, `GET /matches/by-team/:teamId`, `GET /matches/:id`
- `GET /jobs`, `GET /jobs/:id`
- `GET /ad-banners`, `POST /ad-banners/:id/click`
- `GET /team-members/by-player/:playerId`, `GET /team-members/by-team/:teamId`

## Browse Filter Support

Public browse endpoints now support a first layer of richer query filtering without changing the public/auth boundary.

- `GET /players` supports district and multi-value browse filters.
- `GET /teams` supports district and multi-value browse filters.
- `GET /matches` now uses a DTO-backed query contract and supports city, date range, and keyword search.

These changes stay read-only and continue to rely on service-layer visibility filtering.

The following endpoints remain protected:

- `GET /players/me`, `POST /players`, `PUT /players/me`
- `GET /teams/me`, `POST /teams`, `PUT /teams/me`
- `GET /chat/conversations`, `GET /chat/messages`, `POST /chat/messages`, `POST /chat/read`
- `GET /card-templates`
- all `/admin/*` endpoints

## Controller and Service Boundary

`PlayerController` and `TeamController` now allow anonymous access only at list/detail level.

- List actions expose public browse data.
- Detail actions accept an optional current user.
- Services still enforce the real access rule.

That service rule is unchanged:

- list queries only return `auditStatus = 1`
- player/team lists and details include pending and rejected profiles; taken-down details are available only to the owning user

This keeps the security boundary in the service layer instead of duplicating visibility checks in controllers.

## Broader server structure

- `src/app.module.ts` registers all domain modules, enables config globally, serves uploads statically, and installs JWT, roles, and throttling guards through `APP_GUARD`.
- `src/main.ts` adds the `api/v1` prefix, enables CORS, and installs the global validation pipe, response interceptor, and exception filter.
- `src/common/` centralizes the cross-cutting behavior that shapes every request.

## Related docs

- `implementation.md` for backend workflow patterns
- `../src/modules/auth/docs/architecture.md` for WeChat and JWT auth flow
- `../src/modules/player/docs/architecture.md` for player transactions and draft flow
- `../src/modules/chat/docs/architecture.md` for self-hosted chat (REST + WebSocket) details
