# TiFo data model

## Overview

The authoritative schema lives in `server/prisma/schema.prisma`. App-side contracts live under `app/src/types/` and mirror the server envelope and domain records.

PlayerProfile and TeamProfile retain `auditStatus=3` for hidden profiles and add `takedownReviewPending` (`takedown_review_pending`, boolean, default false). Resubmission toggles this marker without restoring visibility; approval alone clears the takedown. Owner API responses project hidden profiles to rejected (2) or pending (0), omit the marker and retain the rejection reason. Admin APIs expose both internal fields. Historical moderation results are not rewritten by the additive migration.

## Core entities

### User

- Source: `server/prisma/schema.prisma`
- App contract: `app/src/types/user.ts`
- Role: login identity, JWT subject, and owner link for player/team profiles
- `PlayerProfile.isVerified` and `TeamProfile.isVerified` (`is_verified`, boolean, default `false`) drive the V badge only for the matching identity and remain independent of each profile's `auditStatus`. Player V is granted by Tencent Cloud identity verification; team V remains admin-controlled. `User` has no verification field.

### PlayerProfile

- Source: `server/prisma/schema.prisma`
- App contract: `app/src/types/player.ts`
- Related tables: `PlayerCareer`, `PlayerPositionRelation`, `PlayerTacticalRoleRelation`
- Behavior: profile creation and updates reset `auditStatus` to require review
- Identity verification: `identityVerifiedAt` and the provider request ID record a successful Tencent Cloud two-element check. Attempt date/count enforce three remote attempts per day; a short-lived in-progress timestamp serializes paid calls for one player. A verified profile's `realName` and encrypted `idNumber` are immutable.

### TeamProfile

- Source: `server/prisma/schema.prisma`
- App contract: `app/src/types/team.ts`
- Behavior: team records use the same audit pattern as players
- `trophyWallUrls` (`trophy_wall_urls`, nullable JSON) stores up to three image URLs for the trophy wall; an empty array clears it. Uploads use the existing image validation/backup flow with purpose `team_trophy_wall`.

### AgentProfile

- One profile per user, with a personal or company registration subject. Resource strings are stored in familiarity order.
- Company proof lives in a separate private AgentProof table. Public profile queries require audit status 1 and select public fields.
- Agent jobs and applications carry `agentId`; each record belongs to one publishing or receiving profile. Existing team rows retain their `teamId`.

### Match

- Source: `server/prisma/schema.prisma`
- App contract: `app/src/types/match.ts`
- Role: public browse feed for competitions, schedules, and venue data

### CardTemplate

- Source: `server/prisma/schema.prisma`
- App contract: `app/src/types/card.ts`
- Role: enabled templates surfaced by the status-card module

### AuditLog

- Source: `server/prisma/schema.prisma`
- Role: records admin edits and audit decisions with before/after payloads

### FileRecord and ImageBackup

- Source: `server/prisma/schema.prisma`
- `FileRecord` tracks uploaded files (path, purpose, owner)
- `ImageBackup` stores a BLOB copy of each uploaded image for redundancy (1:1 with `FileRecord`)

### PlayerDraft

- Source: `server/prisma/schema.prisma`
- Role: persists in-progress player form data (1:1 with `User`) so multi-step profile entry survives page exits
- Fields: `step` (current form step), `data` (JSON blob of partial profile)

### AdminPermission

- Source: `server/prisma/schema.prisma`
- Role: stores per-user permission strings for admin access control (V1.0 reserved)

### UserRoleRelation

- Source: `server/prisma/schema.prisma`
- Role: M:N junction between `User` and `RoleCategory` for user-to-career-category mapping

## V3 and social entities

These models back the PRD-v3 招聘 pivot and the social/engagement features.

### Job

- Source: `server/prisma/schema.prisma` (`Job`)
- App contract: `app/src/types/job.ts`
- Role: a team's recruitment (招聘) posting — positions, headcount, salary range, location, optional linked `Match`, with `status` (draft/published/closed), `auditStatus`, and soft delete

### Application

