# AGENTS.md

This file provides guidance to GitHub Copilot and other AI coding agents when working with code in this repository.

## 找踢 Find Team 长期开发规范

本规范适用于整个仓库，包括新建的 Codex 任务。开始时先核实工作目录和适用指令，按任务范围阅读下方 Git、测试及模块文档。子目录规则可细化操作，遇到冲突时说明影响，不得从文档示例推定用户授权。

### 保护现有功能

- 以当前有效源码及用户未提交的成果为起点。修改前列出相关页面的入口、角色、业务能力、交互、数据和异常处理，修改后逐项对照。新增功能和整页重构都必须保留这些能力。
- 未经用户明确要求，不得删除、简化、替换或改变已有功能及交互，不得用早期交付代码或旧构建恢复页面。发现意外回退时查明相关提交和影响范围，不批量还原无关差异。
- 重要产品逻辑存在明显不同的实现方案时，先向用户说明对体验、历史数据、接口和维护的影响，明确需决定的事项。

### 先查复用，再设计实现

- 开发前按需求检查公共 UI、地区、日期时间、足球位置选择器、数据字典与枚举、表单校验、图片和文件上传、登录与权限、网络请求与后端接口、弹窗提示、页面样式及设计规范。查看实际调用页面与测试，确认组件能力和数据约定。能满足需求就直接复用，需要扩展时保护其他调用方。禁止未经检查重复开发或用系统默认控件替换定制交互。
- 招募覆盖地区优先复用 `CoveragePicker` 和 `PlayerRegionFilter`，保留全国、全省、全市及直辖市全市、确认、取消与回显。不得改成强制选区县的原生滚轮或补默认区县。试训地点、球员资料、发现页筛选等按各自业务要求处理。
- 沿用找踢品牌色、字体、圆角、按钮、间距及布局，优先使用已有设计规范和样式变量。同类功能保持一致交互，禁止借新增功能更改无关页面视觉。

### 前后端兼容

- 改表单前核对请求封装、接口定义、后端 DTO、校验、存储结构及历史样例，区分本地代码、远程主线和目标环境已部署版本。字段、枚举、编码、空值和清除语义均须有依据，不猜测。
- 对照新增、编辑、保存、预览、发布、列表、详情和筛选的数据流，确保历史数据可读、可回显，AI 填写与手填兼容。不得删除校验、伪造数据、静默丢弃字段或隐藏错误。需要后端配合时列出具体接口、字段、迁移和联调条件；区分真实响应和本地复现。

### 环境和安全

- 日常默认在本地使用测试配置。构建前核对命令、环境变量、实际 HTTP 和 WebSocket 目标及输出目录。微信优先执行 `pnpm --dir app run build:weapp:test`，核对编译产物与开发者工具所开路径，区分构建成功、目录同步与模拟器实际加载。
- 未经用户对相应操作明确授权，不操作正式服务器、正式数据库或真实用户数据，不部署服务器、不上传微信版本、不提交审核、不发布。构建、部署、上传、审核、发布和 Git 推送分别按授权范围执行。
- API Key、私钥、密码和令牌等只保存在受保护的本地后端配置或密钥服务中。严禁提交到 Git、写入前端、客户端产物、日志或截图。检查暂存差异，示例只使用占位符，排查及测试使用脱敏或合成数据。

### 执行效率与交付

- 简单任务直接执行，优先查相关文件，结构未变不反复全量扫描。独立检查尽可能并行，网络和本机服务检查设置合理超时，长时间阻塞时主动说明原因、进度及下一步。
- 完成功能开发后简明汇报完成内容、主要页面与组件、复用项、原有功能和交互有无变化、回归结果、遗留问题、技术人员配合项、实际体验和验收步骤。明确区分已通过、失败和未测试，说明未测原因，不能将未验证的流程称为正常。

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

When docs and code disagree, **the code wins** — fix related docs within the authorized scope.

## Code Style

**极简原则 — 追求最少代码量：**
- **零重复**：任何出现两次以上的逻辑、样式、类型定义必须抽取复用。在本次授权范围内重构，保留原有行为，不扩大改动范围。
- **TypeScript 复用**：共用类型提到 `types/` 或就近共享文件；善用 `Pick`、`Omit`、`Partial`、泛型减少类型重复。
- **SCSS 复用**：共用样式提取为 mixin/placeholder（`%`）或拆到共享 `.scss` 文件 `@import`；避免在多个文件中写相同的选择器和属性。
- **组件复用**：可复用的 UI 片段提取为组件放 `components/`，页面间共享的布局/逻辑抽成 hooks。
- **简洁优先**：能一行写完的不要三行；能用声明式的不要命令式；能用现有工具函数的不要手写。

## Preferred Skills

See [SKILLS.md](SKILLS.md) for the slash commands used in this project.

## Git Workflow

- 每次新任务先用 `pwd`、`git rev-parse --show-toplevel`、`git status -sb` 和 `git log -1` 核实源码根目录、当前分支、工作区和基线。遇到多份源码、嵌套 Git 或多个构建目录时核对远程、跟踪文件及构建配置。本机以 `FindTeam/latest` 单体仓库为准，从仓库根执行 Git，避免误用父目录旧 app 或 app 内嵌仓库。
- 关注 `origin/main` 相关变更，发现更新先比较提交、文件和业务影响。未取得最新远程信息时注明基线及限制。未经确认不得用远程覆盖本地，不擅自强制重置、强制推送、删代码或自动合并冲突。重要功能和大范围重构前建立可核验的本地 Git 恢复点，另行保护未提交成果，不夹带密钥或无关改动。

