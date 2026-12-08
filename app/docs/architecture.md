# App Architecture

## Overview

The app is a Taro React TypeScript mini-program. The discovery page has tabs for players, teams/agents, and jobs.

## Home Filter Shell

The home page now uses a shared filter shell with three app-side layers:

- `SearchBar` for keyword entry per tab
- `HomeFilterBar` for region summary, region popup trigger, and filter popup trigger
- popup-based region and filter panels outside the VirtualList scroll area

## Custom hooks *Updated: 2026-03-29*

Per-domain list management has been extracted from `home.tsx` into dedicated hooks in `src/pages/home/hooks/`:

- `usePlayerList` — paginates players with position, match-type, career-status, and availability filters
- `useTeamAgentList` — paginates a combined list of teams and agents by creation time, with shared region and registration-subject filters
- `useJobList` — paginates job postings

Each hook owns its own loading state, ref-guarded pagination, and sentinel generation for empty/bottom-reached rows. `home.tsx` composes these hooks and wires filter state into them.

## State ownership

Each tab stores:

- `keyword`
- `region`
- `filters`

This keeps player, team/agent, and job browse conditions isolated when users switch tabs.

## Component Boundaries

- `src/components/home-filter-bar/` renders the compact condition row.
- `src/components/player-region-filter/` renders the province/city multi-select shared by the discovery tabs.
- `src/components/filter-panel/` owns the category-based popup shell and option grid rendering.
- `src/pages/home/home-filtering.ts` centralizes tab filter types, section definitions, defaults, and date preset resolution.

## Browse Constraints

The page still relies on NutUI `VirtualList` and `PullToRefresh`. The filter shell is rendered above the list container so popup interactions do not take ownership of page scroll.

## Design token architecture *Updated: 2026-03-29*

- `src/styles/tifo-variables.scss` defines SCSS variables for the full TiFo palette using a soft/base/strong tier system.
- `src/app.scss` bridges every `$color-*` SCSS variable to `--tifo-color-*` CSS custom properties and overrides `--nutui-*` variables, applied on `:root` and `page`.
- This two-layer bridge lets NutUI components render with the TiFo palette at runtime without per-component CSS overrides.

## Broader app structure

- `src/app.tsx` bootstraps the package and calls `rehydrate()` from the auth store.
- `src/utils/globalShare.ts` is imported by the app entry before page registration. On weapp, it supplies missing native friend/Moments callbacks through Taro's `modifyPageObject` hook, so all pages support sharing while status-card callbacks retain their custom metadata. Default friend shares open home; default Moments shares use the current page and preserve its query parameters, including detail IDs. Both use the app name and logo.
- `src/pages/profile/profile.tsx` is the authentication and role-selection entry surface.
- `src/pages/chat/list/list.tsx` and `src/pages/chat/room/room.tsx` drive the self-hosted chat UI, calling `chat.service.ts` (REST) and subscribing to `src/utils/chat-socket.ts` (WebSocket) on the app side.
- `src/services/` contains thin wrappers that delegate shared request behavior to `src/utils/request.ts`.
- `src/stores/auth.ts` is the only persisted cross-page store in the current app architecture.

## Related docs

- `implementation.md` for package-wide implementation patterns
- `../src/pages/home/docs/architecture.md` for the home state model
- `../src/pages/profile/docs/architecture.md` for profile and onboarding flow
- `../src/pages/chat/docs/architecture.md` for chat lifecycle and the real-time socket
- `../src/stores/docs/architecture.md` for auth and guest-mode behavior
