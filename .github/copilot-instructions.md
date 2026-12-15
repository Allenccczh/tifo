# TiFo (踢否) — Copilot Instructions

Football/soccer player & team networking platform. pnpm + Turborepo monorepo with three packages:

- `app/` — Taro 4 + React 18 + TypeScript mini-program (primary target: WeChat Mini Program; also builds H5)
- `server/` — NestJS 11 + Prisma + MySQL REST API
- `admin/` — React 19 + Vite 8 + Ant Design 5 web admin (served by NestJS at `/admin`)

Authoritative dev docs: `AGENTS.md` (root + per-package `*/docs/AGENTS.md`), `docs/architecture.md`, `docs/api.md`, `docs/data-model.md`, `docs/runbook.md`. NutUI reference lives in `docs/reference/nutui/`. **Read these before guessing.**

## Code style — 极简原则

Minimize code. Any logic / style / type appearing twice must be deduped:
- Shared TS types go to `types/` or nearest shared file; use `Pick`/`Omit`/`Partial`/generics aggressively.
- Shared SCSS goes into mixins, `%placeholders`, or shared `.scss` files imported via `@import`.
- Reusable UI → `components/`; cross-page logic → hooks.
- Prefer declarative one-liners and existing utilities over rewriting.

## Build / test / run

Run from the repo root with Turborepo, or `cd` into a package.

```bash
pnpm install                          # bootstrap (also: .\setup.ps1 on Windows for full init)
pnpm dev                              # all dev tasks
pnpm dev:app  | pnpm dev:server  | pnpm dev:admin
pnpm dev:h5                           # app H5 dev (localhost:10086, proxies /api/v1 → :3000)
pnpm build    | pnpm build:app | pnpm build:server | pnpm build:admin
pnpm test     | pnpm test:app  | pnpm test:server  | pnpm test:admin
pnpm lint
pnpm db:migrate | db:generate | db:seed | db:studio | db:setup
```

Per-package commands (run inside the package directory):

- **app** (Vitest, env=node, `@/` → `src/`): `pnpm test`, single file `pnpm test src/foo/bar.spec.ts`, single name `pnpm test -t "name"`. Builds: `pnpm run dev:weapp` / `pnpm run build:weapp` (always validate WeChat build), `pnpm run dev:h5`. Playwright smoke: `pnpm exec playwright test` (needs H5 dev server). Screenshots → `.playwright/screenshots/`.
- **server** (Jest, requires MySQL on `localhost:3306` — run the standalone `cuji-mysql` container: `docker run -d --name cuji-mysql -e MYSQL_ROOT_PASSWORD=cuji_root_2024 -e MYSQL_DATABASE=cuji -e MYSQL_USER=cuji_app -e MYSQL_PASSWORD=cuji_app_2024 -p 3306:3306 -v cuji_mysql_data:/var/lib/mysql mysql:8`, or `docker start cuji-mysql` if it exists; the compose `mysql` service is production-only): `pnpm run start:dev`, `pnpm test`, single file `pnpm test path/to/file.spec.ts`, single name `pnpm test -t "name"`, `pnpm run test:e2e`, `pnpm run build`. Without MySQL, Prisma fails with `P1001`.
- **admin** (Vitest jsdom + @testing-library/react): `pnpm dev` (`localhost:5173`), `pnpm build` (tsc + vite), `pnpm test` / `pnpm test:run`, single file `pnpm test src/foo.test.tsx`, `pnpm test:smoke` (Playwright).

