# Testing Workflow Improvement — Task List

## Tasks

### Phase 1: H5 Development Mode + Dev Login

**Status**: Complete
**Progress**: 9/9 tasks complete (100%)
**Phase Started**: 2026-03-28
**Phase Completed**: 2026-03-28

- [x] 1.0 Configure H5 devServer proxy and API URL override
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-1 requirements
    - `app/docs/AGENTS.md` — Frontend orientation
    - `app/docs/architecture.md` — Build config, Taro setup
    - `app/docs/setup.md` — Dev environment setup
    - `docs/architecture.md` — System-wide architecture
    - `docs/setup.md` — Workspace bootstrap
  - [x] 1.1 Add H5 devServer config with proxy rules in `app/config/dev.ts`
    - Modify the `h5: {}` block to add `devServer` with `port: 10086` and proxy rules:
      - `/api/v1` → `http://localhost:3000/api/v1` (changeOrigin: true)
      - `/uploads` → `http://localhost:3000/uploads` (changeOrigin: true)
    - Reference existing file: `app/config/dev.ts` (currently empty h5 block at line 8)
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 1.2 Override TARO_APP_API for H5 builds in `app/config/index.ts`
    - After the `defineConstants` loop (after line 30), add: if `process.env.TARO_ENV === 'h5'`, override `defineConstants['process.env.TARO_APP_API']` to `JSON.stringify('/api/v1')`
    - This makes H5 builds use relative URLs (proxied), while weapp builds keep the LAN IP from `.env.development`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 1.3 Verify H5 dev server starts and API proxy works
    - Start server: `cd server && pnpm run start:dev`
    - Start H5: `cd app && pnpm run dev:h5`
    - Open `http://localhost:10086` — home page should load, network requests to `/api/v1/*` should succeed via proxy
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

- [x] 2.0 Implement dev-only login endpoint (server)
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-2 requirements
    - `server/docs/AGENTS.md` — Backend orientation
    - `server/docs/architecture.md` — Module structure, auth patterns
    - `server/docs/implementation.md` — Service patterns, DTO conventions
    - `docs/api.md` — API surface and auth expectations
    - `docs/data-model.md` — User model schema
  - [x] 2.1 Create `DevLoginDto` in `server/src/modules/auth/dto/dev-login.dto.ts`
    - Single field: `phone: string` with `@IsString()` and `@IsNotEmpty()` validators
    - Follow the exact same pattern as `wechat-login.dto.ts` in the same directory
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 2.2 Add `loginByPhone(phone)` method to `server/src/modules/auth/auth.service.ts`
    - Find user by phone: `this.prisma.user.findFirst({ where: { phone } })`
    - If not found, create: `this.prisma.user.create({ data: { openid: \`dev_${phone}\`, phone, userType: 0 } })`
    - Sign JWT: `this.jwtService.sign({ sub: user.id, userType: user.userType })`
    - Return same shape as `loginByWechat`: `{ token, userId, userType, nickname, avatarUrl, phone }`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 2.3 Add `POST login/dev` endpoint to `server/src/modules/auth/auth.controller.ts`
    - Decorate with `@Public()` and `@Post('login/dev')`
    - Accept `@Body() dto: DevLoginDto`
    - Guard: if `process.env.NODE_ENV === 'production'`, throw `ForbiddenException('Dev login is not available in production')`
    - Import `ForbiddenException` from `@nestjs/common` and `DevLoginDto` from `./dto/dev-login.dto`
    - Call `this.authService.loginByPhone(dto.phone)`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 2.4 Verify dev login endpoint with curl
    - `curl -X POST http://localhost:3000/api/v1/auth/login/dev -H "Content-Type: application/json" -d '{"phone":"13800000000"}'`
    - Should return `{ code: 0, data: { token: "...", userId: ..., ... } }`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

