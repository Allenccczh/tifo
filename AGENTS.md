# AGENTS.md

This file provides guidance to GitHub Copilot and other AI coding agents when working with code in this repository.

## Project Overview

**TiFo (踢否)** — A football/soccer player and team networking platform. Monorepo with three packages:
- `app/` — Taro React TypeScript mini-program (primary target: WeChat Mini Program)
- `server/` — NestJS REST API with Prisma ORM and MySQL
- `admin/` — React + Vite + Ant Design web admin panel (served at `/admin`)

## Start Here (canonical entry points)

Read these first — they are the authoritative, up-to-date sources:

- **This file** (`AGENTS.md`) — repo-wide conventions, commands, architecture.
- **`.github/copilot-instructions.md`** — condensed mirror of this file.
- **Per-package orientation:** `app/docs/AGENTS.md`, `server/docs/AGENTS.md`, `admin/docs/AGENTS.md`.
- **Cross-cutting docs:** `docs/AGENTS.md` (index) → `docs/architecture.md`, `docs/api.md`, `docs/data-model.md`, `docs/runbook.md`.
- **Module-level docs** live next to the code as `*/docs/AGENTS.md` — open the one nearest the code you are about to edit before changing it.
- **NutUI reference:** `docs/reference/nutui/AGENTS.md`.

When docs and code disagree, **the code wins** — please also fix the doc.

## Code Style

**极简原则 — 追求最少代码量：**
- **零重复**：任何出现两次以上的逻辑、样式、类型定义必须抽取复用。发现重复代码应立即重构。
- **TypeScript 复用**：共用类型提到 `types/` 或就近共享文件；善用 `Pick`、`Omit`、`Partial`、泛型减少类型重复。
- **SCSS 复用**：共用样式提取为 mixin/placeholder（`%`）或拆到共享 `.scss` 文件 `@import`；避免在多个文件中写相同的选择器和属性。
- **组件复用**：可复用的 UI 片段提取为组件放 `components/`，页面间共享的布局/逻辑抽成 hooks。
- **简洁优先**：能一行写完的不要三行；能用声明式的不要命令式；能用现有工具函数的不要手写。

## Preferred Skills

See [SKILLS.md](SKILLS.md) for the slash commands used in this project.

## Git Workflow

**唯一主线约定：**
- **权威远端与主分支**：统一以 GitHub `origin`（`https://github.com/Allenccczh/tifo.git`）的 `origin/main`（本地 `main`）为准。
- **弃用旧 Gitea**：旧自建 Gitea 远端（`gitea`）与历史分支 `gitea-main` 已正式弃用，**禁止**再拉取、基于其切分支、合并或推送到 `gitea`（旧历史与当前 GitHub 主线无关且含迁移前敏感文件）。

**代码改动**按以下流程执行，**禁止直接在 `main` 上提交代码改动**：

1. **新建分支**：从最新 `origin/main` 切出 feature/fix 分支（`feat/*`、`fix/*`、`chore/*` 等命名）。**禁止在 feature 分支上再切新分支** —— 开新分支前必须先 `git checkout main && git pull --ff-only origin main`，否则容易把上一条 PR 的改动带到新分支、历史混乱。如果当前 feature 分支有未提交改动，先 `git stash --include-untracked`，切到 `main` 拉新分支再 `git stash pop`。
2. **多次提交**：按逻辑拆分多个小 commit，保留完整改动历史，不要 squash 到本地。
3. **发起 PR**：推送分支后开 Pull Request 到 `main`，在描述里说明意图、改动范围与验证方式。
4. **Subagent Review**：开一个独立的 subagent（如 `code-reviewer` / `SE: Security` / `Explore`）对该 PR 进行单独 review，不要在主对话里自审。
5. ~~**Copilot Review**~~（**已暂行禁用**）：当前仓库未启用 GitHub Copilot Code Review，暂跳过此步；以第 4 步独立 Subagent Review 与测试验收为准（后续如在 GitHub 开启 Copilot Reviewer，再恢复触发并逐条回应/解决所有 comment）。
6. **根据 review 修改**：在同一分支继续追加 commit 来响应 review 意见，保持讨论可追溯。
7. **合并方式**：合 PR 时使用 **merge commit（保留所有 commit）**，禁止 squash merge / rebase merge，确保历史完整。
8. 合并后删除分支（本地 + 远端）。

