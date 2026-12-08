# P1 Job Posting — Implementation Decisions Log

> **Status:** Implemented & shipped. The 招聘 feature is live in `server/src/modules/job/` and the app job pages. Kept as a historical record.

Sibling to [2026-04-21-job-posting.md](2026-04-21-job-posting.md). Records non-trivial decisions made during execution, so the plan's intent and deviations stay traceable.

---

## 2026-04-22 · Task 1 · `rejectReason` column type

**Context:** Code-quality review flagged that `Job.rejectReason` used `@db.VarChar(500)` while `PlayerProfile.rejectReason` and `TeamProfile.rejectReason` use `@db.Text`. Admin reject flow is shared across entities.

**Decision:** Changed `Job.rejectReason` to `@db.Text` to match existing convention.

**Why:** Consistency with sibling models; admin UI and shared validators won't need Job-specific carve-outs; the PRD doesn't justify a shorter limit.

**Scope impact:** Plan's Task 1 code block had `VarChar(500)` — keep as-is in the plan doc (historical). Future plans should cite this decision when adding auditable entities.

---

## 2026-04-22 · Task 1 · `positions` JSON shape documentation

**Context:** Reviewer noted `positions Json // Position ID 数组` didn't specify element type.

**Decision:** Replaced the comment with `number[] — Position.id values; unbounded array per PRD §3.1`.

**Why:** DTOs in Task 2+ will be written against the shape. Explicit element type avoids guessing.

---

## 2026-04-22 · Task 1 · Consented to `prisma migrate reset` on local dev DB

**Context:** Fixing the `rejectReason` type required regenerating the migration SQL. Prisma's AI safety gate required user consent before `migrate reset --force`.

**Decision:** Granted consent. Local MySQL container `cuji-mysql` was reset; all 8 prior migrations replayed, new `add_job_model` migration regenerated with `TEXT` column.

**Why:** Local dev only; production (Tencent Lighthouse) untouched; seed data recoverable via `pnpm run db:seed`. Alternative (manual `DROP TABLE`) hit the same gate.

**Operational note:** After reset, re-seed via `pnpm run db:seed` when actual records are needed for testing.

---

## 2026-04-22 · Task 2 · Tighten `CreateJobDto` runtime validation

**Context:** Code-quality review flagged that the TS union `status?: 'draft' | 'published'` is erased at runtime, so `@IsString()` would accept any string. Also `salaryMin`/`salaryMax` had no lower bound and `positions` had no `@ArrayNotEmpty`.

**Decision:** Added `@IsIn(['draft', 'published'])` on `status`, `@Min(0)` on both salary fields, and `@ArrayNotEmpty()` on `positions`. Amended commit `70e8471` → `013578e`.

**Why:** The DTO is the validation boundary — enforce declaratively, don't trust downstream. Cheap hardening with near-zero code cost.

**Not fixed (deferred):**
- `JobFilterDto` missing `salaryMax` counterpart — will add when/if the list UI needs a salary upper-bound filter.
- `deadline: string` → `Date` conversion already handled in plan's Task 3 (`new Date(dto.deadline)` inside `JobService.create`); no DTO-level change needed.
- Cross-field `salaryMax >= salaryMin` check — defer to service layer if it turns out to be a real user-input pattern.

---

## 2026-04-22 · Task 3 · Extract ownership helper + expand tests

**Context:** Code-quality review on `JobService` flagged (a) duplicated find-then-verify-ownership logic in `update` and `close`, (b) `update` over-fetched the full team row when only `userId` was needed, (c) missing tests for `update` ownership path and `listByTeam` empty shape.

**Decision:** Extracted `private assertJobOwner(userId, id)` that loads with `team: { select: { userId: true } }`, throws `NotFoundException('Job not found')` or `ForbiddenException('Not authorized')`, returns job. `update` and `close` now call it. Added 5 new tests (update × 3, listByTeam × 2). Total now 13. Amended commit `52dace8` → `2689adb`.

**Why:** Ownership check is the highest-risk auth path; centralizing it avoids skew if policy changes (e.g., admin override). The `select: { userId: true }` tightens the query at the same time. Tests close the coverage gap the plan's original test list missed.

**Not fixed (deferred):** Error message phrasing (`"Team profile required"` vs `"Team profile not found"`) — acceptable as-is; matches plan language. `Prisma.JobWhereInput` typing across new modules — leave as `any` to stay consistent with existing `match.service.ts` convention.

---

## 2026-04-22 · Task 4 · Controller delegation test coverage

**Context:** Code-quality review flagged that `JobController.update` and `JobController.listMine` had no delegation tests. The plan's original test list covered only 4 of 6 endpoints.

**Decision:** Added 2 tests (update → service.update with all args; listMine → service.listByTeam with user.id). Total controller tests now 6. Amended commit `616265c` → `6cd21a0`.

**Why:** `update` is the most parameter-dense call (user/id/body — easy to wire in wrong order); `listMine` is the one non-obvious route in the controller. Cheap to cover.

**Not fixed (deferred):** (a) `mine/list` vs `mine` URL convention — plan already picked `mine/list`; string-literal routes beat parameter routes in Nest, so ParseIntPipe collision is NOT the underlying reason. Minor naming preference only. (b) Shared `AuthUser` type in `common/types/` to DRY `{ id: number }` across controllers — out of scope for P1; worth doing in a follow-up refactor.

---

## 2026-04-22 · Task 11 · Skip separate `/audit/jobs` page

**Context:** Plan Task 11 Step 3 said to extend the audit page with a Job tab. Inspection showed the audit area at `admin/src/pages/audit/` is split into `players/` and `teams/` subdirectories, not a tabbed structure. Tasks 9+10 already gave admins a functional `/content/jobs` list page (with `auditStatus` column) and edit page (with approve/reject buttons in `submitter.render` when `auditStatus === 0`).

**Decision:** Did NOT create a separate `/audit/jobs` page. The audit workflow is surfaced via `/content/jobs` — filter by `auditStatus=0`, click row to enter edit page, approve/reject buttons appear. Menu entry for "职位管理" lives under 内容管理 (not 审核管理).

**Why:** Plan said "minimum acceptable integration is: a route-level reachable Job audit view." That minimum is already met by `/content/jobs` without duplicating the list page at `/audit/jobs`. Adds zero admin UX complexity, zero maintenance surface.

**Not done (deferred):** If users find auditing jobs through `/content/jobs` awkward or they want pending-only filtering by default, add `admin/src/pages/audit/jobs/index.tsx` as a thin wrapper later.

---

## 2026-04-22 · Task 18 · Chat navigation param name correction

**Context:** Plan's Task 18 code block for the job-detail page used `peerId=${job.team?.userId}` when navigating to the chat room. Inspection of the actual chat room at `app/src/pages/chat/room/room.tsx` and sibling detail pages (`player-detail`, `team-detail`) showed the correct query-param name is `targetId`, not `peerId`.

**Decision:** Emit `targetId=${job.team?.userId}&jobId=${job.id}` from the 联系 button. `jobId` preserved per PRD V3 §3.4 for P2's Application jobId-passthrough.

**Why:** `peerId` would have silently broken the contact flow. Sibling pattern is canonical.

**Plan correction:** Plan doc's Task 18 code block is historical; use this decision as the authoritative spec for the `targetId` vs `peerId` naming.
