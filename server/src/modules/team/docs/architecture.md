# Team module architecture

## Overview

The team module provides CRUD for the authenticated owner's team profile and public browse access for approved teams.

## Write behavior

- `create()` inserts the initial `teamProfile` record with audit status set to pending.
- `updateMyProfile()` updates the record in place and conditionally resets visible profiles to pending review, preserving status 3 and the takedown reason.
- New clients save through `saveMyProfile()` / `PUT me/partial`, which reuses creation/update mapping and resets an approved team to pending on save, even if the subsequent submission fails. Other existing states are preserved. Legacy create/update endpoints retain automatic review submission.
- `POST me/submit` and `POST me/cancel-review` share player review transition data. Hidden profiles toggle only the resubmission marker; existing state, marker and timestamp guard every review update against concurrent moderation.
- Participation info is stored as optional province/city fields plus a free-text competition name; legacy competition fields remain untouched for compatibility.

## Browse behavior

- `findAll()` requires `auditStatus: 1` and then adds region, business-entity, registration-type, competition, and keyword filters.
- JSON-array-like fields are filtered through OR composition for the requested values.

## Access rule

- `findOne()` restricts unapproved profile reads to the owner.
- The public detail route uses `OptionalJwtAuthGuard` to populate the owner identity from a valid bearer token; without a valid identity, it applies anonymous visibility rules. This also allows owners to open their own status-card links while the profile is taken down.
- Other viewers, mixed discovery and public user lookup see only approved teams.
