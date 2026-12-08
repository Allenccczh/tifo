# PRD v3 Follow-ups — Phase Task Tracker

Plan: [2026-05-29-prd-v3-followups.md](./2026-05-29-prd-v3-followups.md)

Workflow per phase: own branch off fresh `main` → small commits → functional test (H5 in VS Code browser) → screenshot → `build:weapp` + unit tests → PR → subagent review → merge-commit → delete branch.

Legend: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Phase 1 — Team views received applications (球队查看投递)
Branch: `feat/team-view-applications`

- [x] server `job.service.listByTeam` returns `_count.applications` (+ spec updated)
- [x] app types: `Job._count`, `Application.player`
- [x] page `pages/profile/team/jobs/{jobs.tsx,config.ts,scss}` (my jobs list)
- [x] page `pages/profile/team/job-applicants/{...}` (applicants per job)
- [x] register both pages in `app.config.ts` team subpackage
- [x] add `my-jobs` item (IconBriefcase) to `TEAM_MAIN_GRID`
- [x] profile rename first 常用功能 → 球队管理 (commit on this branch)
- [x] `build:weapp` passes
- [x] unit tests: app vitest (117), server `pnpm test job` (19)
- [x] functional test in VS Code browser (login team user → 球队管理 → 我的职位 → job → applicants) + screenshot (.playwright/screenshots/phase1-team-jobs.png)
- [x] subagent review (Explore) — found + fixed authz: `listByJob` now allows team managers, not just owner
- [x] commit + PR + merge-commit + delete branch (PR #8, merged to main 7e6d762)

## Phase 2 — Admin application oversight
- [x] server `GET /admin/applications` (paginated list, includes player/team/job)
- [x] admin page `admin/src/pages/content/applications/`
- [x] route + menu entry
- [x] functional test + build + tests + PR #9 merged to main 7be33a9

## Phase 3 — Application UX polish
Branch: `feat/application-ux-polish`
- [x] 未读投递 badge (server `listByTeam` per-job `unreadCount` via groupBy; `viewedByTeam` column + migration; `listByJob` marks read; app `N 新` badge on 我的职位)
- [x] withdraw application (`DELETE /applications/:id` owner-only; app 撤回 action + confirm modal + error toast)
- [x] fix row-wrap bugs — verified already fixed in prior phases (job-card/job-detail/applications/invitations scss all have min-width:0 + ellipsis); no changes needed
- [x] functional test in VS Code browser (player withdraw persists after reload; team `1新` badge shows then clears after viewing applicants) + screenshot (.playwright/screenshots/phase3-unread-badge.png)
- [x] build:weapp passes; server `pnpm test -- application job` (36) + app vitest (117)
- [x] subagent review (Explore) — added try/catch error toast to withdraw handler
- [x] commit + PR #10 + merge-commit + delete branch (merged to main 3fa0ace)

## Phase 4 — Team membership follow-ups
Branch: `feat/team-membership-followups`
- [x] invite by phone/nickname/realName search (`GET /players/lookup`; invite page rewritten with search + select + role)
- [x] 申请制 (player requests to join — `POST /team-members/request` with `status='requested'`; 申请加入球队 button on team-detail; 入队申请 list + 通过/拒绝 on 球队身份)
- [x] notification badges (`GET /team-members/notifications/count`; profile grid red count badges — 球队邀请 for players, 球队身份 for teams). NOTE: true WeChat 订阅消息 push is OUT OF SCOPE (no push infra; untestable in H5) — delivered as in-app badges instead.
- [x] functional test in VS Code browser (team invite search/select; player request-join toast 已申请，等待球队确认; badge count 1; approve → player active member) + screenshot (.playwright/screenshots/phase4-join-request-approved.png)
- [x] build:weapp passes; server `pnpm test -- team-member player` (32) + app vitest (117)
- [x] subagent review (Explore) — restricted lookup to approved profiles, require approved profile to request-join; found+fixed runtime bug `handleApprove` undefined during functional test
- [x] commit + PR #11 + merge-commit + delete branch (merged to main 3db3b7a)

## Phase 5 — Profile-views follow-ups (DONE — PR #12, merge 11280a5)
- [x] anonymous viewing (incognito toggle: User.incognitoView, record() skips, Switch on 谁看过我)
- [x] clear history (DELETE /profile-views/mine + 清空 with confirm modal)
- [x] time buckets (今天/本周/本月/更早)
- [x] real-time push → delivered as in-app unread badge (GET /profile-views/unread-count + User.profileViewsSeenAt; real WeChat push OUT OF SCOPE like Phase 4)
- [x] functional test + build + tests + PR + review + merge

## Phase 6 — Match cleanup + ad analytics
- [x] remove orphaned `app/src/pages/match/`
- [x] match empty-state UI (team-match-status keeps its own empty handling; orphaned match page removed)
- [x] ad-banner click tracking
- [x] functional test + build + tests + PR + review + merge (PR #13)

## Phase 7 — Multi-role user architecture (LARGE, LAST)
Spec: docs/superpowers/specs/2026-04-19-multi-role-user-design.md
- [x] Prisma `UserRole` (user_role_v2) model + migration + backfill SQL
- [x] keep `user.userType` as "last active role" pointer
- [x] rewrite `GET /users/:id/roles`, JWT role set (+ `PUT /auth/active-role`)
- [x] role-switch-popup + auth store hold multiple roles (+ admin-landing page)
- [x] admin grant/revoke UI (user list role chips + detail 身份管理 card)
- [x] functional test + build + tests + PR + review + merge (PR #14)

> All phases 1–7 complete.

---

## Out of scope (explicitly NOT doing)
HMAC webhook signature verification; automatic rejection with reason; ad-banner A/B / drag-drop-crop / overlay; match detail page from status rows; admin teamId tagging for matches; fine-grained per-admin permissions.
