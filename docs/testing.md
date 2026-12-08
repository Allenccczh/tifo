# TiFo testing

## Overview

Testing is split by package.

- The app uses Vitest with node environment.
- The server uses Jest for unit tests and supertest for E2E tests.
- The admin panel uses Vitest with jsdom environment and @testing-library/react.

## Test coverage summary

- **App:** 17 test files (Vitest)
- **Server:** 22 unit test files + 5 E2E test files (Jest + supertest)
- **Admin:** unit tests (Vitest + jsdom) + Playwright E2E smoke tests

## App validation

- Run `pnpm test` in `app/` for unit tests.
- Run `pnpm run build:weapp` in `app/` for the primary target build.
- Treat CSS order warnings from the Taro build as bundler noise unless behavior regresses.

Current notable coverage includes auth and utility tests such as `app/src/stores/auth.spec.ts`, `app/src/utils/guestGuard.spec.ts`, and `app/src/utils/helpers.spec.ts`.

## Server validation

- Run `pnpm test` in `server/` for NestJS unit tests.
- Run `pnpm run build` in `server/` to catch type-level regressions.

Module-specific controller specs already exist for at least player and team controllers.

### Server API E2E Tests

```bash
cd server && pnpm run test:e2e
```

Tests use supertest with a real database. Test files in `server/test/*.e2e-spec.ts` cover auth, dict, player, match, and file-backup endpoints.

## H5 Testing Workflow

The app supports H5 (web) mode for faster development testing, bypassing the need for WeChat Developer Tools.

**Start the H5 dev environment:**
```bash
# Terminal 1: Start backend
cd server && pnpm run start:dev

# Terminal 2: Start H5 frontend
cd app && pnpm run dev:h5
```

Open `http://localhost:10086` in browser. The devServer proxies `/api/v1/*` to `localhost:3000`.

**H5 Login:** The profile page shows a phone number login form in H5 mode (not WeChat button). Use any seeded phone number (e.g. `13800000000` for admin).

**AI-Driven E2E Testing:** GitHub Copilot uses MCP Playwright to control the browser. See `docs/engineering/e2e-testing-runbook.md` for test scenarios.

### Playwright smoke tests *Updated: 2026-03-29*

Automated smoke tests validate basic H5 page rendering via Playwright:

```bash
cd app && pnpm exec playwright test
```

Tests live in `app/smoke/h5-smoke.spec.ts`. Configuration in `app/playwright.config.ts` targets Chromium at `localhost:10086`. Tests verify page loads, tab navigation, and essential UI elements render without crashing.

Requires the H5 dev server running (`pnpm run dev:h5`).

## Admin validation

### Unit tests

```bash
cd admin && pnpm test           # watch mode
cd admin && pnpm test:run       # single run (CI)
cd admin && pnpm test:coverage  # with coverage report
```

Tests cover auth store, Axios interceptors, auth/admin services, AuthGuard, and page rendering. Uses jsdom with `@testing-library/react`. Config in `admin/vitest.config.ts`, setup in `admin/src/test-setup.ts` (mocks localStorage and window.matchMedia for Ant Design).

### Playwright smoke tests

```bash
cd admin && pnpm test:smoke
```

Tests in `admin/smoke/`. Configuration in `admin/playwright.config.ts` targets Chromium at `localhost:5173`. Playwright config can auto-start both the server and admin dev server via `webServer` entries.

## Manual checks

- Confirm guest browse works on the app home tabs.
- Confirm protected routes still redirect guests to the profile page.
- Confirm login, role selection, and profile review submission work end to end.
- Confirm chat conversations, history, real-time delivery, and reconnect work before opening a chat room.

## Related docs

- `setup.md` for the commands and environment needed to run validation
- `../app/docs/testing.md` for app-side checks
- `../server/docs/testing.md` for backend-side checks