# App pages

This module group contains the app's routed page surfaces.

## Quick reference

- Browse pages: `home/`, `match/`
- Session and profile pages: `profile/`
- Messaging pages: `chat/`
- Shared feature pages: `common/`

## Documentation

- `architecture.md` -- page-group boundaries, navigation responsibilities, and shared page patterns
- `../home/docs/AGENTS.md` -- unified browse surface
- `../profile/docs/AGENTS.md` -- login and profile workflows
- `../chat/docs/AGENTS.md` -- chat list and room flow
- `../match/docs/AGENTS.md` -- match browse and detail entry

## Key concepts

- Page routes are registered centrally in `app/src/app.config.ts`.
- Shared UI and data access are pushed down into components, services, stores, and utils.
- `common/` holds secondary feature pages that do not fit the main tab flows.