Deployment: 旧 `server/deploy.sh` 尚未适配同机双环境，暂勿运行；使用 [部署文档](../docs/deploy.md#environments-and-release-policy) 中的分环境命令。

发布顺序：开发完成后先部署测试服 `49.233.75.47`（独立目录 `/home/ubuntu/cuji-test/server`，`dev.cuji-dev.cloud`）验证；测试通过且用户明确许可本次正式发布后，才允许更新正式服 `49.233.75.47`（`cuji-dev.cloud`）。开发、修复或合并 PR 不代表正式发布授权。客户端上传开发包使用 `pnpm --dir app run mp:upload:test` 或 `mp:upload:production`；默认 `mp:upload` 连接测试服。执行前核对实际目标和环境配置，见 [deploy.md](../docs/deploy.md#environments-and-release-policy)。

WeChat mini-program publishing is complete after a successful development-package upload; report the version and CI robot number. Experience-version setup and verification are subsequent manual steps; no MP Admin browser connection is required for the upload. Follow [platform-guidelines.md](../docs/weixin/platform-guidelines.md).

## Architecture you must know to make changes safely

**Auth & user types** (app `src/stores/auth.ts`): `userType` values — `0` unselected, `1` player, `2` team, `9` admin. Guest browsing is a separate session-only `isGuest` boolean (never persisted; storage key `tifo_auth` is written only when `token && !isGuest`). Guest flows are gated by `src/utils/guestGuard.ts`, which shows a modal and `reLaunch`es to `/pages/profile/profile`. App entry: `app.tsx` restores auth in `useLaunch`; unauthenticated launches (including shared links) relaunch to `profile` after the next render tick, while authenticated launches keep their target (home by default). Each profile-page visit refreshes auth and prompts logged-in accounts with no roles to create one; dismissing the picker lasts for that visit.

**Request layer** (`app/src/utils/request.ts`): wraps `Taro.request`, injects Bearer token, on 401 clears auth and `reLaunch`es to `/pages/profile/profile`. Base URL from `TARO_APP_SERVER_API_PATH`; `TARO_APP_SERVER_URL` resolves `/uploads/...` file URLs (`.env.development` / `.env.production`).

**API contract:** a global response interceptor wraps every response as `{ code: 0, message, data }`. App treats `code !== 0` as error. Anonymous endpoints use `@Public()` decorator; everything else hits the global `JwtAuthGuard`. WeChat login: client sends auth code → server `code2session` → JWT.

**Services & modules:** one `{domain}.service.ts` file per domain in `app/src/services/` (auth, player, team, match, chat, card, admin, dict, file, job, application, favorite, ad-banner, profile-view, team-member). Server mirrors with `server/src/modules/{auth,player,team,job,application,team-member,favorite,profile-view,match,dict,ad-banner,status-card,chat,file,admin}` (NestJS controller + service + module).

**Prisma schema** (`server/prisma/schema.prisma`, 27 models): User, UserRole, PlayerProfile, TeamProfile, Match, Job + relations/junctions (PlayerCareer, PlayerPositionRelation, PlayerTacticalRoleRelation, UserRoleRelation, TeamMember) + dictionaries (Position, TacticalRole, RoleCategory, Competition) + cards/files (CardTemplate, FileRecord, ImageBackup, AdBanner) + workflow/social (Application, Favorite, ProfileView, AuditLog, AdminPermission, PlayerDraft) + chat (ConversationState, Message).

**Audit workflow:** PlayerProfile / TeamProfile have `auditStatus` (0=unreviewed, 1=approved). Admin module records before/after via AuditLog.

**PII encryption:** sensitive fields (e.g. `idNumber`) encrypted at rest with AES-256-GCM via `server/src/common/utils/encryption.ts`. Key = `ENCRYPTION_KEY` env, must be exactly 32 bytes.

**Admin auth is separate from app:** localStorage key `admin_token` (vs app's `tifo_auth`). React Router uses `basename="/admin"`; AuthGuard requires `userType === 9`. Built output (`admin/dist/`) is copied to `server/public/admin/` and served by NestJS `ServeStaticModule`.

**Design tokens:** `app/src/styles/tifo-variables.scss` defines the brand color system (soft/base/strong tiers); `app/src/app.scss` bridges them to `--tifo-*` and `--nutui-*` CSS variables. Style NutUI through props + CSS vars, not overrides.

## App conventions (Taro + NutUI)

Page layout — every page has three co-located files:
```
src/pages/{feature}/{feature}.tsx
src/pages/{feature}/{feature}.config.ts   # definePageConfig(...)
src/pages/{feature}/{feature}.scss
```
**New pages must also be registered in `src/app.config.ts`.** App config uses `defineAppConfig()`.

Imports:
```ts
import { useDidShow, useDidLoad } from '@tarojs/taro'
import { View, Button } from '@tarojs/components'
import { Dialog, ConfigProvider } from '@nutui/nutui-react-taro'  // auto-imported via babel-plugin-import
```

UI rules:
- Functional components + hooks only. Taro lifecycle: `useDidShow`, `useDidHide`, `useDidLoad`.
- **Prefer NutUI / Taro built-ins over custom elements.** Custom SCSS only when no existing component / prop / CSS var covers the need.
- Layout cheat-sheet: proportional columns → `Row + Col` (24-col grid); equal-gap inline → `Space`; labeled list rows → `CellGroup + Cell`.
- TS strict, ES2017, `react-jsx`. Design width 375px; `pxtransform` auto-converts, but `nut-*` selectors are excluded — don't try to override NutUI via px math.

State: Zustand vanilla store (`createStore` + `useStore` wrapper).

## Platform gotchas

- Primary target is **WeChat Mini Program (`weapp`)**. Always validate with `pnpm run build:weapp`. Mini Program runtime has no DOM and stricter API surface than H5.
- The H5 dev server proxies `/api/v1` → `localhost:3000`; profile page exposes a phone-login form in H5 mode for local testing.
- Server `.env` files: `server/.env` (local), `server/.env.production` (prod secrets) — neither is committed; template is `server/.env.example`. Required vars: `DATABASE_URL`, `JWT_SECRET`, `WECHAT_APPID`, `WECHAT_SECRET`, `UPLOAD_DIR`, `ENCRYPTION_KEY`, `ADMIN_PHONE`.
- Never commit secrets. Local credentials live in the ignored `conf/` directory — treat as sensitive.

## Git workflow

- Keep `r-develop` as the only local branch for all code and documentation. Make focused commits there and keep using it after uploads. Do not create task branches or a local `main`.
- Work locally by default. Report results and wait for explicit user instructions before pushing any branch, opening a PR or updating GitHub `origin/main` (`https://github.com/Allenccczh/tifo.git`). Check the latest remote state and pending commits before an authorized upload.
- Use independent subagent review for code changes. Commit fixes on `r-develop`. If a PR is requested, document scope and verification, and use a merge commit without squashing or rebasing. Copilot review remains disabled.
- Never fetch, branch from, merge or push to the deprecated `gitea` remote or `gitea-main`.

## Preferred slash-command skills

See `SKILLS.md`: `/prd` (design docs + task breakdown), `/docs` (hierarchical doc bootstrap/audit), `/document-review`.
