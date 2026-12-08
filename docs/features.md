# TiFo features

## Core product areas

### Home browse

- Code owner: `app/src/pages/home/`
- Purpose: unified browse surface for matches, teams, and players
- UI: custom segment control tabs (replacing NutUI Tabs), merged search+filter toolbar, illustrated hero banner
- Display cards: `EntityCard` component (`app/src/components/entity-card/`) provides a domain-agnostic card with accent stripe, avatar, and tag row. `PlayerCard` and `TeamCard` are thin wrappers.
- Supporting backend: `server/src/modules/match/`, `server/src/modules/player/`, `server/src/modules/team/`, and `server/src/modules/dict/`

*Updated: 2026-03-30*

### Profile and onboarding

- Code owner: `app/src/pages/profile/`
- Purpose: login, role selection, profile entry, review submission, and cancel review
- Cancel review flow: players can cancel a pending review via `POST /players/me/cancel-review`. The player-certification entry shows 提交审核 / 审核中 / 已认证; clicking 审核中 cancels the review and returns `auditStatus` to 2.
- Identity verification: the profile certification center shows separate player-review and real-name states. Real-name verification uses Tencent Cloud `IdCardVerification`, allows three remote attempts per day, locks the verified name/ID number, and grants the player V without changing profile audit status.
- Edit page UI: all five player edit pages (basic, position, career, highlights, location) use a unified card-section layout — white cards on grey background, each headed by a TiFo icon. Shared `EditSection` component (`app/src/pages/profile/player/edit/EditSection.tsx`) and shared `edit-page.scss` styles. Multi-select fields use chip-style checkboxes. Position page groups positions by area (forward / midfield / defender / goalkeeper) and tactical roles by `groupName`.
- Supporting backend: `server/src/modules/auth/`, `server/src/modules/player/`, and `server/src/modules/team/`

*Updated: 2026-03-30*

### Chat

- Code owner: `app/src/pages/chat/`
- Purpose: conversation list and direct-message room
- Supporting backend: `server/src/modules/chat/` (REST + self-hosted WebSocket gateway at `/ws/chat`)

### Jobs (招聘)

- Code owner: `app/src/pages/home/job-detail/` (public detail), `app/src/pages/profile/team/jobs/`, `job-form/`, `job-applicants/` (team management), and `app/src/pages/profile/applications/` (my 投递 list)
- Purpose: PRD-v3's core pivot — teams post recruitment (招聘) listings; players browse jobs from home and apply; teams review applicants
- Browse: jobs are surfaced through the home browse surface (`app/src/pages/home/`)
- Supporting backend: `server/src/modules/job/` (posting CRUD, audit) and `server/src/modules/application/` (投递 records)

### Matches

- Code owner: home browse surface (`app/src/pages/home/`); there is no standalone `app/src/pages/match/` page anymore
- Purpose: public match browse feed; matches are created and edited from the admin web panel
- Supporting backend: `server/src/modules/match/`

### Developer tools

- Code owner: `app/src/pages/common/dev/`
- Purpose: development hub with brand showcase, NutUI component gallery, and device/env diagnostics
- Sub-pages: `dev.tsx` (hub), `brand/` (BrandLoading demo), `nutui/` (NutUI showcase), `devinfo/` (health check and user metadata)
- Not user-facing; lives in the `common` subpackage (`pages/common/dev/*`) and is reached by navigation during development. There is no `tabBar` in `app.config.ts`.

*Updated: 2026-03-30*

### Admin review (mini program)

- Code owner: `app/src/pages/common/admin/` and related common pages
- Purpose: in-app moderation for player and team submissions (limited functionality)
- Supporting backend: `server/src/modules/admin/`

### Admin web panel

- Code owner: `admin/`
- Purpose: full-featured web admin dashboard replacing the mini-program admin pages for day-to-day management
- Tech stack: React 19 + Vite 8 + Ant Design 5 + ProComponents
- Modules: dashboard (platform stats), audit (player/team review with ProTable + ProDescriptions), users (list/edit with ProForm), content (matches, jobs, applications, ad-banners, dict, files), settings (audit logs)
- Auth: phone+password login, gated to admins — `roles.includes('admin')` with a legacy `userType === 9` fallback. JWT stored as `admin_token` in localStorage
- Deploy: built to `admin/dist/`, served by NestJS at `/admin` (`https://cuji-dev.cloud/admin`)
- Supporting backend: `server/src/modules/admin/` (expanded with dashboard/stats, user CRUD, file list, audit-log list endpoints)
- Design doc: `docs/features/admin-panel/design.md`

*Updated: 2026-04-17*

### Media and status cards

- Code owner: shared components and common pages in the app
- Supporting backend: `server/src/modules/file/` and `server/src/modules/status-card/`

### Image backup

- Purpose: dual-write system that stores uploaded images as BLOBs in an ImageBackup table alongside filesystem storage, with admin restore endpoint
- Supporting backend: `server/src/modules/file/`

### Match team logos

- Purpose: matches display home/away team logos sourced from team profiles
- Code owner: home browse surface (`app/src/pages/home/`)
- Supporting backend: `server/src/modules/match/`

### Favorites (收藏)

- Code owner: `app/src/pages/profile/favorites/`
- Purpose: users favorite players/teams/jobs and review them from a 我的 → 收藏 list
- Supporting backend: `server/src/modules/favorite/`

### Profile views (谁看过我)

- Code owner: `app/src/pages/profile/views/`
- Purpose: records who viewed a profile (24h dedup) and surfaces a "谁看过我" list aggregated at team/player granularity, with an unread badge
- Supporting backend: `server/src/modules/profile-view/`

### Team membership and invitations

- Code owner: `app/src/pages/profile/team/invite/`, `identities/`, and `app/src/pages/profile/invitations/`
- Purpose: teams invite players and players request to join; both sides approve/respond, manage member roles, and leave/remove members
- Supporting backend: `server/src/modules/team-member/`

### Home ad banner

- Code owner: home browse surface (`app/src/pages/home/`), managed from the admin web panel
- Purpose: admin-managed banner carousel at the top of the home page, with image, link target (external URL / job / team), sort order, enabled flag, and time window; click-throughs are recorded
- Supporting backend: `server/src/modules/ad-banner/`

## Supporting capability areas

*Updated: 2026-03-29*

- **Custom icon set** (`app/src/components/icons/tifo-icons.tsx`): TiFo SVG icons in a "Sports Badge Style" design language, replacing all NutUI icons across the app. *Updated: 2026-03-29*
- **Brand loading** (`app/src/components/brand-loading/`): Animated branded loading screen with customizable messaging, used as a visual placeholder during data fetches
- **Theme system**: NutUI semantic token overrides map all NutUI component colors to TiFo palette via Sass variables and CSS custom properties in `tifo-variables.scss` and `app.scss`
- **Card mixins** (`app/src/styles/_card-mixins.scss`): Shared `card-base` mixin for warm gradient surface, box shadow, active-press animation, and NutUI tag overrides used by browse cards. *Updated: 2026-03-30*
- **Date/time utilities** (`app/src/utils/dateTime.ts`): `formatTime`, `formatConvTime`, and `getDateLabel` for chat timestamps. *Updated: 2026-03-30*
- Shared filter UI in `app/src/components/`
- Shared request and auth infrastructure in `app/src/stores/` and `app/src/utils/`
- Reference data delivery in `server/src/modules/dict/`

## Related docs

- `architecture.md` for cross-component structure
- `implementation.md` for the workflow patterns behind these features
- `../docs/product/prd.md` and `../docs/product/system-design.md` for earlier product design material
