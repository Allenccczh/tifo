# Common pages architecture

## Overview

Utility pages outside the main tab navigation. Contains three independent sub-domains: admin audit workflow, status card generation, and a development sample showcase.

## Sub-domain structure

| Sub-domain | Pages | Auth | Purpose |
|------------|-------|------|---------|
| Admin | `admin/list`, `admin/review` | `userType === 9` (admin only) | Profile audit queue and review actions |
| Card | `card/select`, `card/preview` | Guest guard | Status card template selection and canvas rendering |
| Sample | `sample/sample` | None | NutUI component showcase and design token gallery |

## Admin audit workflow

### List page (`admin/list/list.tsx`)

- Dual-tab layout: player profiles vs team profiles.
- Status filter tabs: pending, approved, rejected.
- Fetches filtered lists via `admin.service` and renders profile cards.
- Auth guard on `useLoad()` — redirects non-admin users to home.

### Review page (`admin/review/review.tsx`)

- Receives `?id={number}&type={player|team}` from route params.
- Displays full profile detail read-only view.
- Approve action: single-click confirmation via `admin.service`.
- Reject action: toggle textarea for rejection reason, then submit. Reason is stored as `rejectReason` on the profile.
- Uses type casting pattern to handle player/team union type from a shared fetch endpoint.

## Card generation workflow

### Select page (`card/select/select.tsx`)

- Guest guard blocks unauthenticated users.
- Fetches `CardTemplate` list and the current identity's owned profile; displays template swatches and live player/team card thumbnails.
- Navigates to preview page with `templateId` as route param.

### Preview page (`card/preview/preview.tsx`)

- Parallel fetches: owned player/team profile + card template data. `playerId` or `teamId` instead loads the linked public profile as a read-only preview with default fields. Invalid or simultaneous IDs show an error.
- Renders via `drawStatusCard()` (dispatching to `drawPlayerCard()` / `drawTeamCard()`) with a 300ms DOM readiness delay. Queued redraws prevent overlapping image loads; stale draws are discarded after identity changes or unmount.
- Player owners can upload, replace, or delete their poster photo; changes persist immediately and refresh the canvas/share image. Team cards show the team's logo on the right and do not render gallery photos or the stadium. Read-only previews hide editing controls.
- Team short/full names have independent switches and appear in that order on the left. Both default on, including when loading older preferences; a single visible name moves into the title row. The five body groups also default on: basics (founding year/location), registration, competition, description and contact. Team preferences use `tifo_team_status_card_fields`, independently of player preferences and their legacy migration.
- Save-to-album exports the Canvas 2D node via `getCardImagePath()` (utils/canvas.ts), checks `scope.writePhotosAlbum` through `ensureAlbumScope()` (utils/share.ts; guides to settings on denial), then `Taro.saveImageToPhotosAlbum`.
- Forward-to-WeChat uses `Taro.showShareImageMenu` on weapp with `entrancePath: '/pages/profile/profile'`, so the image-message link opens My instead of the viewer's card preview; login and role creation continue through the existing profile flow. `useShareAppMessage` enables the capsule menu. H5/old base libraries fall back to `Taro.previewImage`. Previously sent images keep their original entry path.
- `useShareTimeline` enables Moments page sharing from the capsule menu, reusing the card title and latest rendered cover from friend sharing with the default current-page entry. This is separate from the image-sharing flow and retains the preview page's existing guest guard.

## Sample page

`sample/sample.tsx` is a development-only reference page that showcases NutUI component usage, the BrandLoading component, TiFo icon library, and the design token color palette. Not user-facing.
