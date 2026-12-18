# Common pages

Utility pages that don't belong to the main tab navigation. Contains admin moderation, status card management, and the NutUI component sample page.

## Quick reference

- **Entry point**: Pages registered in `src/app.config.ts` under `pages/common/`
- **Auth requirement**: Admin pages require `userType === 9`; card pages use guest guard
- **Key services**: `admin.service.ts`, `card.service.ts`, `player.service.ts`
- `introduction/about`, `introduction/manual`, and `introduction/visibility` are public standalone content pages linked by the three home banners. They share the existing copy and layout without in-page paging controls. `introduction/introduction` retains the legacy three-panel introduction with swiping and bottom paging controls. Copy is stored in `introduction-content.ts`; the original `about/about` utility page is separate.
- `referral/referral` opens from the Discover carousel and refreshes campaign progress when shown. Its dedicated share URL carries the inviter ID into registration. Regular page shares keep their default destination. Show actual invited and qualified counts, a ten-reward cap, and the claimed link history. Use `claimableCount` for the batch button. The legacy `canClaim` flag only describes the first reward.
- The invitee selector shows ten direct referrals per page. Selecting a friend locally shows registration, team creation, personal job publication and review. The 70-point profile requirement applies to the inviter.

## Structure

```
pages/common/
  admin/
    list/list.tsx       -- Audit queue with player/team tabs and status filters
    review/review.tsx   -- Profile detail view with approve/reject actions
  card/
    select/select.tsx   -- Card template browser (guest-guarded)
    preview/preview.tsx -- Canvas-rendered player/team card with save-to-album and forward-to-WeChat
  dev/
    dev.tsx             -- Developer tools hub page (links to sub-pages), development builds only
    brand/brand.tsx     -- BrandLoading demo and TiFo branding showcase
    nutui/nutui.tsx     -- NutUI component showcase with TiFo theme
    devinfo/devinfo.tsx -- Health check, device info, and user metadata display
```

*Updated: 2026-03-30*

## Key concepts

- Player status cards place residence below the three body metrics and wrap the full residence/highlight text, preserving explicit highlight line breaks. Recent career rows also wrap the full team name, category and dates; their panel and the bitmap grow with the rendered lines. The bitmap grows beyond 750×1200 as needed; drawing returns its logical height for preview sizing, while thumbnails and exports use the same full bitmap.
- **Admin audit list**: Tabbed view (player/team) with status filter tabs (pending/approved/rejected). Admin-only -- redirects non-admin users to home on load
- **Admin review**: Displays full profile details for a player or team; admin can approve or reject with a reason. Rejection reason is stored in `rejectReason` on the profile
- **Card select**: Fetches templates and the current identity's owned player/team profile, shows each template's swatch beside its name and a live status-card thumbnail on the right (falling back to the swatch when unavailable); navigates to preview with `templateId`. Team cards use the account's owned team, independently of membership selection.
- **Card preview**: Dispatches to `drawPlayerCard()` or `drawTeamCard()` through `drawStatusCard()`, with separate player/team field preferences. Team cards show one uncropped logo without a background frame on the right; the left header has independently selectable short/full names (short name first, larger title; a sole name becomes the title). Basics show founding year/location, followed by registration, competition, description, an optional trophy wall (up to three uncropped, frameless images in fixed-width slots from left to right) and social QR. Team posters are 750×1500 when the trophy wall is visible; otherwise they remain 750×1200. Preview height is calculated from the measured canvas width and follows window resizing; export explicitly uses the full bitmap dimensions. Image fitting uses decoded dimensions with a getImageInfo fallback on Mini Programs, and natural dimensions on H5. Player poster-photo editing remains player-only. `playerId` or `teamId` opens a read-only preview with default fields and existing profile visibility checks; invalid or simultaneous IDs are rejected. Saving and forwarding reuse the device-album / WeChat-image flow, with H5 preview fallback.
- **Dev hub**: Navigation page linking to brand showcase, NutUI component gallery, and device/environment diagnostics. **Development builds only** -- the `开发` tab and the `dev/*` page registrations are gated on `process.env.NODE_ENV === 'development'` (`app-tabbar.tsx`, `app.config.ts`), so any other environment ships neither the tab nor the routes. The check is fail-closed on purpose and mirrors `config/index.ts`, which also treats only exact `development` as a dev build. The old `sample/` page has been superseded by the dev sub-pages.

- 球员海报按职业、业余、校园顺序逐项展示全部高光数组，保留条目内部换行，不再截取总计3项。
