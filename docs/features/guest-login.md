# Guest login

## Status

- Feature: implemented
- Replaces mandatory-login-only entry with guest browse support for public content

## What shipped

- Launch flow gained a guest-browse entry.
- App auth state now distinguishes guest mode from authenticated and unselected states.
- Public browse and detail routes remain accessible without a token.
- Protected flows such as chat, forms, cards, and profile actions are blocked by a shared guest guard.
- The backend uses anonymous read-only whitelisting instead of guest tokens or guest sessions.

## Implementation anchors

- App auth/session behavior: `app/src/stores/auth.ts`
- Guest guard: `app/src/utils/guestGuard.ts`
- Protected app surfaces: `app/src/pages/chat/`, `app/src/pages/profile/`
- Anonymous backend browse: `server/src/modules/player/`, `server/src/modules/team/`

## Verification record

- Completion summaries live in `docs/tasks/TASK-1.0-GUEST-ANONYMOUS-BACKEND-COMPLETION-SUMMARY.md`, `docs/tasks/TASK-2.0-GUEST-FRONTEND-GUARDS-COMPLETION-SUMMARY.md`, and `docs/tasks/TASK-3.0-GUEST-END-TO-END-VALIDATION-COMPLETION-SUMMARY.md`.

## Related docs

- `../architecture.md`
- `../implementation.md`
- `../testing.md`