# Admin module

This module owns moderation, review actions, audit-log creation, and platform management for the admin web panel.

## Quick reference

- Main files: `admin.controller.ts`, `admin.service.ts`, `dto/`
- DTOs: `admin-filter.dto.ts`, `audit-action.dto.ts`, `user-filter.dto.ts`, `edit-user.dto.ts`
- Main dependency: Prisma access to user, player, team, match, fileRecord, and auditLog tables

## Documentation

- `architecture.md` -- moderation query flow, approve/reject behavior, and audit-log writes

## Key concepts

- Admin queries surface both player and team records with attached user metadata.
- Every edit or audit action records before/after state in `auditLog`.
- Approving or rejecting an explicitly submitted player/team/agent review records its result and queues an eligible service-account notification in the same transaction. Takedown closes a pending round without sending a result.
- Rejections and takedowns require a nonblank reason. Legacy `report_reject` requests are normalized to `reject` (status 2) and new audit logs record `reject`.

## Endpoints

*Updated: 2026-04-17 — expanded for admin web panel*

### Original (audit)

- `GET /admin/players` — player list with audit filter
- `GET /admin/players/:id` — player detail
- `POST /admin/players/:id/audit` — approve/reject player
- `GET /admin/teams` — team list with audit filter
- `GET /admin/teams/:id` — team detail
- `POST /admin/teams/:id/audit` — approve/reject team
- `POST /admin/files/restore` — restore files from backup

### Added for web panel

- `GET /admin/dashboard/stats` — platform statistics (counts + today's signups)
- `GET /admin/users` — paginated user list with phone/nickname/userType search
- `GET /admin/users/:id` — user detail with associated profiles
- `PUT /admin/users/:id` — edit user with audit logging
- `PUT /admin/users/:id/verifications/team` updates `TeamProfile.isVerified` independently of profile audit status and records the before/after value. Player V is read-only in admin and comes from self-service real-name verification.
- `GET /admin/files` — paginated file record list
- `GET /admin/audit-logs` — paginated audit log list

### Content CRUD

- `POST /admin/matches` — create match
- `PUT /admin/matches/:id` — edit match with audit logging
- `DELETE /admin/matches/:id` — delete match with audit logging
- `POST /admin/dict/:type` — create dictionary entry
- `PUT /admin/dict/:type/:id` — edit dictionary entry
- `DELETE /admin/dict/:type/:id` — delete dictionary entry

### Custom competition merge (#64)

Teams may submit a free-text `customCompetition` that never enters the official `Competition`
dictionary, fragmenting filtering. These endpoints surface and standardize those values; merge/promote
re-point `TeamProfile.competitions` (a JSON array of official competition IDs) and clear the team's
`customCompetition`, with per-team `auditLog` entries.

- `GET /admin/custom-competitions` — distinct non-empty custom values: `[{ value, teamCount, teams }]`
- `PUT /admin/custom-competitions` — rename (empty value clears) custom text on every matching team
- `POST /admin/custom-competitions/merge` — map custom value into an existing official competition
- `POST /admin/custom-competitions/promote` — create a new official competition then merge into it

- 下架状态仍为 3；`takedownReviewPending` 标记下架资料是否已重提。重提后同时进入待审核和下架列表，计入待审核数量。驳回重提资料保留 3、清除标记并更新原因；只有 approve 恢复公开。审核及日志在同一事务写入，并匹配状态、重提标记和更新时间，冲突要求刷新。普通编辑不可修改重提标记。
- 条件写入必须使用 `updateMany` 并检查 count，再读取成功结果和记录审计日志。MySQL 重复读事务中，带扩展条件的 `update` 可能在实际影响 0 行时返回旧快照，不能以其返回值或是否抛 P2025 判断成功。
