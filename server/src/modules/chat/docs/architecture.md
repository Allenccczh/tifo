# Chat module architecture

## Overview

The chat module is a self-hosted 1-on-1 IM. It persists messages, serves
conversation/history over REST, and pushes new messages in real time over a
WebSocket gateway. Only text and resume/status-card messages are supported.

## Service flow

- `chat.service.ts` reads/writes the `Message` table and builds conversation summaries.
- V2 ids sort the account ids and preserve each role: `C2Cv2_{minId}_{minRole}_{maxId}_{maxRole}`. The frontend receives ids from the server. `chat-identity.ts` is shared with application validation.
- V2 counterparts resolve name, avatar, verification and detail id from the conversation role; numeric `userType` is derived from it. Legacy history uses account metadata, null role and no detail link. Only staged v1 clients retain their old presentation.
- `sendRoleMessage()` validates both identities, runs the existing first-reply gate, stores both roles and pushes to identity sockets. Each role pair gets a separate gate primary key.
- Message DTOs expose `readAt` as Unix milliseconds or `null`. `markRead()` updates received messages through a bounded message-id high-water mark and pushes one read receipt to the counterpart after a successful update.
- `conversation-state.service.ts` enforces the reply-gate (`pending` → `active`).

## WebSocket gateway

- `chat.gateway.ts` is a native-`ws` gateway mounted at `/ws/chat`.
- V2 clients connect with `?token=<jwt>&protocol=2`; sockets have a fixed role and pushes filter by it. V1 sockets have no role and only receive legacy frames before cutover.
- Frames remain JSON `{ event, data }`; messages include both roles and receipts include `readerRole`. Role switches reconnect with a new token; heartbeats validate role grants/profile ownership as well as account status.
- A 30s ping/pong heartbeat reaps dead sockets; clients also send app-level `{ event: 'ping' }`.

## App integration

- REST calls live in `app/src/services/chat.service.ts`.
- `app/src/utils/chat-socket.ts` is a singleton `Taro.connectSocket` client with exponential-backoff reconnect; on reconnect it refetches recent history to fill any gap.
- `app/src/pages/chat/list/list.tsx` and `app/src/pages/chat/room/room.tsx` consume both.

## WeChat private chat reminders

The opt-in is account-scoped and uses the existing WeChat identity and access token service.
The client reports explicit accept and reject results, keyed by an idempotent attempt ID.
An accepted result provides up to one pending reminder for the configured template.
The Messages tab offers another subscription after that reminder is used. Declining clears the previous delivery outcome so the app does not repeatedly ask. The Account page provides a manual subscription and cancellation entry.
Application foreground/background events are tracked per installation with a sequence number.
The mini program also renews foreground presence every 25 seconds, including on pages without a chat socket.
At message insertion, a foreground report from any renewable installation in the previous 75 seconds suppresses the reminder.
Foreground reports from older builds without renewals remain valid until they report background.
When every recorded installation has reported background, the message is eligible even while a socket is open.
If presence is missing or a foreground report is stale, an active chat socket suppresses the reminder.
The worker processes the eligible message as soon as it is queued and retains its message ID.
Later visibility changes and read receipts do not change the decision for that message.
An ambiguous send result is never sent again automatically.

Set `CHAT_REMINDER_TEMPLATE_ID` and enable `CHAT_REMINDER_MODE=trial` for an experience build.
Users with a bound WeChat account can subscribe from the experience build.
`CHAT_REMINDER_MODE=formal` selects the released mini-program.
