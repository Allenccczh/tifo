# TiFo implementation patterns

## Overview

This document captures the cross-component patterns that repeat throughout the monorepo.

## Request and response contract

1. App pages call domain services under `app/src/services/`.
2. Service files call generic helpers in `app/src/utils/request.ts`.
3. `request.ts` injects auth headers, serializes query params, and unwraps the API envelope.
4. NestJS controllers and services return domain payloads, while `ResponseInterceptor` wraps them into the shared envelope.

## Auth and guest mode

- `app/src/stores/auth.ts` persists authenticated sessions but intentionally removes guest state from storage.
- `app/src/utils/guestGuard.ts` blocks protected flows and reroutes to the profile page.
- `server/src/modules/auth/auth.service.ts` owns WeChat login, optional phone decryption, and JWT creation.
- Server public access is explicit through `@Public()` and not by creating a guest user on the backend.

## Browse and filter flow

- `app/src/pages/home/home.tsx` owns per-tab keyword and filter state, including confirmed regions.
- `app/src/pages/home/home-filtering.ts` centralizes tab filter defaults, section definitions, active-count calculation, and date preset resolution.
- The discovery filter panel uses `app/src/components/player-region-filter/` for province/city multi-select.
- Server browse services enforce approval constraints and pagination.

## Profile workflow

- Profile entry lives in `app/src/pages/profile/profile.tsx`.
- Player profile creation and update flows use draft, partial update, and submit-for-review routes exposed by `app/src/services/player.service.ts`.
- On the server, `server/src/modules/player/player.service.ts` uses Prisma transactions to update the profile plus related positions, tactical roles, and careers.

## Chat integration

- The app chat pages call `app/src/services/chat.service.ts` (REST) to load conversations and send messages, and subscribe to `app/src/utils/chat-socket.ts` for live delivery.
- `server/src/modules/chat/chat.service.ts` persists messages in the `Message` table and enforces the first-reply gate via `ConversationState`; `server/src/modules/chat/chat.gateway.ts` is a native-`ws` gateway at `/ws/chat?token=<jwt>` that pushes new messages to connected clients.
- The app connects a single `chatSocket` over `Taro.connectSocket` (weapp + H5), auto-reconnects with backoff, and refetches history missed while offline.

## Audit workflow

- Player and team writes set `auditStatus` back to pending.
- `server/src/modules/admin/admin.service.ts` approves or rejects profiles and writes an `auditLog` record with before/after payloads.

## Related docs

- `architecture.md` for component boundaries
- `api.md` for endpoint groups
- `data-model.md` for schema and type mapping
