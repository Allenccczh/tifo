# Player module architecture

## Overview

The player module combines profile CRUD, draft persistence, browse filters, and takedown-aware read rules.

## Write workflow

- `create()` runs inside a Prisma transaction.
- The transaction writes the main `playerProfile` record plus positions, tactical roles, and ordered career rows.
- Successful full writes delete any saved draft.

## Draft and partial-update workflow

- Drafts are stored with `getDraft()`, `saveDraft()`, and `deleteDraft()`.
- `patchMyProfile()` supports incremental writes and creates a placeholder profile if one does not already exist.
- Full updates replace relation tables and conditionally reset non-taken-down profiles to pending review. Existing takedowns and their reasons survive edits, including concurrent saves.

## Browse and access rules

- `findAll()` exposes public browse data with pagination and filter DTO support.
- `findMyProfile()` is protected and returns related positions, tactical roles, and careers.
- Public lists, invite search and details include statuses 0/1/2. Taken-down details (3) are available only to the owner; public details use optional JWT authentication. Submission and cancellation cannot clear a takedown.

## Integration points

- App calls come primarily from `app/src/services/player.service.ts`.
- Admin moderation operates on the same player records and writes audit logs through the admin module.
- `PlayerIdentityVerificationService` owns daily attempt reservation, Tencent Cloud result mapping, encrypted identity persistence, and the successful transition to `isVerified = true`.
