# Auth module architecture

## Overview

The auth module handles WeChat session exchange, phone-number verification, user creation or update, and JWT generation.

## Login flow

1. `wechat.service.ts` exchanges the mini-program code through `code2session()`.
2. `getPhoneNumberByCode()` exchanges the `getPhoneNumber` dynamic code through WeChat's API using the shared cached `stable_token`.
3. `auth.service.ts` resolves `openid`, verified phone, and optional `unionid` in a serializable transaction shared with phone/password registration, preventing concurrent requests from creating the same phone twice.
4. An existing `openid` remains authoritative when the other identifiers do not point to another user. When the `openid` is new and exactly one user has the verified phone, that user's identity fields are relinked while its `User.id` and all relations remain unchanged.
5. A legacy App-ID duplicate is repaired only when one established account shares the verified phone with otherwise uninitialized accounts that own no persisted records. The established `User.id` is retained, the current WeChat identity is relinked to it, and the empty duplicate rows are removed.
6. Other duplicate-phone and cross-user identity matches return HTTP 409 without creating or mutating a user.
7. `JwtService.sign()` issues a token containing `sub`, `roles`, and `activeRole`.

## Strategy and request identity

- `jwt.strategy.ts` rejects missing or inactive users, then returns `{ id, roles, activeRole, userType }` for downstream handlers.
- Global guard enforcement happens outside this module through `JwtAuthGuard`.

## Behavior notes

- `encryptedData` / `iv` decryption is deprecated compatibility for already-deployed clients. Remove it after the first production release using `phoneCode` has completed one full client release cycle (tracked by #117).
- A failed `phoneCode` exchange is returned to the client before any user is created. Legacy decryption failures are logged and preserve the old optional-phone behavior.
- Phone/password login authenticates the sole matching password hash when legacy duplicate-phone rows exist. Passwordless duplicates and multiple matching hashes still return HTTP 409.
- Role changes issue a fresh token so `roles` and `activeRole` stay synchronized in the JWT.
- Profile updates in this module are limited to nickname and avatar metadata.
