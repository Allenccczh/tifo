# Dict module

Read-only reference data API serving lookup tables for positions, tactical roles, competitions, and role categories. All endpoints are public (no auth required).

## Quick reference

- Main files: `dict.controller.ts`, `dict.service.ts`, `dict.module.ts`
- Main dependencies: PrismaService
- Auth: `@Public()` on entire controller -- no JWT required

## Endpoints

| Method | Path | Returns |
|--------|------|---------|
| GET | `/dict/positions` | Flat array of enabled positions, sorted by `sortOrder` |
| GET | `/dict/tactical-roles` | Object grouped by `groupName`, each key holding an array of roles |
| GET | `/dict/competitions` | Flat array of enabled competitions, sorted by `sortOrder` |
| GET | `/dict/role-categories` | Flat array of role categories, sorted by `sortOrder` |

## Key concepts

- All queries filter by `enabled: true` (except role-categories) and order by `sortOrder`.
- Tactical roles are grouped server-side by `groupName` before returning.
- `DictService` is exported from `DictModule` for use by other server modules.
- App-side consumer: `app/src/services/dict.service.ts` -- used by home filter panels and player/team form pages.
