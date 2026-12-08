# App pages architecture

## Overview

The pages layer is organized by user-facing flow rather than by technical slice. Each page group owns route entry points, page-local state, and navigation decisions.

## Page groups

- `home/` owns the main browse surface, filter state, and player/team detail drill-down entry.
- `profile/` owns login, role-based profile actions, and nested player or team editing routes.
- `chat/` owns the conversation list and room lifecycle around the self-hosted chat socket.
- `match/` owns standalone match browse and detail entry.
- `common/` contains supporting pages such as admin review, card flows, and sample screens.

## Shared patterns

- Page files delegate API access to `app/src/services/` and session state to `app/src/stores/`.
- Cross-page interaction gates such as guest blocking are implemented in `app/src/utils/guestGuard.ts`.
- Route definitions are centralized in `app/src/app.config.ts`, while each page group keeps its own `*.config.ts` files where needed.

## Navigation boundaries

- Bottom-tab entry lives in the top-level page groups rather than in `common/`.
- Detail and edit pages are nested under the owning page group so route ownership stays close to the workflow.
- Shared components such as cards and filter popups remain outside the pages layer.