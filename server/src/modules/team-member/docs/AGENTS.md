# Team-member module

Team roster and multi-role team identities: invitations, join requests, role
management, and membership lookups. Backs the app's team identity / invite flows.

## Quick reference

- Main files: `team-member.controller.ts`, `team-member.service.ts`
- DTOs: `dto/invite.dto.ts`, `dto/respond.dto.ts`, `dto/update-member-role.dto.ts`, `dto/request-join.dto.ts`
- Prisma model: `TeamMember` (links a `User` to a `TeamProfile` with role + status)
- Base route: `/team-members` (under the global `api/v1` prefix)

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/team-members/invite` | auth | Team invites a player (`InviteDto`) |
| POST | `/team-members/request` | auth | Player requests to join (`RequestJoinDto`) |
| GET | `/team-members/requests/mine` | auth | Pending join requests for my teams |
| GET | `/team-members/notifications/count` | auth | Invite/request badge counts |
| PUT | `/team-members/:id/approve` | auth | Approve a join request (`RespondDto`) |
| PUT | `/team-members/:id/respond` | auth | Accept/decline an invitation (`RespondDto`) |
| DELETE | `/team-members/:id/leave` | auth | Leave a team |
| DELETE | `/team-members/:id/remove` | auth | Remove a member |
| PUT | `/team-members/:id/role` | auth | Change a member's role (`UpdateMemberRoleDto`) |
| GET | `/team-members/invitations/mine` | auth | My incoming invitations |
| GET | `/team-members/mine` | auth | My team identities |
| GET | `/team-members/by-player/:playerId` | `@Public()` | Teams a player belongs to |
| GET | `/team-members/by-team/:teamId` | `@Public()` | Members of a team |

## Key concepts

- Invite (team → player) and request (player → team) are the two entry paths; both
  resolve into `TeamMember` rows with a status that the counterpart resolves via
  `approve` / `respond`.
- `by-player` and `by-team` lookups are public so profile pages can render rosters
  for guests.

- Public rosters and membership lists reject taken-down target profiles and exclude taken-down related profiles. A taken-down owner player is omitted rather than reconstructed from nickname/phone. The by-team endpoint accepts optional JWT authentication: verified team owners/admins retain access to the management roster, including taken-down members and teams. Membership records are retained.