- [x] 3.0 Implement H5 login form (app)
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-3 requirements, Design Considerations section
    - `app/docs/AGENTS.md` — Frontend orientation
    - `app/docs/architecture.md` — Component patterns, state management
    - `app/docs/implementation.md` — Service layer, auth store usage
    - `docs/reference/nutui/components/nutui-input-summary.md` — NutUI Input component usage
  - [x] 3.1 Add `loginByPhone` function to `app/src/services/auth.service.ts`
    - Add: `export function loginByPhone(phone: string): Promise<LoginResponse> { return post<LoginResponse>('/auth/login/dev', { phone }) }`
    - Place after the existing `loginByWechat` function
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 3.2 Create H5 login form component at `app/src/components/h5-login-form/H5LoginForm.tsx`
    - Props: `onLoginSuccess(response: LoginResponse): void`
    - State: `phone: string`, `loading: boolean`
    - Render NutUI `Input` (`type="tel"`, placeholder="请输入手机号") and `Button` (`type="primary"`, block, loading state)
    - On submit: call `authService.loginByPhone(phone)`, on success call `onLoginSuccess`, on error show `Taro.showToast`
    - Follow existing component patterns (functional component, NutUI styling via props only)
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 3.3 Integrate H5 login form into `app/src/pages/profile/profile.tsx`
    - In the guest/unauthenticated block (lines 121-133), add platform check:
      - `const isH5 = process.env.TARO_ENV === 'h5'` (compile-time constant)
      - If `isH5`: render `<H5LoginForm onLoginSuccess={handleH5Login} />`
      - Else: keep existing `<Button openType="getPhoneNumber" ...>`
    - Create `handleH5Login` function that mirrors `handleGetPhoneNumber` logic: calls `setAuth(...)`, shows role popup if `userType === 0`
    - Import `H5LoginForm` and `LoginResponse` type
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 3.4 Verify end-to-end H5 login flow
    - Open `http://localhost:10086` in browser, navigate to profile tab
    - Should see phone input (not WeChat button)
    - Enter `13800000000`, click login -> should succeed and show profile
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 3.5 Update documentation
    - Update `docs/testing.md` — add H5 testing workflow section
    - Update `docs/setup.md` — add H5 dev server start instructions
    - Update `docs/api.md` — document `POST /auth/login/dev` endpoint
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 3.6 Create phase completion summary
    - Create `docs/tasks/TASK-PHASE1-H5-DEV-LOGIN-COMPLETION-SUMMARY.md`
    - Include: what was implemented, design decisions, key files created/modified, verification done
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

**Parallelization note for Phase 1:**
- Tasks 1.0, 2.0 sub-tasks are sequential (1.1->1.2->1.3, then 2.1->2.2->2.3->2.4)
- However, **1.0 and 2.0 can run as Parallel Group A** since H5 config and server endpoint are independent
- Task 3.0 depends on both 1.0 and 2.0 completing (needs H5 running + dev endpoint available)
- Within 3.0: 3.1 and 3.2 are independent (**Parallel Group B**), then 3.3 depends on both, then 3.4->3.5->3.6 are sequential

---

### Phase 2: MCP Playwright AI Testing Runbook

**Status**: Complete
**Progress**: 2/2 tasks complete (100%)
**Phase Started**: 2026-03-28
**Phase Completed**: 2026-03-28

- [x] 4.0 Write E2E testing runbook for MCP Playwright
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-4 requirements
    - `docs/engineering/testing.md` — Existing testing documentation
    - `docs/testing.md` — Project-level testing overview
    - `app/docs/AGENTS.md` — Frontend page structure
    - `docs/architecture.md` — System architecture
  - [x] 4.1 Create `docs/engineering/e2e-testing-runbook.md`
    - Document prerequisites: server running (`pnpm run start:dev`), H5 running (`pnpm run dev:h5`), DB seeded (`pnpm run db:setup`)
    - Document 5+ test scenarios with step-by-step MCP Playwright tool calls and expected outcomes:
      1. Home page browse (public) — navigate, snapshot, verify tabs/cards/API calls
      2. Dev login flow — fill phone, click login, verify authenticated state
      3. Authenticated navigation — player detail, match detail pages
      4. Profile grid actions — navigate to edit forms
      5. Guest guard behavior — verify blocked actions show modal
    - Document error checking patterns (console messages, network requests)
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 4.2 Create phase completion summary
    - Create `docs/tasks/TASK-PHASE2-E2E-RUNBOOK-COMPLETION-SUMMARY.md`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

