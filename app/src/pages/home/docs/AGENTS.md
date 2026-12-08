# Home pages

This module owns the unified browse surface for players, teams/agents, and jobs.

## Quick reference

- Entry point: `home.tsx`
- Shared state helper: `home-filtering.ts`
- Custom hooks: `hooks/usePlayerList.ts`, `hooks/useTeamAgentList.ts`, `hooks/useJobList.ts`
- Supporting components: `@/components/home-filter-bar/`, `@/components/filter-panel/`, `@/components/player-region-filter/`
- Browse dependencies: `dict.service.ts`, `player.service.ts`, `discovery.service.ts`, `job.service.ts`

## Documentation

- `architecture.md` -- tab state, filter flow, hooks extraction, and list-loading behavior

## Key concepts

- Each tab keeps its own keyword, region, and filter state.
- Per-domain data fetching is delegated to custom hooks that encapsulate pagination, loading guards, and filter param building. *Updated: 2026-03-29*
- Dynamic filter options come from the position dictionary endpoint.
- The team detail's 赛事 section can subscribe to one new-schedule reminder for its team. Notification links open the match detail after login and preserve the team route for the return button.
- `ScrollView` renders loaded cards and empty/error states directly, with native WeChat refresher events, the H5 `PullToRefresh` gesture, and `onScrollToLower` for pagination.
- In-flight first-page requests for the same tab and query are shared. An accepted first-page response advances `listVersion` to reset the scroll position. Pagination uses the last applied query, and failed or superseded requests retain the current list/version.

- All tabs share province/city multi-select and confirm the draft once. Player filters keep independent `hukouRegions` and `residenceRegions` groups combined with AND. Jobs and teams/agents each use one `regions` group, matched against the job location or profile location. Within a group, any selected region can match. Whole provinces count as one selection and replace their cities. Nationwide clears the current group, and closing the panel discards drafts.
- Discovery regions apply to the job list. New reminders have no location filter, and updating an existing reminder retains its saved province and city.

- The combined list shows teams, then agency companies, then individual agents. Each category uses the server's verification, activity, and score ranking tiers, and teams use the same order as the standalone team list.
