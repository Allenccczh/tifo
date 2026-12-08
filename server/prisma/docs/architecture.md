# Database architecture

## Overview

The TiFo database schema consists of 27 models organized into core identity, domain profiles, recruitment & social, chat, and reference/support tables. All models live in a single `schema.prisma` file using MySQL as the backing store.

## Key design decisions

1. **Single-file schema**: All 27 models in one `schema.prisma` file for simplicity. The schema is small enough that splitting into multiple files adds overhead without benefit.

2. **Explicit junction tables for M:N**: `PlayerPositionRelation`, `PlayerTacticalRoleRelation`, and `UserRoleRelation` use explicit join models with auto-increment IDs rather than Prisma's implicit many-to-many. This allows adding metadata to relationships in the future.

3. **JSON columns for flexible structured data**: Fields like `currentLocations`, `matchTypes`, `competitions`, `configJson`, `formerNames`, and `galleryUrls` store structured arrays/objects as JSON. This avoids schema proliferation for data that varies per user but is always consumed as a whole unit.

4. **Application-layer validation**: JSON fields are not constrained at the database level. Validation is handled by class-validator DTOs in the NestJS service layer.

5. **Soft identity via userType**: Rather than separate auth tables, `User.userType` (0=unselected, 1=player, 2=team, 9=admin) determines which profile extension exists. A user can only have one of `PlayerProfile` or `TeamProfile`.

6. **Encrypted sensitive data**: `PlayerProfile.idNumber` is stored encrypted (widened to VarChar(18) post-migration to accommodate ciphertext). Encryption/decryption happens in the service layer using `ENCRYPTION_KEY`.

## Entity relationships

```
User (identity root)
  |-- 1:1 --> PlayerProfile (optional, when userType=1)
  |             |-- 1:N --> PlayerCareer
  |             |-- M:N --> Position (via PlayerPositionRelation)
  |             |-- M:N --> TacticalRole (via PlayerTacticalRoleRelation)
  |-- 1:1 --> TeamProfile (optional, when userType=2)
  |-- 1:1 --> PlayerDraft (transient form state)
  |-- 1:N --> FileRecord
  |-- 1:N --> AuditLog (as operator)
  |-- 1:N --> AdminPermission
  |-- M:N --> RoleCategory (via UserRoleRelation)
```

## Model groups

### Core identity

| Model | Purpose | Key fields |
|-------|---------|------------|
| `User` | Login identity, JWT subject | `openid` (unique), `phone`, `userType`, `isActive` |
| `AdminPermission` | V1.0 reserved permission flags | `userId`, `permission` |

### Domain profiles

| Model | Purpose | Relation | Key fields |
|-------|---------|----------|------------|
| `PlayerProfile` | Player career data | 1:1 with User | `realName`, `idNumber` (encrypted), `birthDate`, `height`, `weight`, `preferredFoot`, `auditStatus` |
| `PlayerCareer` | Career history entries | N:1 with PlayerProfile | `category`, `teamName`, `startDate`, `endDate`, `appearances` |
| `TeamProfile` | Team organization data | 1:1 with User | `teamName`, `locationProvince`, `competitionLocationProvince`, `competitionName`, `auditStatus` |
| `PlayerDraft` | In-progress form state | 1:1 with User | `step`, `data` (JSON blob of partial form) |
| `Match` | Public match schedule | Standalone | `competition`, `homeTeam`, `awayTeam`, `matchDate`, `status` |

### Reference/dictionary tables

| Model | Purpose | Pattern |
|-------|---------|---------|
| `Position` | Field positions (GK, LB, CB, etc.) | `name`, `abbreviation` (unique), `enabled`, `sortOrder` |
| `TacticalRole` | Tactical roles grouped by `groupName` | `name`, `groupName`, `enabled`, `sortOrder` |
| `Competition` | Competition registry | `name`, `type`, `level`, `enabled`, `sortOrder` |
| `RoleCategory` | User job categories | `name`, `enabled`, `sortOrder` |

### Support tables

| Model | Purpose |
|-------|---------|
| `FileRecord` | Upload tracking (user, URL, type, size, purpose) |
| `AuditLog` | Admin action history with `beforeData`/`afterData` JSON snapshots |
| `CardTemplate` | Status card UI templates with `configJson` |
| `ImageBackup` | LONGBLOB backup of an uploaded image, keyed 1:1 to `FileRecord` |