**纯文档改动**（`*.md`、`docs/**`、`AGENTS.md`、`README.md`、`SKILLS.md`、plan/spec/meeting 等）**不走 PR**，直接在 `main` 上提交并推送即可，避免噪音。混合改动（代码 + 文档）仍按代码流程走 PR。

## Common Commands

### App (run from `app/`)
```bash
pnpm install                    # install dependencies
pnpm test                       # run vitest unit tests
pnpm run dev:weapp              # dev build for WeChat Mini Program (watch mode)
pnpm run build:weapp            # production build for WeChat Mini Program
pnpm run dev:h5                 # dev build for H5/web (watch mode)
```

### Server (run from `server/`)

**Prerequisite:** MySQL must be reachable at `localhost:3306` before `start:dev` / `test:e2e` / migrations. Locally, start Docker Desktop and the standalone `cuji-mysql` container:

```bash
docker run -d --name cuji-mysql -e MYSQL_ROOT_PASSWORD=cuji_root_2024 -e MYSQL_DATABASE=cuji -e MYSQL_USER=cuji_app -e MYSQL_PASSWORD=cuji_app_2024 -p 3306:3306 -v cuji_mysql_data:/var/lib/mysql mysql:8
# already created once? just: docker start cuji-mysql
```

Without it, Prisma fails with `P1001 Can't reach database server`. Do **not** use the `server/docker-compose.yml` `mysql` service for local dev — it is production-only (no host port, different DB user) and only creates an empty duplicate container.

```bash
pnpm install                    # install dependencies
pnpm run start:dev              # dev server with hot-reload (requires MySQL running)
pnpm test                       # run jest unit tests
pnpm run test:e2e               # run API E2E tests (supertest, requires MySQL)
pnpm run build                  # compile TypeScript
pnpm run db:migrate             # prisma migrate dev
pnpm run db:generate            # regenerate Prisma client
pnpm run db:seed                # seed database
pnpm run db:studio              # open Prisma Studio web UI
pnpm run db:setup               # generate + migrate + seed (full init)
```

### Admin (run from `admin/`)
```bash
pnpm install                    # install dependencies
pnpm dev                        # Vite dev server at localhost:5173
pnpm build                      # TypeScript check + production build
pnpm test                       # run vitest unit tests
pnpm test:run                   # vitest single run
pnpm test:smoke                 # Playwright E2E tests
```

### Deployment (run from repo root)

