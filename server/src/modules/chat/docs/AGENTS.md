# Chat module

Self-hosted 1-on-1 IM for the app chat pages. Supports text messages and
resume/status-card sharing only.

## Quick reference

- Main files: `chat.controller.ts`, `chat.service.ts`, `chat.gateway.ts`, `conversation-state.service.ts`, `dto/chat.dto.ts`
- Main dependencies: Prisma (`Message`, `ConversationState`), JwtModule (gateway auth)

## Documentation

- `architecture.md` -- message store, conversation ids, WebSocket gateway, reply-gate

## Key concepts

- Messages are persisted in `Message`; v2 conversation ids are `C2Cv2_{minId}_{minRole}_{maxId}_{maxRole}`. Both message roles are recorded; legacy `C2C{min}_{max}` rows keep null roles.
- V2 REST endpoints: `GET /chat/v2/conversations?scope=role|legacy`, `GET /chat/v2/messages`, `POST /chat/v2/messages`, `POST /chat/v2/read`. Actor role comes from JWT `activeRole`; target role is explicit, using the same grant/profile union as auth.
- Legacy history is account-scoped, read-only, and excluded from unread counts. V2 counterparts use their conversation role, never the account's last-active role.
- `CHAT_ROLE_ISOLATION_ENABLED=false` retains the old protocol during rollout, with queries limited to null-role rows. After the new mini-program is available, enabling it rejects old REST requests with 426 and old sockets with close code 4006. Never roll back to pre-v2 code after role messages exist.
- V2 real-time delivery uses `/ws/chat?token=<jwt>&protocol=2`, pushing only to matching account/role sockets. Missing, inactive or no-longer-available identities are rejected and pruned.
- Messages expose nullable `readAt`; opening a visible room calls `/chat/read`, which pushes a `read` high-water-mark event to the sender.
- The first-reply gate (`ConversationStateService`) limits an initiator to one text message until the recipient replies; resume/status messages are always allowed.