### Recruitment & social

| Model | Purpose | Key fields |
|-------|---------|------------|
| `Job` | Team recruitment postings | `teamId`, `title`, `positions` (JSON Position ids), `headcount`, `salaryMin/Max` |
| `Application` | Player applications to a job/team | `playerId`, `jobId?`, `teamId`, `resumeType`, `conversationId` |
| `TeamMember` | Team roster / membership identities | `teamId`, `playerId`, `status` (pending/requested/active), `role` (owner/admin/member) |
| `Favorite` | User bookmarks | `userId`, `targetType` (job/player/team), `targetId` |
| `ProfileView` | "Who viewed me" records | `viewerId`, `viewerRole`, `targetId`, `targetType` |
| `AdBanner` | Public home-page banners | `imageUrl`, `linkType`, `linkValue`, `enabled`, `startAt/endAt` |

### Chat (self-hosted IM)

| Model | Purpose |
|-------|---------|
| `Message` | Persisted 1:1 chat messages (`conversationId`, `senderId`, `type`, `content`, `createdAt`) |
| `ConversationState` | Per-conversation first-reply gate state |

### Roles & junctions

| Model | Purpose |
|-------|---------|
| `UserRole` | Role grants on a user (`role` = player/team/admin, with `grantedBy`) |
| `UserRoleRelation` | Explicit M:N join: User ↔ RoleCategory |
| `PlayerPositionRelation` | Explicit M:N join: PlayerProfile ↔ Position |
| `PlayerTacticalRoleRelation` | Explicit M:N join: PlayerProfile ↔ TacticalRole |

## JSON field inventory

| Model | Field | Typical shape |
|-------|-------|---------------|
| `PlayerProfile` | `currentLocations` | `[{ province, city }]` |
| `PlayerProfile` | `matchTypes` | `["professional", "amateur"]` |
| `PlayerProfile` | `propertyLocations` | `[{ province, city }]` |
| `PlayerProfile` | `nationalTeamExp` | `{ level, years }` or similar |
| `PlayerProfile` | `proLeagues` | `["CSL", "CL1"]` |
| `PlayerProfile` | `availabilityTypes` | `["transfer", "loan"]` |
| `TeamProfile` | `formerNames` | `["Old Name 1"]` |
| `TeamProfile` | `registrationTypes` | `["professional", "amateur"]` |
| `TeamProfile` | `competitions` | `["CSL", "FA Cup"]` |
| `TeamProfile` | `galleryUrls` | `["https://..."]` |
| `CardTemplate` | `configJson` | `{ bgColor, accentColor, ... }` |
| `AuditLog` | `beforeData`, `afterData` | Full profile JSON snapshots |
| `PlayerDraft` | `data` | Partial form state blob |

## Indexes

Strategic indexes support the main query patterns:

- **User**: `phone`, `userType`
- **PlayerProfile**: `careerStatus`, `auditStatus`, `nationality`, `birthDate`, `hukouProvince`
- **TeamProfile**: `auditStatus`, `locationProvince`, `hasBusinessEntity`
- **Match**: `competitionType`, `status`, `matchDate`
- **AuditLog**: `operatorId`, `(targetType, targetId)`, `createdAt`

## Migration history

| Migration | Date | Purpose |
|-----------|------|---------|
| `20260312011019_init` | 2026-03-12 | Initial schema (all 15 tables) |
| `20260314185333_add_match_table` | 2026-03-14 | Added Match model |
| `20260315061516_add_player_draft` | 2026-03-15 | Added PlayerDraft model |
| `20260315084644_widen_id_number_for_encryption` | 2026-03-15 | Widened idNumber for encrypted values |
| `20260316041152` | 2026-03-16 | Schema refinement |
| `20260328215526_add_match_team_logos` | 2026-03-28 | Added team logo fields to Match |

## Patterns in use

- **Cascade delete**: All child relations use `onDelete: Cascade` from User, so deleting a user removes all associated data (see `schema.prisma`)
- **Unique constraints on junction tables**: `@@unique([playerId, positionId])` prevents duplicate M:N entries
- **Column name mapping**: camelCase Prisma fields map to snake_case MySQL columns via `@map()` and `@@map()`
- **Auto-increment unsigned int IDs**: All models use `@db.UnsignedInt` for primary keys
- **Timestamp convention**: `createdAt` with `@default(now())` and `updatedAt` with `@updatedAt` on mutable models
