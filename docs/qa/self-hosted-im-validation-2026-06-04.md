# Self-hosted IM — Validation (2026-06-04)

PR [#19](https://github.com/Doresimon/cuji/pull/19) · branch `feat/self-hosted-im`.

Validation of the self-hosted IM that replaces TencentIM. Scope: text messages
and status-card / resume sharing only, with real-time delivery, reconnect, and
persisted history.

## Environment

- Server: NestJS dev on `:3000` (MySQL via Docker), WebSocket gateway at `/ws/chat`.
- App: Taro H5 dev on `http://localhost:10086` (proxies `/api/v1` and `/ws/chat` → `:3000`).
- Accounts: Player `13800000001 / 123456` (uid 40), Team `13800000002 / 123456` (uid 41).

## Automated checks

| Check | Command | Result |
|-------|---------|--------|
| Server unit tests | `pnpm --filter server test` | 173 passed (incl. new `chat.service.spec.ts`, 10 cases) |
| App unit tests | `pnpm --filter app test` | 116 passed |
| WeChat build (primary target) | `app: pnpm run build:weapp` | Compiled successfully |
| Server build | `server: pnpm run build` | 0 TS errors |
| IM functional smoke | `server: node scripts/im-smoke.mjs` | ALL CHECKS PASSED (exit 0) |

### IM smoke coverage (`server/scripts/im-smoke.mjs`)

Idempotent script (resets the test conversation first) covering:

- WebSocket connects with a valid JWT; **invalid token is rejected** (closed 4001).
- First text accepted; conversation id is `C2C{min}_{max}`.
- Recipient receives the message **in real time over WebSocket**.
- **First-reply gate**: initiator's 2nd text is blocked (403) before any reply.
- Resume (`resume_link`) is **allowed during the pending gate**.
- Recipient reply **activates** the conversation; initiator can then send freely.
- History returns **ascending by id** with the counterpart profile.
- Conversation list shows **unread count**; `POST /chat/read` clears it.
- **Reconnect**: after closing and reopening the socket, a newly sent message is still received.

## Manual H5 browser test (two users, two pages)

Two browser pages, one logged in as the player, one as the team.

| Step | Where | Result |
|------|-------|--------|
| Conversation list renders | Player tab | Shows 测试球队, last message, unread badge, time |
| Open room → history loads | Player tab | Date separator, text bubbles (self/other + avatar), 简历 card all render |
| Send text from UI | Player tab | Appears as self-bubble, input clears |
| Team → Player message | Team tab → Player tab | Arrives **live, no reload**, left bubble + avatar |
| Player → Team reply | Player tab → Team tab | Arrives **live, no reload**, left bubble + avatar |
| Reply-gate UX | Player tab | Input disabled with hint until counterpart replies |

Real-time delivery verified in **both directions** across the two pages.

## Notes / known limitations

- **WS auth via query param** (`?token=`): the WeChat Mini Program socket API
  cannot reliably set custom headers, so the JWT is passed as a query parameter.
  Mitigation: short-lived tokens and `wss://` in production (nginx `/ws/`).
- **H5 multi-tab** shares `localStorage`, so two tabs cannot *reload* as
  different users simultaneously (identity is kept in memory). This is an H5
  testing quirk only; each WeChat Mini Program user is a separate session.
- Prisma migration `20260604120000_add_message_table` was created and applied
  non-destructively (`migrate diff` + `db execute`) to avoid resetting the dev
  database given pre-existing migration drift.

## Review

Independent subagent review (PR #19) flagged and fixed:

- Reconnect could drop messages when >1 page arrived offline → room page now
  detects the gap and resets to the latest page.
- `sendMessage` now validates the recipient exists.
- `getConversations` now uses grouped queries (last id + unread per
  conversation) instead of loading every message into memory.

A second review pass added:

- `ConversationStateService.allowMessage` now creates the state row atomically
  (create-then-fallback on `P2002`) to avoid a first-message race.
- `sendMessage` also pushes to the sender's other devices for multi-device sync.
- nginx `/ws/` location sets `access_log off` so the `?token=` JWT is not logged.

All checks above were re-run green after the fixes (server suite 178 passed; IM
smoke ALL CHECKS PASSED).
