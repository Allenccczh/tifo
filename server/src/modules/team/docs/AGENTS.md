# Team module

This module owns team profile lifecycle and browse behavior that hides only taken-down profiles.

## Quick reference

- Main files: `team.controller.ts`, `team.service.ts`, `dto/`
- Main dependency: Prisma teamProfile queries with shared pagination types

## Documentation

- `architecture.md` -- team profile write flow, browse filters, and visibility rules

## Key concepts

- `PUT /teams/me/partial` saves the authenticated owner's editable data without changing existing moderation fields, creating the profile with the existing initial status 0 when missing. Retries update the same user-owned profile. Legacy POST `/teams` and PUT `/teams/me` retain automatic submission for existing clients.
- `POST /teams/me/submit` validates the team name and enters pending review; `POST /teams/me/cancel-review` sets an ordinary profile to status 2 without a reason. Approved profiles cannot be cancelled. Both actions share player review transition data and conditional writes matching status, resubmission flag and `updatedAt`.
- Public team browse includes statuses 0/1/2 and excludes status 3.
- Team detail accepts optional JWT authentication: a valid token identifies the owner, who can read their own taken-down profile. Anonymous/other users can read statuses 0/1/2; only admin approval restores a taken-down team.
- Owner responses show taken-down profiles as rejected (2), or pending (0) after explicit submission, and omit `takedownReviewPending`. Save-only requests preserve internal status 3 and its marker/reason. Submitting/cancelling toggles only the marker; approval alone restores visibility. Historical takedowns without a reason use a generic rejection hint.
- The data model is flatter than the player module because there are no relation tables like careers or positions.
- Conditional profile saves use `updateMany` and verify the affected count before reading the result in the same transaction. A stale snapshot returns 409 rather than reporting unsaved fields as successful.

- profileScore awards 10 points each for logo, name, WeChat ID, description and registration subject, and 5 each for founding year, location, gallery, proof document, social QR code, short name, home venue, trophy wall, competition name and competition location. Legacy registration and competition data remain eligible. Saves, admin edits and custom competition changes refresh the cache transactionally. Discovery applies the shared five-tier order before pagination.
- The optional WeChat ID is available in owner editing responses and omitted from public team responses. A null or blank value clears it, while older clients can omit it to preserve the saved value.