**Parallelization note for Phase 2:** This phase is documentation-only with a single substantive task. No parallelization possible.

---

### Phase 3: API E2E Tests (Server)

**Status**: Complete
**Progress**: 8/8 tasks complete (100%)
**Phase Started**: 2026-03-28
**Phase Completed**: 2026-03-28

- [x] 5.0 Set up server E2E test infrastructure
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-5 requirements
    - `server/docs/AGENTS.md` — Backend orientation
    - `server/docs/architecture.md` — Module structure, middleware pipeline
    - `server/docs/testing.md` — Existing test patterns
    - `docs/api.md` — API endpoints and auth expectations
    - `docs/data-model.md` — Database schema
  - [x] 5.1 Create `server/test/jest-e2e.json` config
    - Config: `moduleFileExtensions: ["js","json","ts"]`, `rootDir: ".."`, `testEnvironment: "node"`, `testRegex: ".e2e-spec.ts$"`, `transform: { "^.+\\.(t|j)s$": "ts-jest" }`
    - This file is already referenced by the existing `test:e2e` script in `server/package.json`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 5.2 Create `server/test/test-utils.ts` — NestJS app bootstrap helper
    - Function `createTestApp()` that creates a NestJS test app matching `main.ts` setup:
      - Import `AppModule`
      - Set global prefix `api/v1`
      - Apply `globalValidationPipe` (from `server/src/common/pipes/validation.pipe.ts`)
      - Apply `ResponseInterceptor` (from `server/src/common/interceptors/response.interceptor.ts`)
      - Apply `HttpExceptionFilter` (from `server/src/common/filters/http-exception.filter.ts`)
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 5.3 Create `server/test/auth-helper.ts` — test authentication helper
    - Function `getTestToken(app, phone)`: calls `POST /api/v1/auth/login/dev` via supertest, returns the JWT token string
    - Depends on the dev login endpoint from Phase 1 task 2.0
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

- [x] 6.0 Write API E2E test files
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-5 requirements
    - `server/docs/AGENTS.md` — Backend orientation
    - `server/docs/implementation.md` — Controller/service patterns
    - `docs/api.md` — All API endpoints
    - `docs/data-model.md` — Database models and relationships
  - **Parallel Group A** (after 5.0 completes — all test files are independent of each other):
    - [x] 6.1 Create `server/test/auth.e2e-spec.ts`
      - Test cases:
        - `POST /api/v1/auth/login/dev` with valid phone -> 201, returns `{ code: 0, data: { token, userId, ... } }`
        - `POST /api/v1/auth/login/dev` with empty body -> 400 validation error
        - `GET /api/v1/auth/profile` without token -> 401
        - `GET /api/v1/auth/profile` with valid token -> 200, returns user data
        - `PUT /api/v1/auth/user-type` with valid token -> 200, returns new token
      - Use `createTestApp()` in `beforeAll`, `app.close()` in `afterAll`
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 6.2 Create `server/test/dict.e2e-spec.ts`
      - Test cases (all `@Public()`, no auth needed):
        - `GET /api/v1/dict/positions` -> 200, returns array
        - `GET /api/v1/dict/tactical-roles` -> 200, returns array
        - `GET /api/v1/dict/competitions` -> 200, returns array
        - `GET /api/v1/dict/role-categories` -> 200, returns array
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 6.3 Create `server/test/player.e2e-spec.ts`
      - Test cases:
        - `GET /api/v1/players` (public) -> 200, returns paginated list
        - `GET /api/v1/players/:id` (public) -> 200 or 404
        - `GET /api/v1/players/me` with auth -> 200 or 404 (no profile yet)
      - Use `getTestToken()` for authenticated tests
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 6.4 Create `server/test/match.e2e-spec.ts`
      - Test cases:
        - `GET /api/v1/matches` (public) -> 200, returns paginated list
        - `GET /api/v1/matches?status=...` -> 200, filtered results
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
  - [x] 6.5 Run `pnpm run test:e2e` and verify all tests pass
    - Fix any failures before proceeding
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 6.6 Update documentation
    - Update `server/docs/testing.md` — add E2E test section, how to run, test patterns
    - Update `docs/testing.md` — add server E2E testing section
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 6.7 Create phase completion summary
    - Create `docs/tasks/TASK-PHASE3-API-E2E-TESTS-COMPLETION-SUMMARY.md`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

