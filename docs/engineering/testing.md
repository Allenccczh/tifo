# TiFo Testing Guide

## App Tests (Vitest)

Run frontend tests from `app/`:

```bash
pnpm test
```

Test files use `src/**/*.spec.ts` pattern. Path alias `@/` works in tests.

### Guest-Mode Regression Tests

Current guest-mode regression tests:

- `src/stores/auth.spec.ts`
- `src/utils/guestGuard.spec.ts`

These tests verify:

- Guest state is marked correctly (`isGuest = true`, `userType = 0`)
- Guest state is not persisted to storage
- `rehydrate()` does not restore guest state
- Guest guard prompts modal and relaunches correctly

## Server Tests (Jest)

Run backend tests from `server/`:

```bash
pnpm test
```

Standard NestJS test patterns with `.spec.ts` files co-located with source.

## Build Validation

Run the mini-program production build:

```bash
pnpm run build:weapp
```

If the build reports webpack cache restoration noise or CSS order conflicts, treat those separately from logic regressions. They are bundler/style-pipeline concerns, not auth-flow issues.
