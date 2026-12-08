# PRD v3 Follow-ups — Completion Plan

**Date:** 2026-05-29
**Status:** Draft (ready to execute)
**Goal:** Close out every remaining PRD v3 item that was deferred during the P1–P6 builds. Core v3 flows (job posting, apply, first-reply gate, who-viewed-me, ad banners, match-status) already shipped; this plan finishes the Follow-up backlog.

**Source of truth:**
- PRD: [`docs/product/prd-v3.md`](../../product/prd-v3.md)
- Multi-role spec: [`docs/superpowers/specs/2026-04-19-multi-role-user-design.md`](../specs/2026-04-19-multi-role-user-design.md)
- Deferred lists in P2–P6 plans (this doc consolidates them).

---

## Execution rules

- Each phase below = **one branch + one PR** off the latest `main` (`git checkout main && git pull --ff-only` before branching). No stacking branches.
- Small commits, merge-commit into `main` (no squash), subagent review per PR.
- After each phase: `cd app; pnpm run build:weapp` must pass; run unit tests for touched packages.
- Order is by value + dependency. Phases 1–3 are independent and can ship in any order. Phase 7 (multi-role) is the big one and goes last.

---

## Phase 1 — Team views received applications (球队查看投递)

**Why:** Highest-value gap. Backend `GET /applications/by-job/:jobId` + `GET /jobs/mine/list` already exist; only mini-program UI is missing. Completes the recruiting loop (job → apply → team reviews).

**Approach:** 我的职位 list → tap a job → that job's applicants list → tap applicant → chat / profile.

Tasks:
- [ ] 1.1 New page `app/src/pages/profile/team/jobs/jobs.{tsx,config.ts,scss}` — lists `getMyJobs(activeTeamId)`; shows title, status, applicant count, published date. Register in `app.config.ts`.
- [ ] 1.2 New page `app/src/pages/profile/team/job-applicants/job-applicants.{tsx,config.ts,scss}` — reads `jobId` from route, calls `getApplicationsByJob(jobId)`; rows show player name/avatar, resume type (状态图/完整档案), submit date; tap → chat room (`conversationId`) or player detail. Register in `app.config.ts`.
- [ ] 1.3 Add `{ key: 'my-jobs', label: '我的职位', icon: IconWhistle, action: 'navigate', url: '/pages/profile/team/jobs/jobs' }` to `TEAM_MAIN_GRID` in `profile-grid-config.ts`.
- [ ] 1.4 Verify `getApplicationsByJob` response includes player summary (name/avatar). If not, extend server `application.service` `by-job` query to include player fields. Confirm app `Application` type covers it.
- [ ] 1.5 Empty states (`暂无职位` / `该职位还没有投递`) via existing `TifoEmpty`/`Empty`.
- [ ] 1.6 Unit tests for the two service calls already exist; add a render/logic spec if cheap. Build weapp.

---

## Phase 2 — Admin application oversight (管理后台查看投递)

**Why:** Admin can audit jobs but not applications. Operational transparency.

Tasks:
- [ ] 2.1 Server: add admin-scoped list endpoint (e.g. `GET /admin/applications` with filters job/team/player/date) in `server/src/modules/admin` reusing application service.
- [ ] 2.2 Admin: new page `admin/src/pages/content/applications/` ProTable (job, team, player, resume type, status, date) + detail drawer.
- [ ] 2.3 Wire route + menu entry under 内容管理. Build admin (`pnpm build`).

---

## Phase 3 — Application UX polish

**Why:** Small, user-facing improvements on the existing 投递 flow.

Tasks:
- [ ] 3.1 "未读投递" badge count on 我的 grid (team side: new applications since last view). Needs a lightweight `readAt`/count endpoint or client-side last-seen timestamp.
- [ ] 3.2 Bulk / single 撤回 (withdraw) for player's own applications in `applications.tsx` (server delete/withdraw endpoint).
- [ ] 3.3 Fix deferred UI bugs from `docs/bugs/2026-04-23-v3-smoke-bugs.md` if still open (title wrap on application/job rows).

---

## Phase 4 — Team membership Follow-ups (球员↔球队)

**Why:** Invite-based join works; PRD §2.2/§2.3 list the rest.

Tasks:
- [ ] 4.1 Search-by-phone/nickname in invite form (replace raw `playerId` input) — `app/src/pages/profile/team/invite/`. Needs a player lookup endpoint.
- [ ] 4.2 申请制: player requests to join a team (push). Server: pending request model/state reusing membership table; app: "申请加入" on team detail; team approves in 球队身份 member management.
- [ ] 4.3 Notification push when player receives invitation (and when request is approved/rejected).
- [ ] 4.4 (Optional) Admin CRUD for memberships.

---

## Phase 5 — Profile-views Follow-ups (谁看过我)

**Why:** PRD §3.5 deferred privacy/engagement extras.

Tasks:
- [ ] 5.1 Anonymous / hidden viewing toggle (viewer opts out of being recorded).
- [ ] 5.2 Clear personal view history (user-facing delete).
- [ ] 5.3 Group viewers by time bucket (今天/本周/本月) — UX polish.
- [ ] 5.4 (Defer-able) Real-time push when viewed.

---

## Phase 6 — Discovery / match cleanup + ad polish

**Why:** Consolidation and minor polish.

Tasks:
- [ ] 6.1 Remove orphaned `app/src/pages/match/` code/routes if unused (verify no references first).
- [ ] 6.2 Match-status empty-state UI ("暂无比赛" instead of hiding) — optional.
- [ ] 6.3 Ad-banner click tracking / analytics (server counter + admin display).

---

## Phase 7 — Multi-role user architecture (多角色) — LARGE, LAST

**Why:** Biggest architectural debt. Current model is single `userType`; spec wants `user_role_v2` so one phone = any subset of {player, team, admin}. Do this last; it touches DB, auth, JWT, and the role switcher.

Tasks (per multi-role spec §1–§N):
- [ ] 7.1 Prisma: add `user_role_v2` (`UserRole`) model + migration; keep `user.userType` as "last active role" pointer.
- [ ] 7.2 Backfill migration SQL (from userType + player_profile + team_profile).
- [ ] 7.3 Server: rewrite `GET /users/:id/roles` against `user_role_v2`; role-grant (admin-only for `admin`), self-service for player/team (audit-gated).
- [ ] 7.4 JWT: embed role set; accept stale tokens until refresh (per spec non-goals).
- [ ] 7.5 App: `role-switch-popup` + `auth` store to support holding multiple roles and switching `activeRole` without destroying the other profile/context.
- [ ] 7.6 Admin grant/revoke UI in web panel.
- [ ] 7.7 Migration safety: no re-onboarding, no lost profiles; e2e verify existing users.

---

## Suggested sequencing

1. **Phase 1** (team views applications) — start here, highest value, no schema change.
2. **Phase 2** (admin oversight) — independent.
3. **Phase 3** (application polish) — independent.
4. **Phase 4** (membership follow-ups).
5. **Phase 5** (profile-views follow-ups).
6. **Phase 6** (cleanup + ad analytics).
7. **Phase 7** (multi-role) — schedule as its own mini-project; depends on nothing but is the riskiest.

## Out of scope (explicitly not doing now)

- HMAC webhook signature verification (security hardening — track separately).
- Automatic rejection with reason (not in V3 MVP).
- Ad-banner A/B splitting, drag-drop/crop upload, server-rendered overlay text.
- Match detail page from status rows; admin teamId tagging for matches.
- Fine-grained per-admin permissions (AdminPermission table stays unwired).