- **个人开发分支为 `feature/yudong`**。在本仓库根目录执行 Git 操作，先核对工作区和分支，保留 `r-develop` 作为历史分支。按逻辑拆分本地提交。同步前先获取并比较 `origin/main`，有冲突时先说明。
- **默认仅在本地工作**。完成修改和验证后汇报结果，等待用户明确要求上传。未经用户本次明确指示，不推送任何分支、不创建 PR、不更新远端 `main`。纯文档改动也适用。
- **远端主线**为 GitHub `origin`（`https://github.com/Allenccczh/tifo.git`）的 `origin/main`。用户要求上传时先核对远端最新状态及本地待上传提交，按用户指定范围操作，保留提交历史。
- **代码审查**由独立 subagent 完成，个人开发的修正仍追加提交到 `feature/yudong`。如用户要求走 PR，说明改动范围及验证结果，使用 merge commit 合并，禁止 squash merge 和 rebase merge。Copilot Review 暂停。
- **旧 Gitea 已弃用**。禁止从 `gitea` 或 `gitea-main` 拉取、切分支、合并或向其推送。

## Common Commands

### App (run from `app/`)
```bash
pnpm install                    # install dependencies
pnpm test                       # run vitest unit tests
pnpm run dev:weapp              # dev build for WeChat Mini Program (watch mode)
pnpm run build:weapp:test       # default WeChat test build, no upload
pnpm run build:weapp            # production build for WeChat Mini Program
pnpm run dev:h5                 # dev build for H5/web (watch mode)
```

### Server (run from `server/`)

**Prerequisite:** MySQL must be reachable at `localhost:3306` before `start:dev` / `test:e2e` / migrations. Locally, start Docker Desktop and the standalone `cuji-mysql` container:

```bash
# Set MYSQL_ROOT_PASSWORD and MYSQL_PASSWORD securely in the local shell environment first.
docker run -d --name cuji-mysql -e MYSQL_ROOT_PASSWORD -e MYSQL_DATABASE=cuji -e MYSQL_USER=cuji_app -e MYSQL_PASSWORD -p 3306:3306 -v cuji_mysql_data:/var/lib/mysql mysql:8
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

**发布顺序（2026-11-02 更新）：** 仅在用户明确授权部署时，先部署到测试服 `49.233.75.47`（独立目录 `/home/ubuntu/cuji-test/server`，`dev.cuji-dev.cloud`）验证；测试通过并获得用户对本次正式发布的明确许可后，才允许更新正式服 `49.233.75.47`（`cuji-dev.cloud`）。开发、修复、合并 PR 或测试通过本身不代表获得正式服发布许可。客户端上传开发包按目标使用 `pnpm --dir app run mp:upload:test` 或 `mp:upload:production`，默认 `mp:upload` 连接测试服；部署前核对实际目标 IP、域名、证书和环境配置，详见 [docs/deploy.md](docs/deploy.md#environments-and-release-policy)。

仅在明确授权上传时，微信小程序自动化上传以成功上传开发包为完成标准；体验版设置与核对交后续人工处理，无需公众平台浏览器连接。完整上传规范见 [docs/weixin/platform-guidelines.md](docs/weixin/platform-guidelines.md)。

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

**App:** Set in `app/.env.test` / `app/.env.development` / `app/.env.production`: `TARO_APP_SERVER_URL` (server origin, e.g. `http://localhost:3000`) and `TARO_APP_SERVER_API_PATH` (e.g. `/api/v1`). `app/config/index.ts` derives the build-time constants `TARO_APP_SERVER_API_PATH` (rewritten to an absolute URL for weapp), `TARO_APP_SERVER_WS_URL` (server origin with `http`→`ws`, for the chat socket), and `TARO_APP_ADMIN_URL`. (`TARO_APP_IM_SDK_APPID` still appears in the env files but is an unused leftover from the former Tencent IM integration.)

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

### Per-feature functional test standard（每次开发完成后按影响范围回归）

- 对照修改前清单，逐项检查原功能与交互、公共组件复用、保存与回显、历史记录、登录及游客权限、AI 与手填、跳转与返回、接口及控制台错误，以及其他角色和关联页面。不能只测新增功能。
- 按影响范围选择用例。纯文档改动检查内容、冲突及差异即可。局部改动优先跑相关测试，公共组件、跨端改动或大范围重构扩大覆盖，按需全量测试与编译。
- 功能开发或阶段交付需验证实际操作链路，适用时按下列流程做 H5 手动验证。微信特有能力须在对应模拟器或真机核对。环境受限时完成可做的验证并明确未测项，不以单元测试代替实际体验。

1. **Ensure the stack is up:** server on `:3000` (needs MySQL), then `cd app; pnpm run dev:h5` (H5 on `localhost:10086`, proxies `/api/v1` → `:3000`). Reuse the already-running dev servers if present; don't spawn duplicates.
2. **Open the relevant page(s) in the VS Code browser** (`open_browser_page` at `http://localhost:10086/#/pages/...`). The profile page exposes a phone-login form in H5 mode for logging in as the user type under test (player / team / admin).
3. **Exercise the new flow end-to-end** (navigate, tap, submit, verify lists/empty states/error toasts). Use `read_page` / `click_element` / `type_in_page` to drive it; capture a screenshot to `.playwright/screenshots/` for evidence.
4. **Validate affected WeChat builds:** `pnpm --dir app run build:weapp:test` must pass (the WeChat Mini Program is the primary target; H5 passing is not sufficient).
5. **Run relevant touched-package unit tests** (`pnpm test` in app/server/admin as applicable).
6. Record the functional test result and screenshot path in the local handoff before moving to the next phase. Include them in the PR description if the user requests a PR.

## Platform Considerations

- Primary target is WeChat Mini Program (`weapp`). Use the test build above for WeChat validation.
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
