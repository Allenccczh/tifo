# Team module architecture

## Overview

The team module provides CRUD for the authenticated owner's team profile and public browse access for all teams except those explicitly taken down.

## Write behavior

- `create()` inserts the initial `teamProfile` record with audit status set to pending.
- `updateMyProfile()` updates the record in place and conditionally resets visible profiles to pending review, preserving status 3 and the takedown reason.
- New clients save through `saveMyProfile()` / `PUT me/partial`, which reuses creation/update mapping but preserves existing moderation fields. Legacy create/update endpoints retain automatic review submission.
- `POST me/submit` and `POST me/cancel-review` share player review transition data. Hidden profiles toggle only the resubmission marker; existing state, marker and timestamp guard every review update against concurrent moderation.
- Participation info is stored as optional province/city fields plus a free-text competition name; legacy competition fields remain untouched for compatibility.

## Browse behavior

- `findAll()` always excludes `auditStatus: 3` and then adds region, business-entity, registration-type, competition, and keyword filters.
- JSON-array-like fields are filtered through OR composition for the requested values.

## Access rule

- `findOne()` allows taken-down profile reads only to the owning user.
- The public detail route uses `OptionalJwtAuthGuard` to populate the owner identity from a valid bearer token; without a valid identity, it applies anonymous visibility rules. This also allows owners to open their own status-card links while the profile is taken down.
- Everyone else sees pending, approved and rejected profiles; only an explicit admin re-approval restores taken-down teams.
