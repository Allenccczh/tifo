# Application module

Player applications to team recruitment `Job`s.

## Quick reference

- Main files: `application.controller.ts`, `application.service.ts`
- DTOs: `dto/create-application.dto.ts`
- Prisma model: `Application` (applicant `User` → `Job`)
- Base route: `/applications` (under the global `api/v1` prefix)

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/applications` | auth | Apply to a job (`CreateApplicationDto`) |
| GET | `/applications/mine` | auth | The current user's applications |
| GET | `/applications/by-job/:jobId` | auth | Applicants for a job (team owner view) |
| DELETE | `/applications/:id` | auth | Withdraw an application |

## Key concepts

- All endpoints require auth and resolve the actor via `CurrentUser`.
- V2 chat associations must match the current player and target team's user id and contain a sent resume/status message. Existing legacy links are preserved; new legacy associations are refused after cutover.
- `by-job/:jobId` is authorization-scoped to the owning team so only the job poster
  sees its applicants.
