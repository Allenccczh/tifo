# Testing Workflow Improvement — Completion Summary

**Completed**: 2026-03-28

## What Was Implemented

Four testing scenarios to replace the WeChat Developer Tools dependency:

### Phase 1: H5 Development Mode + Dev Login
- **H5 devServer proxy**: `app/config/dev.ts` now configures port 10086 with proxy rules for `/api/v1` and `/uploads` to `localhost:3000`
- **H5 API URL override**: `app/config/index.ts` auto-sets `TARO_APP_API=/api/v1` for H5 builds (weapp builds unaffected)
- **Dev login endpoint**: `POST /api/v1/auth/login/dev` accepts `{ phone }`, returns JWT. Dev-only (production returns 403)
- **H5 login form**: `H5LoginForm` component with NutUI Input + Button, integrated into `profile.tsx` with `process.env.TARO_ENV === 'h5'` compile-time check

### Phase 2: MCP Playwright AI Testing Runbook
- `docs/engineering/e2e-testing-runbook.md` with 7 test scenarios, tool reference, and error checking patterns

### Phase 3: API E2E Tests
- `server/test/jest-e2e.json` config (referenced by existing `test:e2e` script)
- `server/test/test-utils.ts` — NestJS test app bootstrap matching `main.ts` pipeline
- `server/test/auth-helper.ts` — JWT token helper for authenticated tests
- 4 E2E test files: auth, dict, player, match (13 test cases)

### Phase 4: Unit Test Enhancement
- App Vitest switched to jsdom environment with `test-setup.ts` global mocks
- 4 new app test files: request.spec.ts (22), auth.service.spec.ts (8), home-filtering.spec.ts (28), app-tabbar.spec.tsx (9)
- 2 new server test files: auth.service.spec.ts (14), auth.controller.spec.ts (6)

## Test Results

| Package | Files | Tests | Status |
|---------|-------|-------|--------|
| App (Vitest) | 8 | 86 | All passing |
| Server unit (Jest) | 4 | 26 | All passing |
| Server E2E (Jest) | 4 | 13 | Requires running DB |

## Key Files Created/Modified

### New files (17)
- `server/src/modules/auth/dto/dev-login.dto.ts`
- `app/src/components/h5-login-form/H5LoginForm.tsx`
- `app/src/test-setup.ts`
- `app/src/utils/request.spec.ts`
- `app/src/services/auth.service.spec.ts`
- `app/src/pages/home/home-filtering.spec.ts`
- `app/src/components/app-tabbar/app-tabbar.spec.tsx`
- `server/src/modules/auth/auth.service.spec.ts`
- `server/src/modules/auth/auth.controller.spec.ts`
- `server/test/jest-e2e.json`
- `server/test/test-utils.ts`
- `server/test/auth-helper.ts`
- `server/test/auth.e2e-spec.ts`
- `server/test/dict.e2e-spec.ts`
- `server/test/player.e2e-spec.ts`
- `server/test/match.e2e-spec.ts`
- `docs/engineering/e2e-testing-runbook.md`

### Modified files (7)
- `app/config/dev.ts` — H5 devServer + proxy
- `app/config/index.ts` — H5 API URL override
- `app/vitest.config.ts` — jsdom + .tsx + setupFiles
- `app/src/services/auth.service.ts` — loginByPhone
- `app/src/pages/profile/profile.tsx` — H5 login form integration
- `server/src/modules/auth/auth.service.ts` — loginByPhone method
- `server/src/modules/auth/auth.controller.ts` — POST login/dev endpoint

## Design Decisions

1. **Compile-time platform check**: Used `process.env.TARO_ENV === 'h5'` instead of runtime `Taro.getEnv()`. Webpack dead-code elimination removes the unused branch per platform.
2. **Dev login with synthetic openid**: `dev_${phone}` prefix prevents collision with real WeChat openids.
3. **No Playwright project dependency**: AI testing uses MCP Playwright tools (already available in GitHub Copilot), avoiding package bloat.
4. **Shared dev database for E2E tests**: Simpler than a separate test DB. Unique phone numbers per test prevent conflicts.
