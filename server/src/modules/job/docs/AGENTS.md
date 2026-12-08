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
| GET | `/job-reminder` | auth | Current account's subscription status |
| POST | `/job-reminder/decision` | auth | Record WeChat's acceptance or refusal |
| PUT | `/job-reminder/filters` | auth | Replace the saved filter with the current selection |
| DELETE | `/job-reminder` | auth | Cancel the reminder |
| GET | `/job-reminder/jobs/:id` | auth | Open a job still accepting applications from a reminder |

## Key concepts

- Browse/detail are anonymous-accessible; create/update/close/delete are scoped to
  the authenticated team owner (`CurrentUser`).
- Applications to a job flow through the `application` module, not here.
- Public job lists/details select only team ID, owner ID and team names; internal profile moderation state and resubmission flags are not exposed through linked team objects.

## New job notifications

- Configure `JOB_REMINDER_TEMPLATE_ID` with template 26157 from the matching WeChat account. `JOB_REMINDER_MODE=trial` opens the experience mini program. `formal` opens the released mini program. Both modes allow eligible accounts with a bound WeChat identity to subscribe.
- A decision is idempotent per account, template and attempt. The worker uses one accepted subscription on a matching first publication. It checks whether the job is still public and accepting applications before claiming delivery.
- A team's owner and the account that published a job are excluded before delivery is claimed, including accounts with a player role. Their new-job subscription remains available for another team's job.
- The publisher and team owner can separately subscribe to the review of that specific pending job from the submission result or 我的职位. This uses the review-result template. Approval queues an authorized result in the same transaction as publication.
- Admin writes capture the matching fields at first publication in the same transaction. Both the original publication and the current job must match the saved filters. The migration records existing public jobs as processed. Edits and reapproval keep the original publication record.
- Compare `job_reminder_decision` and `job_reminder_delivery` when diagnosing a notification. An unconfirmed send requires a new subscription to avoid a duplicate notification.
