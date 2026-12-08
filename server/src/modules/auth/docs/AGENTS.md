# Auth module

This module owns WeChat login, JWT issuance, and basic user profile metadata.

## Quick reference

- Main files: `auth.controller.ts`, `auth.service.ts`, `wechat.service.ts`, `jwt.strategy.ts`
- Main dependencies: Prisma, JwtService, ConfigService

## Documentation

- `architecture.md` -- WeChat code exchange, phone decryption, JWT generation, and strategy behavior

## Key concepts

- Login starts from a WeChat code, not a username/password flow.
- Phone decryption is attempted but not required for successful login.
- JWT payloads carry `sub`, `roles` and `activeRole`; legacy `userType` tokens are still understood. `/auth/profile` reports the token role, while the stored account pointer remains the next-login default. Another device changing roles cannot relabel the caller session.

- Successful phone/WeChat login and authenticated POST /auth/activity update only the caller's lastActiveAt using server time and a monotonic conditional write. Valid non-guest app foreground events report activity; failures are logged without blocking login/browsing. Missing historical activity remains null, shared by the account's player/team profiles.