---

### Phase 4: Unit Test Enhancement

**Status**: Complete
**Progress**: 10/10 tasks complete (100%)
**Phase Started**: 2026-03-28
**Phase Completed**: 2026-03-28

- [x] 7.0 Upgrade Vitest config and create test setup
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-6 requirements
    - `app/docs/AGENTS.md` — Frontend orientation
    - `app/docs/testing.md` — Existing test patterns
    - `app/docs/architecture.md` — Component structure, Taro patterns
    - `docs/testing.md` — Project-level testing overview
  - [x] 7.1 Update `app/vitest.config.ts`
    - Change `environment: 'node'` -> `environment: 'jsdom'`
    - Change `include` to `['src/**/*.spec.ts', 'src/**/*.spec.tsx']` (add `.tsx` support)
    - Add `setupFiles: ['./src/test-setup.ts']`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 7.2 Create `app/src/test-setup.ts` global mock file
    - Mock `@tarojs/taro` default export: `navigateTo`, `redirectTo`, `reLaunch`, `switchTab`, `showToast`, `showLoading`, `hideLoading`, `showModal`, `login`, `request`, `uploadFile`, `setStorageSync`, `getStorageSync`, `removeStorageSync`, `getEnv` (returns `'WEB'`), `ENV_TYPE: { WEB: 'WEB', WEAPP: 'WEAPP' }`
    - Mock named exports: `useLoad`, `useLaunch`, `useDidShow` (call callbacks immediately)
    - Mock `@tarojs/components`: `View` -> `div`, `Text` -> `span`, `Input` -> `input`, `Button` -> `button`, `Image` -> `img`, `ScrollView` -> `div`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 7.3 Verify existing tests still pass with jsdom environment
    - Run `cd app && pnpm test` — all existing tests (auth.spec.ts, guestGuard.spec.ts, helpers.spec.ts, dict.service.spec.ts) should pass
    - Fix any breakage from environment change
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

- [x] 8.0 Add new app unit tests
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-6.3 requirements
    - `app/docs/AGENTS.md` — Frontend orientation
    - `app/docs/implementation.md` — Service layer, request utility, auth patterns
    - `app/docs/testing.md` — Existing test patterns and examples
  - **Parallel Group A** (after 7.0 completes — all test files are independent):
    - [x] 8.1 Create `app/src/utils/request.spec.ts`
      - Mock `@tarojs/taro` `request` and `uploadFile`
      - Mock `@/stores/auth` to provide/not provide token
      - Test cases: correct URL construction (relative + absolute), Bearer token header injection, 401 handling (clears auth, redirects), error response extraction, upload function
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 8.2 Create `app/src/services/auth.service.spec.ts`
      - Mock `@/utils/request` (post, get, put)
      - Test cases: `loginByWechat` calls correct endpoint with params, `loginByPhone` calls `/auth/login/dev`, `getProfile` calls GET, `setUserType` calls PUT, `updateProfile` calls PUT
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 8.3 Create `app/src/pages/home/home-filtering.spec.ts`
      - Pure logic tests (no DOM needed) for filter utility functions:
        - `createDefaultFilters` returns expected shape
        - `getActiveFilterCount` counts correctly
        - `getRegionSummary` formats region text
        - `resolveDatePreset` converts presets to date ranges
        - `buildFilterSections` creates correct section configs
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 8.4 Create `app/src/components/app-tabbar/app-tabbar.spec.tsx`
      - Component test with jsdom
      - Test cases: renders four tab items, highlights current tab based on `current` prop, calls `Taro.redirectTo` with correct URL on tab click
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
  - [x] 8.5 Run `pnpm test` and verify all app tests pass
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

