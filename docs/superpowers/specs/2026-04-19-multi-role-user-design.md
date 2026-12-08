# Multi-Role User — Design Spec

**Date:** 2026-04-19
**Status:** Approved (pending implementation plan)
**Scope:** Lift the single-`userType` constraint so one user (one phone number) can simultaneously be a Player, a Team owner, and an Admin. Active-role UX in the mini-program is preserved; admin grants remain admin-only.

---

## Problem

Today a user has exactly one `userType` (0/1/2/9) that functions as both *which roles they have* and *which view they're currently in*. Conflating these two concerns blocks legitimate cases: a real person who plays, runs a team, and helps with moderation cannot represent all three identities on a single phone number. The existing [`role-switch-popup`](../../../app/src/pages/profile/role-switch-popup.tsx) already suggests users think of Player↔Team as swappable "views", but the single-valued backing field makes Team-switching destroy Player context and vice versa, and it rules Admin out of the switcher entirely.

## Goals

1. One user may hold any subset of `{player, team, admin}` simultaneously.
2. Existing "switch between Player/Team views" UX extends cleanly to include Admin.
3. Admin role is only granted by an existing admin (via the web panel). Player/Team roles remain self-service and audit-gated.
4. Existing users and their existing data are preserved through migration — no re-onboarding prompts, no lost profiles.
5. Admin role unlocks the web admin panel (`/admin`) without forcing the user to lose their Player/Team context in the mini-program.

## Non-goals (V1)

