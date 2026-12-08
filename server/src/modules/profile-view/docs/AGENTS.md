# Profile-view module

"Who viewed me" tracking for player/team profiles, plus an incognito setting.

## Quick reference

- Main files: `profile-view.controller.ts`, `profile-view.service.ts`
- DTOs: `dto/record-view.dto.ts`, `dto/update-view-settings.dto.ts`
- Prisma model: `ProfileView`
- Base route: `/profile-views` (under the global `api/v1` prefix)

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/profile-views` | auth | Record a profile view (`RecordViewDto`) |
| GET | `/profile-views/mine` | auth | Visitors who viewed the current user |
| DELETE | `/profile-views/mine` | auth | Clear the visitor list |
| GET | `/profile-views/unread-count` | auth | Unread visitor count (badge) |
| GET | `/profile-views/settings` | auth | Read incognito setting |
| PUT | `/profile-views/settings` | auth | Toggle incognito (`UpdateViewSettingsDto.incognito`) |

## Key concepts

- Self-views are skipped; an incognito viewer (`User.incognitoView`) is not recorded at all; repeat views within 24h are de-duplicated.
- All endpoints are auth-scoped to `CurrentUser`.
- Recording, listing, unread counts, and clearing use the JWT session's `activeRole`; owning a team never overrides an active player identity. Player lists show team visitors, and team lists show player visitors.
- Badges count unique visible visitors within 30 days, using the same profile filters as the list. Reading a list updates only `playerProfileViewsSeenAt` or `teamProfileViewsSeenAt`; the two identities keep independent unread state. The migration initializes both from the legacy `profileViewsSeenAt` timestamp.

- Taken-down player/team visitors are omitted from both lists and unread badges; pending and rejected visitors remain visible. Views of taken-down targets are not recorded.
