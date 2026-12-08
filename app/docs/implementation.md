# App Implementation

## Implemented Files

The home filter redesign introduced or updated these app-side files:

- `src/pages/home/home.tsx`
- `src/pages/home/home.scss`
- `src/pages/home/home-filtering.ts`
- `src/components/home-filter-bar/home-filter-bar.tsx`
- `src/components/home-filter-bar/home-filter-bar.scss`
- `src/components/player-region-filter/player-region-filter.tsx`
- `src/components/filter-panel/filter-panel.tsx`
- `src/components/filter-panel/filter-panel.scss`
- `src/types/player.ts`
- `src/types/team.ts`
- `src/types/match.ts`

## First-Layer Supported Filters

The implemented first layer intentionally excludes enhanced fields without stable backend support.

### Job

- `regions` for work locations
- `positionIds`
- `salaryUnit`
- `keyword`

### Team and agent

- `regions` for profile locations
- `registrationTypes`
- `keyword`

### Player

- `hukouRegions` and `residenceRegions`
- `positionIds`
- `matchTypes`
- `careerStatus`
- `availabilityTypes`
- `keyword`

## Request Wiring

Each tab sends its own confirmed region arrays. The player list JSON-encodes its query parameters. Job and team/agent searches send arrays in JSON request bodies.

## Region Data Limitation

The shared discovery picker supports province and city selections. It matches municipalities across the whole city, including profiles saved with district names.

## Broader app patterns

- `src/services/*.service.ts` files stay thin and keep endpoint-specific typing close to the call site.
- `src/utils/request.ts` owns header injection, envelope validation, query serialization, upload handling, and 401 redirects.
- `src/stores/auth.ts` persists authenticated sessions but removes guest sessions from storage.
- `src/utils/guestGuard.ts` is the shared blocking pattern for protected pages such as chat and profile-edit flows.

## Related docs

- `../src/services/docs/AGENTS.md` for the service-layer contract
- `../src/utils/docs/AGENTS.md` for shared helper boundaries
- `../src/stores/docs/architecture.md` for auth and request coupling
