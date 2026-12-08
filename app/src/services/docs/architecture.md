# App services architecture

## Overview

The service layer is the app-side boundary between page logic and the shared request transport.

## Structure

- `auth.service.ts` handles login, role selection, and profile metadata requests.
- `player.service.ts`, `team.service.ts`, and `match.service.ts` wrap the main browse and detail APIs.
- `chat.service.ts` wraps the self-hosted chat REST endpoints (conversations, message history, send, read receipts).
- `file.service.ts` and `card.service.ts` handle auxiliary workflows.
- `dict.service.ts` supplies reference data used by browse filters and forms.

## Transport contract

- All normal HTTP calls route through `app/src/utils/request.ts`.
- Services stay thin and do not reimplement auth headers, query serialization, or API-envelope handling.
- Query-shape decisions stay close to the domain wrapper so pages can stay focused on UI state.

## Integration points

- Browse pages depend on `player.service.ts`, `team.service.ts`, `match.service.ts`, and `dict.service.ts`.
- Profile flows depend on `auth.service.ts`, `player.service.ts`, and `team.service.ts`.
- Chat pages depend on `chat.service.ts` for history and sending, plus `@/utils/chat-socket` for the real-time WebSocket connection.