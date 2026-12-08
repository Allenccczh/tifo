# Ad-banner module

Public home-page promotional banners + click tracking. Banner CRUD is managed from
the admin panel; this module only serves the active set and records clicks.

## Quick reference

- Main files: `ad-banner.controller.ts`, `ad-banner.service.ts`
- Prisma model: `AdBanner`
- Base route: `/ad-banners` (under the global `api/v1` prefix)

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/ad-banners` | `@Public()` | List active banners for the carousel |
| POST | `/ad-banners/:id/click` | `@Public()` | Increment a banner's click count |

## Key concepts

- Both endpoints are anonymous (`@Public()`) so guests see banners on the home page.
- Admin-side create/update/ordering lives in the `admin` module / web admin panel.
- `linkType: 'none'` with an empty `linkValue` displays an image without navigation; taps still use the existing click tracking.
