# Favorite module

User bookmarks/favorites across browse targets (players, teams, jobs).

## Quick reference

- Main files: `favorite.controller.ts`, `favorite.service.ts`
- DTOs: `dto/save-favorite.dto.ts` (exports `FAVORITE_TARGET_TYPES`, `FavoriteTargetType`)
- Prisma model: `Favorite`
- Base route: `/favorites` (under the global `api/v1` prefix)

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/favorites/mine` | auth | List the current user's favorites |
| POST | `/favorites` | auth | Save a favorite (`SaveFavoriteDto`) |
| GET | `/favorites/:targetType/:targetId` | auth | Favorited status for one target |
| DELETE | `/favorites/:targetType/:targetId` | auth | Remove a favorite |

## Key concepts

- `targetType` is validated against `FAVORITE_TARGET_TYPES`; an invalid value returns
  `400 BadRequest`.
- All endpoints are auth-scoped to `CurrentUser`.

- Player/team favorites remain stored during takedown, but their summaries are hidden and new favorites are rejected until admin restores the profile.