**2026-11-02：旧 `server/deploy.sh` 尚未适配同机双环境，暂勿运行以下脚本命令；请使用 [部署文档](docs/deploy.md#environments-and-release-policy) 中的分环境命令。**

**发布顺序（2026-11-02 更新）：** 后续开发完成后，先部署到测试服 `49.233.75.47`（独立目录 `/home/ubuntu/cuji-test/server`，`dev.cuji-dev.cloud`）验证；测试通过并获得用户对本次正式发布的明确许可后，才允许更新正式服 `49.233.75.47`（`cuji-dev.cloud`）。开发、修复、合并 PR 或测试通过本身不代表获得正式服发布许可。客户端上传开发包按目标使用 `pnpm --dir app run mp:upload:test` 或 `mp:upload:production`，默认 `mp:upload` 连接测试服；部署前核对实际目标 IP、域名、证书和环境配置，详见 [docs/deploy.md](docs/deploy.md#environments-and-release-policy)。

微信小程序自动化发布以成功上传开发包为完成标准；体验版设置与核对交后续人工处理，无需公众平台浏览器连接。完整上传规范见 [docs/weixin/platform-guidelines.md](docs/weixin/platform-guidelines.md)。

```bash
bash server/deploy.sh              # upload, build, restart on cloud
bash server/deploy.sh --seed       # also seed database
bash server/deploy.sh --logs       # tail remote logs
bash server/deploy.sh --down       # stop remote services
bash server/deploy.sh --status     # check service status
bash server/deploy.sh --ssh        # open SSH session
```

### H5 Testing (run from `app/`)
```bash
pnpm run dev:h5                 # H5 dev server at localhost:10086 (needs server running)
pnpm exec playwright test       # run Playwright smoke tests (needs H5 dev server running)
```
The H5 devServer proxies `/api/v1` to `localhost:3000`. Profile page shows phone login form in H5 mode.

**Playwright screenshots:** When using Playwright MCP to take screenshots, always save them to `.playwright/screenshots/` (e.g., `.playwright/screenshots/page-name.png`). This directory is gitignored.

### First-time Setup
Run `.\setup.ps1` from the repo root. It installs both app and server dependencies, copies `.env.example` to `.env` if needed, runs Prisma migrations/seed, and detects your LAN IP for the app's API base URL.

## Architecture

### App (`app/`)

**Framework:** Taro 4.2.1 + React 18 + TypeScript, targeting WeChat Mini Program and H5. Uses Webpack 5.91.0 as bundler.

**UI library:** NutUI React Taro (`@nutui/nutui-react-taro`). Components are auto-imported via `babel-plugin-import`. Use NutUI's default styling — do not add custom CSS overrides for NutUI components.

**State management:** Zustand (vanilla store pattern with `createStore` + `useStore` wrapper).

**File structure pattern:**
```
src/pages/{feature}/
  ├── {feature}.tsx        # Page component
  ├── {feature}.config.ts  # Page configuration
  └── {feature}.scss       # Page styles
```

**Component conventions:**
- Functional components only with React hooks.
- Taro lifecycle hooks: `useDidShow()`, `useDidHide()`, `useDidLoad()`.
- Taro components from `@tarojs/components` (View, Button, Text, etc.).
- Sass/SCSS for all styles, co-located with components.

**Imports:**
```typescript
// Taro core
import { useDidShow, useDidLoad } from '@tarojs/taro'
import { View, Button } from '@tarojs/components'

// UI components (auto-imported via babel-plugin-import)
import { Dialog, ConfigProvider } from '@nutui/nutui-react-taro'
```

**TypeScript:** Strict mode enabled. Target ES2017 with react-jsx transform. Use `defineAppConfig()` and `definePageConfig()` for type-safe config files.

**Key architectural patterns:**
- **Auth store** (`src/stores/auth.ts`): Central auth state. `userType` values: `0` = unselected, `1` = player, `2` = team, `9` = admin. Guest browsing is a separate session-only `isGuest` boolean (never persisted); the store writes to storage (key `tifo_auth`) only when `token && !isGuest`.
- **Guest guard** (`src/utils/guestGuard.ts`): `useGuestGuard().checkGuest()` returns `false` when `!isGuest && token`; otherwise it shows a login modal and, on confirm, `reLaunch`es to `/pages/profile/profile`. Call it before protected flows (chat, forms, cards).
- **Request layer** (`src/utils/request.ts`): Wraps `Taro.request` with Bearer token injection and 401 handling (clears auth → `reLaunch` to `/pages/profile/profile`). API base URL comes from `process.env.TARO_APP_SERVER_API_PATH`; `process.env.TARO_APP_SERVER_URL` is the origin used to resolve `/uploads/...` file URLs (both set via `.env.development` / `.env.production`).
- **Entry flow:** `app.tsx` restores auth in `useLaunch`. Unauthenticated launches, including shared links, relaunch to `pages/profile/profile` after the next render tick; authenticated launches keep their target (home by default). Login and role selection share the profile page. Each profile-page visit refreshes auth and opens the role picker only for logged-in accounts with no roles; dismissing it lasts for that visit. Guest-gated actions and 401s also redirect to the profile login.
- **Services** (`src/services/`): One `{domain}.service.ts` file per domain (auth, player, team, match, chat, card, admin, dict, file, job, application, favorite, ad-banner, profile-view, team-member). Each exports typed API call functions.
- **Page config:** Every page requires a co-located `.config.ts` file using `definePageConfig()`. New pages must also be registered in `src/app.config.ts`.

**Path alias:** `@/` → `src/` (configured in tsconfig.json and resolved via `tsconfig-paths-webpack-plugin`).

**Design width:** 375px. `pxtransform` auto-converts px to platform units. NutUI selectors (`nut-*`) are excluded from transform.

**NutUI conventions:**
- Prefer NutUI / Taro built-in components over custom elements. Only write custom components or SCSS when no existing component covers the need.
- Style NutUI components via their own props (e.g., `type`, `size`, `fill`, `background`) and CSS variables first. Only add custom SCSS as a last resort.
- `Row` + `Col` (24-column grid) for proportional layouts where columns need specific width ratios.
- `Space` for equal-spacing inline elements that keep their natural width (button rows, tag groups). Simpler than Row+Col — no Col nesting needed.
- `CellGroup` + `Cell` for list-style sections with titled headings.
- Rule of thumb: proportional columns → `Row + Col`; equal-gap inline items → `Space`; labeled list rows → `Cell`.

### Server (`server/`)

**Framework:** NestJS 11 with Express, TypeScript.

**Database:** MySQL via Prisma ORM. Schema in `server/prisma/schema.prisma` (27 models). Core: User, UserRole, PlayerProfile, TeamProfile, Match, Job. Relations/junctions: PlayerCareer, PlayerPositionRelation, PlayerTacticalRoleRelation, UserRoleRelation, TeamMember. Dictionaries: Position, TacticalRole, RoleCategory, Competition. Cards & files: CardTemplate, FileRecord, ImageBackup, AdBanner. Workflow & social: Application, Favorite, ProfileView, AuditLog, AdminPermission, PlayerDraft. Chat: ConversationState, Message.

**Auth:** JWT (Passport.js) with global `JwtAuthGuard`. Anonymous endpoints use `@Public()` decorator. WeChat login flow: client sends auth code → server calls `code2session` → returns JWT.

**Module structure** (`src/modules/`, 15 modules): auth, player, team, job, application, team-member, favorite, profile-view, match, dict, ad-banner, status-card, chat (self-hosted IM), file, admin. Each module follows NestJS conventions (controller + service + module).

**API convention:** A global response interceptor wraps every response as `{ code: 0, message: string, data: T }`. App-side checks `code !== 0` as error.

**Audit system:** PlayerProfile and TeamProfile have `auditStatus` field (0=unreviewed, 1=approved). Admin module manages review workflow with before/after audit logging.

**PII encryption:** Sensitive fields (e.g. `idNumber`) are encrypted at rest using AES-256-GCM via `server/src/common/utils/encryption.ts`. Encryption key comes from the `ENCRYPTION_KEY` environment variable (must be exactly 32 bytes).

**Design tokens:** `app/src/styles/tifo-variables.scss` defines the brand color system (soft/base/strong tiers). `app/src/app.scss` bridges these into `--tifo-*` and `--nutui-*` CSS variables for runtime theming.

### Admin (`admin/`)

**Framework:** React 19 + TypeScript + Vite 8. Web admin dashboard served at `/admin`.

**UI library:** Ant Design 5 + ProComponents (ProTable, ProForm, ProLayout, ProDescriptions).

**State management:** Zustand for auth state.

**HTTP:** Axios with JWT interceptor (`admin_token` localStorage key, separate from app's `tifo_auth`).

**Routing:** React Router v7 with `basename="/admin"`. AuthGuard requires an admin — `roles?.includes('admin')` with a legacy `userType === 9` fallback.

**Pages:** login, dashboard (stats cards), audit (player/team review lists + detail), users (list + edit), content (matches, jobs, applications, ad-banners, dict, files), settings (audit logs).

**Build and deploy:** `pnpm build` outputs to `admin/dist/`. Deploy copies `dist/*` to `server/public/admin/`, served by NestJS ServeStaticModule at `/admin`. Production: `https://cuji-dev.cloud/admin`.

## NutUI Documentation

Local NutUI reference docs live in `docs/reference/nutui/`. Check these first before consulting official docs. Start with `docs/reference/nutui/AGENTS.md`, then look up component-specific files in `docs/reference/nutui/components/`.

## Environment Variables

**App:** Set in `app/.env.development` / `app/.env.production`: `TARO_APP_SERVER_URL` (server origin, e.g. `http://localhost:3000`) and `TARO_APP_SERVER_API_PATH` (e.g. `/api/v1`). `app/config/index.ts` derives the build-time constants `TARO_APP_SERVER_API_PATH` (rewritten to an absolute URL for weapp), `TARO_APP_SERVER_WS_URL` (server origin with `http`→`ws`, for the chat socket), and `TARO_APP_ADMIN_URL`. (`TARO_APP_IM_SDK_APPID` still appears in the env files but is an unused leftover from the former Tencent IM integration.)

**Server:** Requires `DATABASE_URL`, `JWT_SECRET`, `WECHAT_APPID`, `WECHAT_SECRET`, `UPLOAD_DIR`, `ENCRYPTION_KEY`, `ADMIN_PHONE`. See `server/.env.example`.

**Server .env files:**
- `server/.env` — local development (not committed)
- `server/.env.production` — production secrets (not committed)
- `server/.env.example` — template with placeholders (committed)

## Testing

- **App tests:** Vitest, `pnpm test` from `app/`. Test files: `src/**/*.spec.ts`. Environment: node. Path alias `@/` works in tests.
- **App smoke tests:** Playwright, `pnpm exec playwright test` from `app/`. Tests in `smoke/h5-smoke.spec.ts`. Requires H5 dev server running on `localhost:10086`.
- **Server tests:** Jest, `pnpm test` from `server/`. Standard NestJS test patterns with `.spec.ts` files co-located with source.
- **Admin tests:** Vitest, `pnpm test` from `admin/`. Uses jsdom environment with @testing-library/react. Playwright E2E via `pnpm test:smoke`.

### Per-feature functional test standard (mandatory after each feature/phase)

After completing any feature or plan phase, run a **manual functional test through the running H5 app in the VS Code integrated browser** — not just unit tests. Procedure:

1. **Ensure the stack is up:** server on `:3000` (needs MySQL), then `cd app; pnpm run dev:h5` (H5 on `localhost:10086`, proxies `/api/v1` → `:3000`). Reuse the already-running dev servers if present; don't spawn duplicates.
2. **Open the relevant page(s) in the VS Code browser** (`open_browser_page` at `http://localhost:10086/#/pages/...`). The profile page exposes a phone-login form in H5 mode for logging in as the user type under test (player / team / admin).
3. **Exercise the new flow end-to-end** (navigate, tap, submit, verify lists/empty states/error toasts). Use `read_page` / `click_element` / `type_in_page` to drive it; capture a screenshot to `.playwright/screenshots/` for evidence.
4. **Validate the build:** `cd app; pnpm run build:weapp` must pass (the WeChat Mini Program is the primary target; H5 passing is not sufficient).
5. **Run touched-package unit tests** (`pnpm test` in app/server/admin as applicable).
6. Only after the functional test passes do you open the PR / move to the next phase. Record the test result (pass + screenshot path) in the PR description.

## Platform Considerations

- Primary target is WeChat Mini Program (`weapp`). Always validate builds with `pnpm run build:weapp`.
- Mini Programs have stricter runtime constraints than H5 — different API availability, no DOM access.
- CSS order warning noise during builds is a bundler concern, not a logic regression.
- NutUI components may need locale configuration via `ConfigProvider`.
- Check `config/index.ts` pxtransform settings when styling issues occur.

## Documentation

- `docs/architecture.md` - Cross-component architecture and system boundaries
- `docs/api.md` - App-to-server API surface and auth expectations
- `docs/data-model.md` - Shared entities and contract mapping
- `docs/implementation.md` - Integration patterns used across app and server
- `docs/deploy.md` - Deployment guide (Docker Compose, HTTPS, mini program upload)
- `docs/setup.md` - Workspace bootstrap and local development flow
- `docs/testing.md` - Validation strategy across both packages
- `docs/features.md` - Product feature inventory and owning code areas
- `docs/runbook.md` - Operational runbook (deploy, secrets, common issues, adding modules)
- `docs/decisions/` - Architecture Decision Records (Taro, Zustand, Prisma, NutUI)
- `docs/product/` - PRD and system design documents (system-design.md is historical)
- `docs/engineering/` - Engineering architecture, design system, migration, testing
- `docs/reference/` - NutUI and Taro component reference docs
- `docs/features/` - Feature design docs and task breakdowns
- `docs/schema/` - Database table JSON schemas (Prisma model exports)
- `docs/tasks/` - Completed task summaries
- `app/docs/AGENTS.md` - Frontend-specific orientation
- `server/docs/AGENTS.md` - Backend-specific orientation
- `admin/docs/AGENTS.md` - Admin panel orientation
