# TASK-2.0 Chat List Redesign — Completion Summary

## What was implemented
- Created `app/src/pages/chat/list/list.scss` with Telegram-style BEM layout
- Rewrote `app/src/pages/chat/list/list.tsx` to use Avatar + Badge + formatted timestamp

## Files changed
- `app/src/pages/chat/list/list.tsx` — rewritten
- `app/src/pages/chat/list/list.scss` — new file

## Key changes
- Removed NutUI `Cell` component — replaced with manual JSX rows for full layout control
- Added NutUI `Avatar` (48px circular, image or initials fallback) on the left of each row
- Added NutUI `Badge` for unread count (red, shows `99+` for counts over 99, hidden when 0)
- Added `formatConvTime(ts)` function: today → HH:mm, this week → 周X, this year → M/D, older → YYYY/M/D
- Divider starts from avatar's right edge (via `border-bottom` on `.chat-list__body`), matching Telegram style
- All TIM SDK logic, guest guard, AppTabbar, and TifoEmpty preserved unchanged

## How to verify
- Chat list shows each conversation with circular avatar, bold name, preview text, timestamp, unread badge
- Tapping a conversation navigates to the chat room