- Role removal (hiding or deleting) by users. Role revocation is admin-only for the `admin` role.
- Multiple Player profiles per user or multiple Team profiles per user. `PlayerProfile.userId` and `TeamProfile.userId` stay `@unique`.
- Fine-grained per-admin permissions. The existing [`AdminPermission`](../../../server/prisma/schema.prisma#L353) table is preserved but not wired up here.
- Admin screens inside the mini-program. Admin work happens on the web panel; the mini-program's Admin switch routes to a deep-link landing card only.
- Synchronous JWT invalidation on role grant/revoke. We accept stale tokens until the target user's next login or token refresh.

---

## § 1. Data model & migration

### New table `user_role_v2`

Named `_v2` to sidestep the existing [`user_role_relation`](../../../server/prisma/schema.prisma#L368) table, which is in use for career-category dictionary links and must not be repurposed.

```prisma
model UserRole {
  id         Int      @id @default(autoincrement()) @db.UnsignedInt
  userId     Int      @map("user_id") @db.UnsignedInt
  role       String   @db.VarChar(20)     // 'player' | 'team' | 'admin'
  grantedAt  DateTime @default(now()) @map("granted_at")
  grantedBy  Int?     @map("granted_by") @db.UnsignedInt   // null = self-service

  user       User     @relation("UserRoles", fields: [userId], references: [id], onDelete: Cascade)
  grantor    User?    @relation("GrantedRoles", fields: [grantedBy], references: [id], onDelete: SetNull)

  @@unique([userId, role], map: "uk_user_role_v2")
  @@index([role], map: "idx_user_role_role")
  @@map("user_role_v2")
}
```

`role` is stored as a string (not a `Role` enum) to keep future extension cheap. Application layer uses a TypeScript union `type Role = 'player' | 'team' | 'admin'`.

### `user.userType` — repurposed

Semantic shifts from "the user's role" to "the user's *last active* role" (a pointer into their role set). The column type (TinyInt) and values (0/1/2/9) are unchanged; only the name of the concept moves. We keep the column name for minimal churn and add a comment in the schema.

### Migration SQL

```sql
-- Step 1: Prisma migration creates user_role_v2 table.

-- Step 2: Backfill from current userType.
INSERT INTO user_role_v2 (user_id, role, granted_at, granted_by)
SELECT id,
       CASE user_type WHEN 1 THEN 'player' WHEN 2 THEN 'team' WHEN 9 THEN 'admin' END,
       created_at,
       NULL
FROM user
WHERE user_type IN (1, 2, 9);

-- Step 3: Cover users who have a PlayerProfile but their userType says otherwise.
INSERT IGNORE INTO user_role_v2 (user_id, role, granted_at)
SELECT user_id, 'player', created_at FROM player_profile;

-- Step 4: Same for TeamProfile.
INSERT IGNORE INTO user_role_v2 (user_id, role, granted_at)
SELECT user_id, 'team', created_at FROM team_profile;
```

Steps 3–4 cover the long tail of users whose profile data survived a historical role switch that never got reflected in `userType`. The `INSERT IGNORE` relies on the `(user_id, role)` unique constraint.

### Rollback

Rollback is a plain `DROP TABLE user_role_v2`. `user.userType` values are untouched, so pre-migration code still sees the role it expected.

---

## § 2. Backend auth (JWT, guards, endpoints)

### JWT payload

```ts
interface JwtPayload {
  sub: number                    // user id
  roles: Role[]                  // e.g. ['player', 'admin']
  activeRole: Role | null        // null iff roles = []
}
type Role = 'player' | 'team' | 'admin'
```

Re-issuing the JWT is the single source of truth for role changes in the client. Any endpoint that mutates the user's role set or `user.userType` returns a fresh token, matching today's pattern in [`AuthController.setUserType`](../../../server/src/modules/auth/auth.controller.ts).

### `JwtStrategy` ([server/src/modules/auth/jwt.strategy.ts](../../../server/src/modules/auth/jwt.strategy.ts))

`validate(payload)` returns `{ userId: payload.sub, roles: payload.roles, activeRole: payload.activeRole }`. Downstream controllers that today read `request.user.userType` change to reading `request.user.activeRole` (view-dependent) or `request.user.roles` (capability-dependent).

### `RolesGuard` ([server/src/common/guards/roles.guard.ts](../../../server/src/common/guards/roles.guard.ts))

Capability check — uses `roles[]`, not `activeRole`:

```ts
if (role === 'admin')  return user?.roles?.includes('admin');
if (role === 'player') return user?.roles?.includes('player');
if (role === 'team')   return user?.roles?.includes('team');
```

An admin currently viewing as a player in the mini-program must still be admitted by admin-only endpoints; their capability to act as admin is unaffected by their UI context.

### New decorator `@ActiveRole(role)` (deferred)

For the rare endpoint that depends on the *current view* rather than capability. Not wired up in V1 — added only when a concrete use-case appears.

### Auth endpoints

| Endpoint | Change |
|---|---|
| `POST /auth/login/wechat` | Response adds `roles: Role[]`. Existing `userType` field retained; semantic = "last active role". |
| `POST /auth/login/phone` | Same. New-user branch returns `roles: []`. |
| `GET /auth/profile` | Response adds `roles: Role[]`. |
| `PUT /auth/user-type` → `PUT /auth/active-role` | Renamed. Body `{ role: 'player'\|'team'\|'admin' }`. Server validates `role ∈ user.roles` (else 403), updates `user.user_type`, re-signs JWT. Old route kept as a deprecated alias for one release. |

### Admin bootstrap

The seed script inserts a `user_role_v2` row with `role='admin'` for the `ADMIN_PHONE` user alongside the existing `userType: 9` assignment. Replaces the current [seed.ts:253](../../../server/prisma/seed.ts#L253) block.

---

## § 3. Role lifecycle

### Adding Player / Team (self-service)

Piggyback on the existing create endpoints:

| Endpoint | Added behavior |
|---|---|
| `POST /players` | On success, `upsert user_role_v2(userId, 'player')` with `granted_by = NULL`. Re-signs JWT (new `roles` claim). If the user had no `activeRole` prior (`activeRole = null`, i.e., fresh user), also sets `user.userType = 1` and the new JWT's `activeRole = 'player'`. Otherwise `activeRole` is left alone — creating a new profile does NOT auto-switch the user's current view. |
| `POST /teams` | Same for `'team'` (userType = 2). |

Role appearance is **optimistic** (per brainstorm Q5): the role is present in `roles` immediately on profile create, before the profile's `auditStatus` flips to approved. The profile's own audit gate remains in place for data-correctness operations; role possession is independent.

The client is responsible for calling `PUT /auth/active-role` after the onboarding flow if it wants to change the user's active view (see § 4 role-select flow).

### Switching active role (self)

`PUT /auth/active-role` with body `{ role }`:

1. Validate `role ∈ request.user.roles` (else 403).
2. `user.userType := mapToLegacyInt(role)` (1/2/9).
3. Re-sign and return new JWT with updated `activeRole`.

Switching to `admin` works identically; the client-side routing to the admin landing page is a pure UI concern (§ 4).

### Admin grant / revoke (admin-only)

| Endpoint | Body | Behavior |
|---|---|---|
| `POST /admin/users/:id/roles` | `{ role: 'admin' }` | `INSERT user_role_v2(userId, 'admin', granted_by = actor.id)`. Writes `AuditLog` with `action='grant_role'`, `before/after` of role set. V1 refuses `role !== 'admin'` (400) — player/team are self-onboarded, not admin-granted. |
| `DELETE /admin/users/:id/roles/:role` | — | Deletes the row. Refuses (409) if `role='admin'` and target is the last admin. If the revoked role was the target's `activeRole`, reset `user.userType` to another role they still hold (or 0 if none). Writes `AuditLog` with `action='revoke_role'`. |

### Token staleness on grant/revoke

An admin grant updates the DB immediately, but the target user's existing JWT still claims their old `roles`. V1 accepts this staleness:

- The target user's next login, role switch, or profile refresh reissues a fresh JWT and picks up the new role set.
- Admin panel shows a "生效于下次登录" toast after grant/revoke.
- If a synchronous cutoff becomes required (e.g., for emergency revokes), the follow-up is a `user.jwt_epoch` column bumped on grant/revoke + per-request DB check. Not implemented in V1.

---

## § 4. App (mini-program) UI

### Auth store ([app/src/stores/auth.ts](../../../app/src/stores/auth.ts))

```ts
interface AuthState {
  token: string | null
  userId: number | null
  roles: Role[]                   // NEW
  activeRole: Role | null         // NEW (authoritative)
  userType: number                // KEPT — mirrors activeRole as legacy int; remove after codemod
  isGuest: boolean
  nickname / phone / avatarUrl: ...
}
```

`userType` is derived from `activeRole` inside `setAuth` (one small mapping function) so existing call-sites that read `userType` keep working during the transition. The mirror is removed in a follow-up once all consumers are migrated.

### First-login role selection ([app/src/pages/role-select/role-select.tsx](../../../app/src/pages/role-select/role-select.tsx))

Becomes **multi-select** (brainstorm Q6 C):

- Two checkboxes: 球员, 球队. Admin is never self-selectable here.
- Must pick ≥1; "下一步" is disabled until then.
- Selection is stored in a transient `pendingRoleForms: Role[]` state on the auth store (ordered — player first if both selected). We do NOT insert role rows here; instead we route the user through the corresponding onboarding forms one at a time. Each form's `POST /players` or `POST /teams` inserts both the profile and the role row atomically on the server.
- First form submit sets `activeRole` to that role (per § 3 behavior). Subsequent form submits add roles without changing `activeRole`. The client does NOT call `PUT /auth/active-role` during this flow — the user lands on the home page viewing as their first-submitted role. They can switch later via the role-switch popup.

### Role-switch popup ([app/src/pages/profile/role-switch-popup.tsx](../../../app/src/pages/profile/role-switch-popup.tsx))

- Renders items from `auth.roles`. Users with a single role see no switcher (or a disabled one showing their current role).
- Up to three possible items: 球员, 球队, 管理员 (with admin icon + subtitle "前往管理后台").
- Tapping 球员 or 球队: `PUT /auth/active-role`, update store. Existing behavior extended.
- Tapping 管理员: no server call; navigate to `/pages/admin-landing/admin-landing`.

### New page `pages/admin-landing`

Small page with:

- "管理员身份" header.
- Card showing the admin URL (`https://cuji-dev.cloud/admin` in prod, `http://localhost:5173/admin` in dev) with a "复制链接" button.
- "返回球员身份" / "返回球队身份" shortcut(s) that call `PUT /auth/active-role` for the user's most recent non-admin active role and navigate back.
- No actual admin logic.

### Profile page ([app/src/pages/profile/profile.tsx](../../../app/src/pages/profile/profile.tsx))

Adds a **"我的身份" card** below the profile header:

- Lists each role the user has. For `player` / `team` the row shows the profile's audit-status badge (未审核 / 审核中 / 已通过 / 已驳回). For `admin` the row shows a "管理员" badge.
- Active role is marked with a highlight.
- Each non-active row is tappable to switch.

Below the card: **"+ 添加身份"** button appears if the user lacks at least one of `player` / `team`. Tapping routes to the corresponding onboarding flow (existing player multi-step edit under [`pages/profile/player/edit/`](../../../app/src/pages/profile/player/edit/) or team form at [`pages/profile/team/form/form.tsx`](../../../app/src/pages/profile/team/form/form.tsx)). The onboarding's final submit inserts both the profile and the role row on the server.

### Types ([app/src/types/user.ts](../../../app/src/types/user.ts))

```ts
export type Role = 'player' | 'team' | 'admin'

export const ROLE_TO_USER_TYPE: Record<Role, number> = {
  player: 1, team: 2, admin: 9,
}
export const USER_TYPE_TO_ROLE: Record<number, Role | null> = {
  0: null, 1: 'player', 2: 'team', 9: 'admin',
}

export const ROLE_LABELS: Record<Role, string> = {
  player: '球员', team: '球队', admin: '管理员',
}
```

The existing `UserType` enum stays for legacy callers during the transition.

### Request layer

No change. [`request.ts`](../../../app/src/utils/request.ts) continues injecting the JWT; the new `roles` / `activeRole` claims are opaque to the request layer.

---

## § 5. Admin panel UI

### Auth store ([admin/src/stores/auth.ts](../../../admin/src/stores/auth.ts)) + [AuthGuard](../../../admin/src/router/AuthGuard.tsx)

- Store gains `roles: Role[]`.
- `AuthGuard` gate flips from `userType === 9` to `roles.includes('admin')`. This is the key unlock: an admin currently viewing as player in the mini-program can still access the web admin panel with the same JWT.

### User list page ([admin/src/pages/users/index.tsx](../../../admin/src/pages/users/index.tsx))

- "身份" column becomes a **role-chips cell**: up to three colored tags (球员, 球队, 管理员). Users with all three show all three.
- Filter changes from single-select "身份" dropdown to multi-select "包含身份". Server translates to `WHERE user.id IN (SELECT user_id FROM user_role_v2 WHERE role IN (...))`.

### User detail / edit page ([admin/src/pages/users/\[id\].tsx](../../../admin/src/pages/users/[id].tsx))

- "身份" section: current roles as chips. The `admin` chip has an `×` affordance; player/team chips do not (V1 no user-initiated role removal).
- "授予管理员" button: enabled only if target doesn't already have `admin`. Opens confirm modal → `POST /admin/users/:id/roles { role: 'admin' }`. On success shows toast "已授予管理员身份,将在用户下次登录后生效".
- Revoking admin: tap `×` on the admin chip → confirm modal → `DELETE /admin/users/:id/roles/admin`. Same "生效于下次登录" toast.
- Granting/revoking player or team is NOT offered in V1.

### Audit log page

No schema change — [`AuditLog`](../../../server/prisma/schema.prisma#L331) already has `action`. New values `grant_role` / `revoke_role` get labels added to the label dictionary:

```ts
const ACTION_LABELS = {
  // ...existing...
  grant_role: '授予身份',
  revoke_role: '撤销身份',
}
```

### Service layer ([admin/src/services/](../../../admin/src/services/))

- `user.service.ts`: `grantRole(userId, role)`, `revokeRole(userId, role)`.
- `auth.service.ts`: login response typing gains `roles: Role[]`.

### Compatibility window

Within a single release, both `userType` and `roles` are returned by the API. The admin panel can continue to read `userType` for legacy code paths — but the `AuthGuard` flip to `roles.includes('admin')` must land in the same deploy as the JWT shape change, or the entire admin panel will reject valid admins during the rollout.

---

## § 6. Testing

### Server (Jest, `server/`)

- `AuthService.loginByWechat` / `loginByPhone` — returns full `roles[]` for multi-role user; returns `roles: []` for newly-registered phone-login user.
- `AuthService.setActiveRole` (renamed from `setUserType`) — rejects role not in user's set (403); accepts and re-signs JWT on valid role; updates `user.userType`.
- `AdminService.grantRole` — inserts `user_role_v2`; writes `AuditLog` with `action='grant_role'` and before/after of role set; refuses non-admin actor (403); refuses `role !== 'admin'` (400).
- `AdminService.revokeRole` — refuses last-admin revoke (409); resets `user.userType` if revoked role was active; writes audit log with `action='revoke_role'`.
- `PlayerService.create` / `TeamService.create` — on create, upserts `user_role_v2` row for that role; idempotent on repeat calls.
- `RolesGuard` — gates on `roles.includes(x)`, not `activeRole === x`.

### Server E2E (Supertest, `server/test/`)

- Full journey: new user phone-login (`roles: []`) → `POST /players` (roles now `['player']`) → `POST /teams` (`['player','team']`) → `PUT /auth/active-role` toggles `activeRole` → admin grants `'admin'` → target re-logs-in → target sees all three roles.
- Migration: seed a user with `userType=1` AND a `TeamProfile` row simulating pre-migration leakage → run migration → `user_role_v2` contains both `'player'` and `'team'` rows for that user.

### App (Vitest, `app/`)

- `auth.store` — `setAuth({ roles, activeRole })` persists to storage; rehydrates correctly; `userType` mirror field stays in sync.
- `role-switch-popup` — renders exactly the roles in `auth.roles`; tapping admin navigates to admin-landing; tapping player/team calls `setActiveRole`.
- `role-select` multi-select — requires ≥1; queues `pendingRoleForms` correctly; empty selection disables submit.
- `guestGuard` — unaffected.

### Admin (Vitest, `admin/`)

- `AuthGuard` — admits users with `roles.includes('admin')` regardless of `activeRole`.
- `UserListPage` role-chips cell — renders 0/1/2/3 chips correctly; filter applies `role IN (...)`.
- `UserDetailPage` — grant action disabled when target already has admin; revoke offered only on admin chip; shows "下次登录生效" toast after success.

### App Playwright smoke (`app/smoke/h5-smoke.spec.ts`)

- H5 login → role-select with both checkboxes → verify switcher contains both → switch to each and verify header reflects active role.

### Manual verification

- Web admin panel (Chrome): grant admin to a regular user → have that user log in via H5 mini-program → verify 管理员 / 前往管理后台 row appears in role-switch popup → tap it → admin-landing page renders with copyable URL.

---

## Rollout

1. Deploy server with new Prisma migration + backfill SQL + new JWT shape + new endpoints (keeps old `PUT /auth/user-type` as alias, keeps `userType` in login response).
2. Deploy app + admin in the same release window. Admin panel's `AuthGuard` flip MUST land in the same deploy as the JWT shape change.
3. One release later: remove `PUT /auth/user-type` alias; remove `userType` mirror field from the app auth store; server keeps the `user.userType` DB column (it's the active-role pointer).

## Open questions / follow-ups (explicitly out of V1)

- Per-admin fine-grained permissions (`AdminPermission` hookup).
- User-initiated role removal/hiding.
- Synchronous JWT invalidation on role grant/revoke.
- Admin-granted player/team roles (not just admin).
- Multiple Player or Team profiles per user.
