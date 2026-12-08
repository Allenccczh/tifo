# App Testing

## Build Validation

Run from `app/`:

```bash
pnpm run build:weapp
```

Current validation passed with only existing bundle-size warnings from the Taro/NutUI stack.

## Unit test infrastructure

Tests use Vitest with a jsdom environment. Configuration: `vitest.config.ts`.

Global mocks for `@tarojs/taro` and `@tarojs/components` live in `src/test-setup.ts`. Individual test files can override these mocks.

Test files:

- `src/stores/auth.spec.ts` -- auth store state and rehydration
- `src/utils/helpers.spec.ts` -- utility functions
- `src/utils/guestGuard.spec.ts` -- guest access guard
- `src/utils/request.spec.ts` -- HTTP request layer, token injection, 401 handling
- `src/services/dict.service.spec.ts` -- dictionary service caching
- `src/services/auth.service.spec.ts` -- auth service API calls
- `src/pages/home/home-filtering.spec.ts` -- filter logic (pure functions)
- `src/pages/home/hooks/useMatchList.spec.ts` -- match list hook pagination *Updated: 2026-03-29*
- `src/components/app-tabbar/app-tabbar.spec.tsx` -- tabbar component rendering

Run all tests:

```bash
pnpm test
```

## Playwright smoke tests *Updated: 2026-03-29*

Automated smoke tests validate basic H5 page rendering:

```bash
pnpm exec playwright test
```

Tests in `smoke/h5-smoke.spec.ts`, configured in `playwright.config.ts`. Targets Chromium at `localhost:10086`. Requires H5 dev server running.

## Manual Home Filter Checklist

1. Open the home page and verify the search bar, filter bar, and list all render together.
2. Switch between match, team, and player tabs and confirm each tab keeps its own keyword, region, and filter state.
3. Open the region popup and verify clear/confirm behavior updates the region summary.
4. Open the filter popup and verify the left navigation switches categories.
5. Confirm that selecting filters updates the `筛选(n)` summary.
6. Confirm match secondary tabs still switch competition type.
7. Confirm pull-to-refresh and infinite scroll still work after filtering.

## Residual Risks

- The region popup currently reserves a third column visually, but the local region dataset does not yet provide real district lists.
- Team participation location and competition name are optional; verify both populated and empty displays.

## Additional package checks

1. Run `pnpm test` to cover auth-store and utility behavior.
2. Validate guest-mode routing by opening chat or a protected profile flow without a token.
3. Validate login plus role selection through `src/pages/profile/profile.tsx`.

## Related docs

- `../../docs/testing.md` for workspace-wide validation
- `../src/pages/chat/docs/architecture.md` for chat-specific manual checks
- `../src/stores/docs/architecture.md` for auth-session behavior
