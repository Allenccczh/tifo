# Match module

This module serves public match browse data with pagination and simple filter composition.

## Quick reference

- Main files: `match.controller.ts`, `match.service.ts`, `dto/`

## Key concepts

- `findAll()` supports competition type, status, city, date range, and keyword filters.
- Results are ordered by `matchDate` and `matchTime` descending.
- Match data is not approval-gated the way player and team data is.
- New-schedule reminders use WeChat template 8581 and are enabled via `MATCH_REMINDER_MODE` and `MATCH_REMINDER_TEMPLATE_ID`. `trial` opens the experience mini program and allows users with a bound WeChat account to subscribe.
- Only an opted-in admin create with an upcoming kickoff and explicitly selected team IDs queues a reminder. A saved grant applies to one team and one successful send. The sender uses the publication and current match team IDs and verifies the current WeChat identity.
- `GET /team-match-reminder` returns the owner's current grant. `POST /team-match-reminder/decision`, `PUT /team-match-reminder/team`, and `DELETE /team-match-reminder/team/:id` record a choice, move the grant, and cancel it.
