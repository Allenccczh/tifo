# Auth store

This module owns cross-page session state for authenticated and guest users.

## Quick reference

- Entry file: `auth.ts`
- Main consumers: `@/utils/request`, profile pages, chat pages, protected flows

## Documentation

- `architecture.md` -- persistence rules, guest-mode behavior, and request coupling

## Key concepts

- Guest state is session-only.
- Authenticated state is persisted under one storage key.
- Request behavior depends on this store for token injection and logout-on-401.
- `activateRole(role)` updates token and view role together, rejecting old-session responses. Role selection and profile creation share it. Auth-session transitions reset chat/unread and reconnect sockets.
