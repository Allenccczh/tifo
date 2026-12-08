# Server Testing

## Automated Tests

Run the server unit tests with:

```bash
pnpm test
```

Guest-mode regression coverage currently lives in:

- `src/modules/player/player.controller.spec.ts`
- `src/modules/team/team.controller.spec.ts`

These specs verify the anonymous whitelist wiring at the controller boundary.

Auth module tests:

- `src/modules/auth/auth.service.spec.ts` -- loginByWechat, loginByPhone, getProfile, setUserType, updateProfile
- `src/modules/auth/jwt.strategy.spec.ts` -- active-user validation, disabled-session rejection, and secret resolution from config
- `src/config/env.validation.spec.ts` -- boot-time secret validation: missing/weak `JWT_SECRET`, malformed `ENCRYPTION_KEY`
- `src/modules/auth/auth.controller.spec.ts` -- endpoint delegation, production guard for dev login

## API E2E tests

Run from `server/`:

```bash
pnpm run test:e2e
```

E2E tests bootstrap the full NestJS app with supertest and hit the real database. They also go through boot-time secret validation, so `.env` must carry a `JWT_SECRET` of at least 32 chars and a 64-hex-char `ENCRYPTION_KEY` or the app refuses to start. Test files:

- `test/auth.e2e-spec.ts` -- phone login, profile, user-type endpoints, real-MySQL concurrent registration, App ID duplicate recovery, and disabled-session rejection
- `test/dict.e2e-spec.ts` -- public dictionary endpoints
- `test/player.e2e-spec.ts` -- player list and profile endpoints
- `test/match.e2e-spec.ts` -- match list endpoint

Helpers:

- `test/test-utils.ts` -- `createTestApp()` bootstraps NestJS with the same pipeline as `main.ts`
- `test/auth-helper.ts` -- `getTestToken()` obtains a JWT via the dev login endpoint

## Manual Smoke Check

When local `.env` and MySQL are available:

```bash
pnpm start:dev
```

Validate anonymous browse endpoints:

```bash
GET /api/v1/players
GET /api/v1/players/:id
GET /api/v1/teams
GET /api/v1/teams/:id
```

Validate protected endpoints still reject anonymous access:

```bash
GET /api/v1/players/me
GET /api/v1/teams/me
GET /api/v1/chat/conversations
GET /api/v1/card-templates
```

Expected behavior:

- public list/detail no longer return `401`
- protected endpoints still return `401` or `403` depending on route and runtime context

## Browse Filter Smoke Check

When local data exists, also validate:

```bash
GET /api/v1/players?district=思明区&positionIds=1,2&matchTypes=11人制,5人制
GET /api/v1/teams?district=思明区&registrationTypes=学校,俱乐部主体&competitions=1,2
GET /api/v1/matches?city=厦门市&dateFrom=2026-03-15&dateTo=2026-03-31&keyword=联赛
```

Expected behavior:

- comma-separated array params are accepted
- list endpoints remain public
- approval filtering still applies for player and team browse results

## Additional backend checks

- Run `pnpm run build` to catch TypeScript regressions in modules and shared infrastructure.
- Validate login flow with real WeChat credentials before testing chat or protected profile routes.
- Validate upload behavior only with allowed image MIME types and a configured upload directory.

## Related docs

- `../../docs/testing.md` for workspace-wide checks
- `../src/common/docs/AGENTS.md` for the shared guard and response pipeline
