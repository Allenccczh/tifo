# Home pages architecture

## Overview

`home.tsx` keeps all browse state in one page component while splitting reusable filter UI into shared components.

## Custom hooks *Updated: 2026-03-30*

List management is extracted into dedicated hooks in `hooks/`:

- `useListHook` — shares in-flight loads for identical page/query parameters, keeps pagination on the last applied query, and exposes list, loading, refresh, failure, and scroll reset state.
- `useJobList` — wraps `useListHook` with region, position and salary filters.
- `usePlayerList` — wraps `useListHook` with player-specific param building (position, match-type, career-status, availability)
- `useTeamAgentList` — wraps `useListHook` with shared keyword, province/city, and registration-subject filters. The combined list uses cursor pagination.

`home.tsx` composes these hooks and connects them to tab state.

## State model

- `tab` selects the active browse domain.
- `tabState` stores per-tab `keyword` and `filters`, including region selections.
- Per-domain hooks own their own item arrays, totals, and pagination refs.
- Loading guards use `useRef` to prevent overlapping requests.

## Data sources

- `getPositions()` loads position dictionary options during `useLoad()`.
- Each custom hook calls its respective service (`getPlayers()`, `getDiscoveryCards()`, `getJobs()`) and builds API params from tab state.

## Component relationships

- `HomeFilterBar` renders the keyword input and filter-count badge.
- `FilterPanel` owns all filter drafts, including each province/city multi-select group.
- Card components and detail navigation use each item's type in the combined list.

## Behavior notes

- A `ScrollView` renders cards, loading, empty, failure, and terminal states directly. The list uses native refresh on WeChat and NutUI's pull gesture on H5.
- Tabs appear in player, teams/agents, job order. The first load fetches players immediately and defers the other lists until their tabs are opened.
- Search, region confirmation, and filter updates all trigger a reset load for the active tab.
