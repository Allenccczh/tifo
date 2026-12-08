# App services

This module group contains the app-side API wrappers.

## Quick reference

- Common transport: `../utils/request.ts`
- Domain files: `auth.service.ts`, `player.service.ts`, `team.service.ts`, `match.service.ts`, `chat.service.ts`, `file.service.ts`, `admin.service.ts`, `dict.service.ts`, `card.service.ts`

## Key concepts

- Services stay thin and typed.
- Query parameter shaping happens close to the domain call.
- Shared auth headers and envelope handling do not live in each service.
- `admin.service.ts` uses generic CRUD factory helpers (`adminList`, `adminDetail`, `adminEdit`, `adminAudit`) to eliminate per-entity boilerplate.
- `player.service.ts` includes `cancelPlayerReview()` for the cancel-review flow.

*Updated: 2026-03-30*