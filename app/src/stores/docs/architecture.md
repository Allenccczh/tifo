# Auth store architecture

## Overview

`auth.ts` creates a Zustand store that combines auth state and imperative session actions.

## State rules

- `token`, `userId`, `userType`, `nickname`, `phone`, and `avatarUrl` represent the current identity.
- `isGuest` distinguishes anonymous browse from an authenticated session.
- `userType` defaults to unselected when storage omits it.

## Persistence behavior

- `setAuth()` merges partial updates into the current state.
- Authenticated non-guest sessions are written to the `tifo_auth` storage key.
- Guest sessions and tokenless sessions remove that storage key instead of persisting anything.
- `rehydrate()` restores persisted state on app launch and ignores corrupted storage.

## Coupling to request and navigation

- `app/src/utils/request.ts` reads the token from `authStore.getState()` on every request.
- A 401 response clears auth and relaunches the profile page.
- `app/src/utils/guestGuard.ts` reads the same store to decide whether to block protected flows.