# ADR-002: Zustand over MobX

**Status**: Accepted
**Date**: 2026-03

## Context

The native mini-program version used `mobx-miniprogram` + `mobx-miniprogram-bindings` for state management. After migrating to Taro + React, a React-native state management solution was needed.

## Decision

Use **Zustand** with the vanilla store pattern (`createStore` + `useStore` wrapper).

## Rationale

| Criterion | MobX (miniprogram bindings) | Zustand |
|-----------|---------------------------|---------|
| React integration | Requires adapter bindings | Native React hooks |
| Bundle size | ~15 KB (MobX core + bindings) | ~1 KB |
| Boilerplate | Observable decorators, actions, computed | Plain functions, minimal API |
| Testing | Requires mock setup for observers | Plain object — test directly |
| Persistence | Manual `wx.setStorageSync` | Same, but simpler rehydrate pattern |

Key factors:

- Auth store (`src/stores/auth.ts`) is the only global store. Zustand's simplicity fits the small surface area.
- Guest mode logic (session-only state, never persisted) is straightforward with Zustand's `set()` — no observable ceremony.
- Vitest can import and test the store as a plain module.

## Alternatives considered

- **MobX + mobx-react-lite**: Viable, but heavier for a single-store app.
- **React Context + useReducer**: No external dependency, but auth store is accessed across many pages — Context re-renders would be costly.
- **Jotai / Valtio**: Smaller than MobX but less community adoption in Taro ecosystem.

## Consequences

- All `app.globalData` and MobX store code was replaced with `src/stores/auth.ts`.
- Components use `useAuthStore()` hook instead of MobX `observer()` wrappers.
- Rehydration on app launch is a single `rehydrate()` call in `app.ts`.
