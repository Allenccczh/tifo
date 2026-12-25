# Job module

Team recruitment posts (招聘职位). Public browse + team-owner management. Player
applications are handled by the sibling `application` module.

## Quick reference

- Main files: `job.controller.ts`, `job.service.ts`
- DTOs: `dto/job-filter.dto.ts`, `dto/create-job.dto.ts`, `dto/update-job.dto.ts`
- Prisma model: `Job`
- Base route: `/jobs` (under the global `api/v1` prefix)

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/jobs` | `@Public()` | Filtered list (`JobFilterDto`) for browse |
| GET | `/jobs/:id` | `@Public()` | Job detail |
| GET | `/jobs/mine/list` | auth | Team owner's jobs (optional `teamId`) |
| POST | `/jobs` | auth | Create a job |
| PUT | `/jobs/:id` | auth | Update a job |
| POST | `/jobs/:id/close` | auth | Close a job |
| DELETE | `/jobs/:id` | auth | Delete a job |

## Key concepts

- Browse/detail are anonymous-accessible; create/update/close/delete are scoped to
  the authenticated team owner (`CurrentUser`).
- Applications to a job flow through the `application` module, not here.
- Public team jobs require an approved team in lists, search and detail for all client versions. Management routes retain their own authorization.
- Public job lists/details select only team ID, owner ID and team names; internal profile moderation state and resubmission flags are not exposed through linked team objects.
