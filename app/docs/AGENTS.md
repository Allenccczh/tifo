# App Docs Index

- `architecture.md`: app page/component structure and the unified home filter shell
- `implementation.md`: concrete files, state model, and filter parameter wiring
- `setup.md`: install, run, and build commands for the Taro app
- `testing.md`: test infrastructure (Vitest + jsdom), manual verification checklist

Use these files as the app-side reference set for home browse and filter behavior.

## App scope

This package is the Taro client for TiFo. The main entry points are `src/app.ts` and `src/app.config.ts`.

## Key areas

- `src/pages/home/` -- browse surface for players, teams/agents, and jobs. Custom segment control tabs, merged search+filter bar. Data hooks in `src/pages/home/hooks/` (`usePlayerList`, `useTeamAgentList`, `useJobList`).
- `src/pages/profile/` -- login, role selection, and profile entry
- `src/pages/chat/` -- conversation list and room flow
- `src/services/` -- thin API wrappers over `src/utils/request.ts`
- `src/stores/` -- shared auth session state
- `src/utils/` -- guest guard, request helper, validator, date/time formatters (`dateTime.ts`), and utility helpers
- `src/components/icons/tifo-icons.tsx` -- full custom SVG icon set (Sports Badge Style). Filled core icons (Trophy, Shield, Jersey, Football, ShieldCheck, Medal, Whistle) and bold 2.5px stroke utility icons (Search, Edit, Star, Location, etc.). Replaces all NutUI icons.
- `src/components/h5-login-form/` -- phone+password login form for H5 platform
- `src/components/phone-login-form/` -- phone+password login form for WeChat Mini Program
- `src/styles/tifo-variables.scss` -- brand design tokens (soft/base/strong color tiers). Imported globally and bridged to CSS vars in `app.scss`.
- `src/styles/_card-mixins.scss` -- shared `card-base` mixin (warm gradient, shadow, press effect, tag overrides) used by browse cards.

### Shared edit components *Updated: 2026-03-29*

- `src/pages/profile/player/edit/EditSection.tsx` -- reusable card section with icon+title header (`EditSection`) and contextual hint row (`EditHint`). Used by the 5 sections of the unified player editor.
- `src/pages/profile/player/edit/edit-page.scss` -- shared edit page styles (grey background, white card sections, chip selectors, hint rows). Imported by each edit page's own SCSS via `@import`.

## Module docs

- `../src/pages/home/docs/AGENTS.md` -- home browse and filter overview
- `../src/pages/profile/docs/AGENTS.md` -- profile and onboarding overview
- `../src/pages/chat/docs/AGENTS.md` -- chat list and room overview
- `../src/stores/docs/AGENTS.md` -- auth and session management overview
- `../src/components/docs/AGENTS.md` -- shared component inventory and filter system notes
- `../src/services/docs/AGENTS.md` -- service-layer contract
- `../src/utils/docs/AGENTS.md` -- shared utility patterns
- `../src/pages/common/docs/AGENTS.md` -- admin pages, card management, and dev hub