- Source: `server/prisma/schema.prisma` (`Application`)
- Role: a player's 投递 to a team, optionally tied to a `Job` and a chat `conversationId`; `resumeType` is `status_image` or `profile_link`

### TeamMember

- Source: `server/prisma/schema.prisma` (`TeamMember`)
- Role: N:M `TeamProfile`↔`PlayerProfile` membership with invitation `status` (pending/requested/active) and `role` (owner/admin/member)

### Favorite

- Source: `server/prisma/schema.prisma` (`Favorite`)
- Role: a user's 收藏 of a `targetType` (job/player/team), unique per (user, target)

### ProfileView

- Source: `server/prisma/schema.prisma` (`ProfileView`)
- Role: records 谁看过我 view events keyed by (viewer, target) with role tags for aggregation

### AdBanner

- Source: `server/prisma/schema.prisma` (`AdBanner`)
- Role: home banner with image, `linkType`/`linkValue` target, `sortOrder`, `enabled`, click count, and optional time window
- `linkType`: `external` (copy URL), `job` / `team` (detail ID), or `page` (mini-program page path). The introduction target is `/pages/common/introduction/introduction`.

### Message and ConversationState

- Source: `server/prisma/schema.prisma`
- `Message` stores self-hosted IM messages (`type` text/resume_link/status_image) with read receipts
- Nullable `senderRole` / `recipientRole` preserve legacy history and are populated for v2 messages. V2 conversation ids include both roles, isolating reply-gate state without a new table.
- `ConversationState` backs the first-reply gate, tracking `status` (pending/active) per conversation

### UserRole

- Source: `server/prisma/schema.prisma` (`UserRole`, table `user_role_v2`)
- Role: multi-role membership — one row per (user, role) where role is `player`/`team`/`admin`; powers the roles-based admin gate

## Reference data

- `Position`
- `TacticalRole`
- `Competition`
- `RoleCategory`

These power browse filters and profile selections. The app loads them through `app/src/services/dict.service.ts`.

## Contract conventions

- API envelope types are defined in `app/src/types/api.ts`.
- Paginated list endpoints return `{ items, total, page, pageSize }`.
- Player and team browse filters are defined in `app/src/types/player.ts` and `app/src/types/team.ts`.
- Match browse filters are defined in `app/src/types/match.ts`.

## Ownership and visibility rules

- Public list endpoints only return approved player and team records.
- Detail endpoints may return unapproved records only to the owning user.
- Admin routes bypass those browse restrictions and operate directly on profile records plus `AuditLog` entries.

## Related docs

- `api.md` for route-level usage
- `architecture.md` for where these models are read and written
- `../docs/schema/` for field-level JSON exports derived from the schema

## Discovery quality and activity

- User.lastActiveAt (nullable last_active_at) is account-level, server-generated foreground/login activity; unknown historical values stay null.
- PlayerProfile.profileScore and TeamProfile.profileScore (profile_score, unsigned tinyint, default0) are server-maintained completeness caches, never editable inputs. Writes refresh scores inside the data transaction. Historical scores are backfilled by db:backfill-profile-scores without modifying activity, moderation fields or profile timestamps.
- The migration adds a lastActiveAt index and an isVerified/profileScore index on each profile table. Today is computed per request in Asia/Shanghai; no daily rank cache or scheduled reset is used.

## 服务号资料审核提醒

- `wechat_official_follower` 按服务号 AppID 和 OpenID 的摘要定位，按 AppID 与 UnionID 唯一匹配。取消关注后清空两个微信用户标识和关注时间，保留摘要及事件时间用于过滤旧事件。
- `review_notification_setting` 与用户一对一，记录服务号、微信身份摘要、同意时间及开关。切换角色共用设置，换绑后须重新开启。
- `review_notification_delivery` 以 `profile_review.id` 为主键和外键，记录接收者摘要、状态、尝试次数、领取时间、下次执行时间及微信回执。审核记录随用户注销级联删除。保留并继续忽略旧订阅字段和表。

详见[服务号审核提醒](weixin/review-notifications.md)。
