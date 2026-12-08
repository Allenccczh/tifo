# Server Implementation

## Guest Browse Changes

Guest mode is implemented in the controller layer with minimal surface area.

### Player module

- `GET /players` is marked `@Public()`.
- `GET /players/:id` is marked `@Public()`.
- `findOne()` accepts `@CurrentUser()` as optional and passes `user?.id` to the service.

### Team module

- `GET /teams` is marked `@Public()`.
- `GET /teams/:id` is marked `@Public()`.
- `findOne()` accepts `@CurrentUser()` as optional and passes `user?.id` to the service.

## Why This Is Safe

The change does not weaken write-side permissions.

- write endpoints still require JWT
- chat and status-card endpoints still require JWT
- service methods still protect unapproved profiles from anonymous readers

## Regression Coverage

Controller specs cover:

- public metadata present on list/detail handlers
- anonymous detail requests forwarding `undefined` user IDs
- authenticated detail requests forwarding numeric user IDs

These tests are intentionally narrow because the functional access rule already lives in the service layer.

## Browse Filter Expansion

The browse endpoints now accept a first layer of richer filter params aligned with the home page redesign.

### Player module

- `PlayerFilterDto` now accepts `district`, `positionIds`, `matchTypes`, and `availabilityTypes`.
- `PlayerService.findAll()` now supports array-based OR filtering for JSON array fields and district filtering.

### Team module

- `TeamFilterDto` now accepts `district`, `registrationTypes`, and `competitions`.
- `TeamService.findAll()` now supports district filtering and OR composition for JSON array fields.

### Match module

- Match browse now uses `MatchFilterDto` instead of controller-level loose query parsing.
- `MatchService.findAll()` now supports `city`, `dateFrom`, `dateTo`, and `keyword`.

### Query Parsing

`src/common/utils/query-transform.ts` centralizes parsing for comma-separated string arrays, number arrays, and boolean query values. This matches the app request helper, which serializes arrays into comma-separated query strings.

## Broader backend patterns

- Module services own business rules and Prisma access; controllers stay thin.
- `src/common/interceptors/response.interceptor.ts` wraps successful responses into the shared `{ code, message, data }` envelope.
- `src/common/filters/http-exception.filter.ts` normalizes NestJS HTTP errors into the same envelope shape.
- `src/modules/auth/auth.service.ts` owns token issuance rather than scattering JWT creation across controllers.
- `src/modules/admin/admin.service.ts` is the audit-log writer for moderation actions.

## Related docs

- `../src/common/docs/AGENTS.md` for shared request pipeline behavior
- `../src/modules/auth/docs/architecture.md` for auth internals
- `../src/modules/player/docs/architecture.md` and `../src/modules/team/docs/architecture.md` for profile workflows