- [x] 9.0 Add server unit tests for auth module
  - **Relevant Documentation:**
    - `docs/features/testing-workflow/design.md` — FR-6.4 requirements
    - `server/docs/AGENTS.md` — Backend orientation
    - `server/docs/testing.md` — Existing test patterns (player.controller.spec.ts, team.controller.spec.ts)
    - `server/docs/implementation.md` — Service patterns, DTO conventions
  - **Parallel Group B** (independent of app tests in 8.0):
    - [x] 9.1 Create `server/src/modules/auth/auth.service.spec.ts`
      - Mock `PrismaService`, `JwtService`, `WechatService`
      - Test cases: `loginByWechat` calls code2session + creates user + signs JWT, `loginByPhone` finds/creates user by phone, `getProfile` returns user or throws, `setUserType` updates and returns new token, `updateProfile` updates nickname/avatar
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
    - [x] 9.2 Create `server/src/modules/auth/auth.controller.spec.ts`
      - Mock `AuthService`
      - Test cases: `loginByWechat` delegates to service, `loginDev` delegates to service (and throws in production), `getProfile` passes user.id, `setUserType` passes user.id + dto
      - Follow pattern from existing `player.controller.spec.ts`
      - **Started**: 2026-03-28
      - **Completed**: 2026-03-28
      - **Duration**: —
  - [x] 9.3 Run `pnpm test` and verify all server tests pass
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 9.4 Update documentation
    - Update `app/docs/testing.md` — add jsdom setup, component test patterns, test-setup.ts usage
    - Update `server/docs/testing.md` — add auth module test section
    - Update `docs/testing.md` — update test coverage summary
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —
  - [x] 9.5 Create phase completion summary
    - Create `docs/tasks/TASK-PHASE4-UNIT-TESTS-COMPLETION-SUMMARY.md`
    - **Started**: 2026-03-28
    - **Completed**: 2026-03-28
    - **Duration**: —

**Parallelization note for Phase 4:**
- 7.0 must complete first (vitest config + test setup)
- After 7.0: **Parallel Group A** (8.1, 8.2, 8.3, 8.4) — all app test files are independent
- **Parallel Group B** (9.1, 9.2) — server tests are independent of app tests, can run in parallel with Group A
- 8.5 depends on Group A, 9.3 depends on Group B
- 9.4 and 9.5 are sequential after all tests pass

---

## Cross-Phase Parallelization

```
Phase 1 (H5 + Dev Login) ──→ Phase 2 (Runbook) ──→ Done
         │
         └──→ Phase 3 (API E2E) ──→ Done

Phase 4 (Unit Tests) ──────────────→ Done  [independent, can parallel with Phase 1]
```

- **Phase 1 -> Phase 2**: Sequential (runbook needs H5 + login working)
- **Phase 1 -> Phase 3**: Sequential (E2E tests use dev login endpoint)
- **Phase 4**: Independent of all other phases, can run in parallel with Phase 1
- **Phase 2 and Phase 3**: Can run in parallel after Phase 1 completes
