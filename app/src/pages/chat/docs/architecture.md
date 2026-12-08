# Chat pages architecture

## Overview

The chat module is split into a list page for conversation summaries and a room page for message history plus send actions. Chat is self-hosted: REST endpoints persist messages and a WebSocket connection delivers them in real time — there is no third-party IM SDK.

## Access control

- Both pages call `useGuestGuard()` before continuing.
- The server is the source of truth: REST calls go through `chat.service.ts`, and the live socket authenticates with the app JWT.

## Transport

- `@/utils/chat-socket` exposes a `chatSocket` singleton over `Taro.connectSocket` (works in WeChat Mini Program and H5).
- It connects on the first subscriber to `/ws/chat?token=<jwt>&protocol=2` (base from `TARO_APP_SERVER_WS_URL`; H5 uses the page origin/dev proxy), auto-reconnects and sends periodic pings. Token-role sockets only receive their identity's frames.
- Incoming `message` and `read` frames are dispatched to separate subscribers; every successful connection, including the initial handshake, lets pages refetch any snapshot gap plus history or read-state changes missed while offline.

## Conversation list

- `list.tsx` fetches conversations via `getConversations()` on `useDidShow()`.
- It subscribes to `chatSocket` and reloads the list whenever a new message arrives.

## Room behavior

- `room.tsx` asks the server to resolve an existing `conversationId` or explicit `targetId` + `targetRole`; no client id construction or role guessing.
- It loads the first page with `getMessages()`, then subscribes to `chatSocket`: messages for the active conversation are merged by id, including persisted `readAt` updates; after the initial socket handshake and every reconnect it refetches the latest page.
- Received messages are marked read only while the room is visible. `useDidShow()` marks the conversation through the latest unread message; `useDidHide()` prevents background or covered rooms from generating false receipts.
- A `read` frame carries the reader and the last message id read. The room keeps this high-water mark so out-of-order socket/REST delivery still updates the sender immediately.
- Older history is paged with `getMessages(conversationId, oldestId)` on scroll-to-top.
- A reply gate disables sending text once the user has sent ≥1 text and the counterpart has not replied; resume/status-card messages bypass it.

## Counterpart identity & detail entry

- Conversation/message responses include an enriched `counterpart` (name, avatar, `userType`, `playerId`, `teamId`).
- `@/pages/chat/counterpart` derives the detail page from it: `counterpartDetailUrl()` (player/team detail by last-active role) and `openCounterpartDetail()` (navigate, or toast when no profile exists). `counterpartKind()` resolves the same precedence to `'player' | 'team' | null` for the type label.
- A shared `@/pages/chat/counterpart-tag` (`CounterpartTypeTag`) renders a 球员/球队 NutUI `Tag` next to the counterpart name; both the list row and the room header reuse it so the label matches the detail page that opens.
- The list shows the counterpart name (friendly fallback, never the raw conversation id) + type tag + avatar; tapping the avatar or name opens the detail page while the row still opens the room.
- The room renders a tappable header (avatar + name + type tag) that opens the same detail page.

## UI behavior

- The input bar shows the `+` attachment button in role conversations. Player identity offers resume/status cards and requires its player profile; team identity offers only its owned team's status card and requires its team profile. Team status messages carry `{ teamId }` using the existing `status_image` type and do not create applications.
- `ResumeMessageCard` distinguishes player and team payloads. Team links open `card/preview?teamId=...`, showing the latest accessible team data with default fields. Existing player links and image-backed status messages remain supported; malformed or ambiguous IDs do not route to the receiver's own profile.
- Date separators are computed in the room page rather than the bubble component.
- `ChatBubble` only receives message display data such as content, ownership, timestamp, and contact profile; resume/status messages render via `ResumeMessageCard`.
- Text, resume, and status messages share `ChatMessageRow`: own avatar is on the right, counterpart avatar on the left. Own player identity uses the account avatar; team identity prefers the team's logo, then account avatar. Missing images use name initials. Both sides retain image preview and use the displayed player/team profile's independent verification state.
- Own identity refreshes on room show. Role/session changes clear the old conversation and reject late responses instead of relabeling loaded messages. Profile creation and role selection update the JWT via the same activation action.
- Only the latest loaded message sent by the current user shows `未读`/`已读`; the room-level receipt applies equally to text, resume, and status-card messages.
- Account-scoped history is opened separately, with account avatars/names and no role badges, sending, applications or receipts. Existing legacy application links stay usable. New applications are associated only with player-to-team role conversations.
