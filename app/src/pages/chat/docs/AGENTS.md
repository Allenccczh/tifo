# Chat pages

This module owns the conversation list and one-to-one message room.

## Quick reference

- List page: `list/list.tsx`
- Room page: `room/room.tsx`
- Shared message UI: `@/components/chat-bubble/chat-bubble`
- REST API: `@/services/chat.service` uses `/chat/v2/*`
- Real-time transport: `@/utils/chat-socket` (`chatSocket` singleton)

## Documentation

- `architecture.md` -- guest guard, real-time socket, list updates, and room message flow

## Key concepts

- Chat is self-hosted: REST endpoints (`/chat/conversations`, `/chat/messages`, `/chat/read`) persist messages and a WebSocket at `/ws/chat?token=<jwt>` delivers them live. No third-party IM SDK.
- Chat is blocked for guests via `useGuestGuard()` before any conversation loads.
- Both pages subscribe to the shared `chatSocket` singleton: the list reloads on any incoming message; the room appends messages for the active conversation and refetches on reconnect.
- The server resolves ids from both accounts and roles. Contact links pass `targetId` and `targetRole`; existing conversation links pass their id.
- The normal list and unread badge are role-scoped. `list?scope=legacy` opens account history without replacing the current-role unread total. Legacy rooms hide sending, applications and receipts; old application links still open them.
- Auth-session changes clear cached chat state; epoch/sequence checks discard late responses. Counterpart role and detail links come from the conversation, not the account pointer.
- A reply gate blocks the initiator from sending a second text until the counterpart replies; resume/status-card messages bypass the gate.
- Team identity can send its owned team's `status_image` card (`{ teamId }`) without a player profile or application record. Recipients open the latest team status card in a read-only preview. Player resume/status messages remain compatible; legacy rooms remain read-only.

- Status-card sending opens the existing template thumbnail selector in single-select send mode. New messages carry templateId through parsing and recipient preview; legacy messages without it keep the default theme.
