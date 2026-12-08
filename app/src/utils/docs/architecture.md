# Utils architecture

## Overview

Shared non-visual helpers that abstract infrastructure concerns away from pages and components. Each utility is single-purpose and consumed across feature boundaries.

## Module map

| File | Responsibility |
|------|---------------|
| `request.ts` | HTTP transport with auth injection and 401 recovery |
| `guestGuard.ts` | Modal gate for protected flows |
| `helpers.ts` | Data transforms: profile completeness scoring, JSON parsing, avatar color generation |
| `validator.ts` | Composable field validators with Chinese UX messages |
| `canvas.ts` | Async canvas rendering for status card generation |
| `labels.ts` | Static enum-to-label mappings (match status, competition type) |

## Request layer

`request.ts` wraps `Taro.request` with two modes:

- **Standard requests** — Injects Bearer token from auth store, checks `code !== 0` responses as errors, handles 401 by clearing auth state and redirecting to the profile (login) page.
- **File uploads** — Uses `Taro.uploadFile` with the same token injection and error handling.

All API calls flow through this single transport. Services import `request` and `uploadRequest` rather than calling Taro APIs directly.

## Guest guard

`guestGuard.ts` exports `useGuestGuard()`, whose `checkGuest()` returns `false` when `!isGuest && token` (logged in) and otherwise shows a NutUI/Taro modal prompting login, returning `true` (blocked). On confirm it `reLaunch`es to `/pages/profile/profile`. Pages and components call it before protected actions like opening chat, submitting forms, or creating cards.

## Data transforms

`helpers.ts` provides:

- `calcProfileCompleteness()` — Weighted scoring across 16 profile fields, used by profile pages to show completion percentage.
- `safeJsonParse()` — Safe JSON parsing for MySQL TEXT columns that store serialized arrays.
- `getAvatarColor()` — Deterministic HSL color from user ID, used by card and list components for default avatars.

## Validators

`validator.ts` uses a composable, curried pattern. Each validator is a pure function returning an error message string or empty string. Validators are composed by pages into field-level validation arrays for form inputs. Messages are in Chinese to match the app locale.

## Canvas rendering

`canvas.ts` exports `drawPlayerCard()` and `drawTeamCard()`, dispatched by `drawStatusCard()` using a player/team discriminated subject. They share canvas setup, DPI-awareness (`pixelRatio`), template colors and image export. Team cards place one contained logo on the right, independently selectable short/full names on the left, founding year/location metrics, the remaining optional public-profile blocks and an uncropped social QR on white. Names stay on single ellipsized lines; the first visible name is the main title. `drawPhoto()` retains cover-fit by default and accepts contain-fit for logos/QR images. The 300ms paint delay accounts for canvas readiness in the mini program runtime.
