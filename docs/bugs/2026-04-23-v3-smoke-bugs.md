# V3 Smoke Test Bugs — 2026-04-23

Manual H5 walkthrough of P1–P6 features as logged-in player `13900000001` (userId 39, playerProfile 21) against the local dev stack (`localhost:3000` + `localhost:10086`). Data mocked via `scripts/mock-v3-data.js` + direct SQL.

**Verdict**: All six phases work end-to-end. 9 UI/UX bugs and 1 data-model gap found; none blocks shipping, several are tight-coupling between CSS and long Chinese labels.

---

## Bug Index

| # | Severity | Area | Summary |
|---|---|---|---|
| 1 | infra | tooling | curl on Windows Git Bash corrupts Chinese bytes (server / browser unaffected) |
| 2 | P2 UI | JobCard | Long Chinese title wraps mid-word: "锋线球员 友谊" → "赛" on new line |
| 3 | P2 UI | JobCard | Salary label `800/场` splits across 2 lines |
| 4 | P1 UI | Job detail | Description text overflows right container edge (missing `word-break`) |
| 5 | P2 backend | `/players/me` | Returns 404 if user has no `PlayerProfile` row — chat swallows gracefully, but profile page could guide to create one |
| 6 | P2 UI | Applications row | Job title wraps awkwardly for long Chinese titles (same pattern as #2) |
| 7 | P3 UI | Invitation card | Team name shrinks to narrow column; does not truncate with ellipsis |
| 8 | P3 UX | Player detail | `residenceLocation` not rendered on public view — PRD V3 §4.3 says it should replace 所属球队 as the prominent identity field |
| 9 | P6 data | TeamMatchStatus | Component queries `by-team-name` with full team name (`上海海港足球俱乐部`) but Match rows store short names (`上海海港`). Zero matches for most seeded foreign-team rows. |
| 10 | P2 UX | Profile header | Residual `赛事报名` entry in `profile-header.tsx` icon row — PRD §4.2 said to remove |

---

## Bug 1 — curl + Windows encoding (tooling, resolved)

**Symptom**: `curl -d '{"title":"中场"}'` sends Chinese bytes mis-encoded; jobs arrive as `????`.
**Root cause**: Git Bash on Windows routes shell strings through legacy code page before sending. The NestJS server, Node/fetch, and browser clients all send UTF-8 correctly.
**Fix applied**:
- `server/docker-compose.yml` — `command: [--character-set-server=utf8mb4, --collation-server=utf8mb4_unicode_ci, --init-connect=SET NAMES utf8mb4]`
- `server/src/prisma/prisma.service.ts` — `SET NAMES utf8mb4` on connect (defense in depth)
- `server/.env` — switched Prisma user from root to `cuji_app` so `init-connect` applies (root is exempt)
- `scripts/mock-v3-data.js` — Node native `http` requests so curl is not on the path

**Status**: tooling workaround only. Server code is correct.

---

## Bug 2 — JobCard title wrap

**Where**: [app/src/components/job-card/job-card.scss](../../app/src/components/job-card/job-card.scss)
**Evidence**: `.playwright/screenshots/home-with-jobs-banner.png`. Title "锋线球员 友谊赛" wraps with "赛" orphaned on a new line.
**Fix candidate**:
```scss
&__title {
  min-width: 0;        // allow flex child to shrink below content
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap; // or word-break: keep-all for Chinese
}
&__header { min-width: 0; }
```

---

## Bug 3 — JobCard salary wrap

**Where**: same SCSS as #2. Salary `.job-card__salary` gets squeezed when title takes priority.
**Fix candidate**: `flex-shrink: 0` on `.job-card__salary`, `min-width: 0` on `.job-card__title`.

---

## Bug 4 — Job detail description overflow

**Where**: [app/src/pages/home/job-detail/detail.scss](../../app/src/pages/home/job-detail/detail.scss)
**Evidence**: `.playwright/screenshots/job-detail.png`. Last character of "巴黎圣日耳曼深圳分部季后赛招募门将。" is clipped by container padding.
**Fix candidate**: add `word-break: break-all; overflow-wrap: anywhere;` on `.job-detail__paragraph`.

---

## Bug 5 — `/players/me` 404 for newly registered users

**Where**: chat room + profile flow.
**Behavior**: A user who signed up but hasn't built their `PlayerProfile` yet sees a 404 in the console when chat room loads. Chat swallows gracefully (catches, sets `myPlayerId = null`, then the "+" resume button produces a `无法发送简历` toast). User experience is acceptable but noisy.
**Suggested fix**: in `app/src/services/player.service.ts`, treat 404 as "no profile yet" and return `null` without logging an error. Or surface a prompt in chat to complete profile first.

---

## Bug 6 — Applications row title wrap

**Where**: [app/src/pages/profile/applications/applications.scss](../../app/src/pages/profile/applications/applications.scss)
**Evidence**: `.playwright/screenshots/applications-populated.png`. "门将 季后赛" wraps as "门将 季后/赛".
**Fix**: same flex `min-width: 0` + ellipsis pattern as #2/#3.

---

## Bug 7 — Invitation card layout

**Where**: [app/src/pages/profile/invitations/invitations.scss](../../app/src/pages/profile/invitations/invitations.scss)
**Evidence**: `.playwright/screenshots/invitations-populated.png`. The team name `上海海港足球俱乐部` wraps mid-word because the action buttons take over the row without an explicit min-width on `.invitations__main`.
**Fix**: `flex: 1 1 0; min-width: 0` on `.invitations__main`, `flex-shrink: 0` on `.invitations__actions`.

---

## Bug 8 — `residenceLocation` missing on player detail

**Where**: [app/src/pages/home/player-detail/detail.tsx](../../app/src/pages/home/player-detail/detail.tsx)
**PRD**: V3 §4.3 — "常驻地: 新增必填字段,替代原「所属球队」的强制显示位置".
**Current**: 基本信息 shows only 国籍/性别/出生日期/身高/体重/惯用脚. No residence field. Team-detail members list DOES show residence (implemented in P3 Task 9) — asymmetric.
**Fix**: add a `<Cell title='常驻地' extra={player.residenceLocation ?? '-'} />` in the 基本信息 cell group, ideally at the top.

---

## Bug 9 — TeamMatchStatus name mismatch (data model gap)

**Where**: [app/src/components/team-match-status/team-match-status.tsx](../../app/src/components/team-match-status/team-match-status.tsx) passes `teamName` (e.g. `上海海港足球俱乐部`) to `GET /matches/by-team-name`, which does `homeTeam LIKE '%上海海港足球俱乐部%'`. Seeded matches store `homeTeam='上海海港'` — never matches.
**Evidence**: team-detail page for 上海海港 has match id=2 in seed but TeamMatchStatus does not render a 参赛信息 section.
**Root cause**: the data model never established a canonical tie between `TeamProfile` and `Match`. The PRD §5 plan assumed `Match.teamId` would be wired up later.
**Fix options** (best to worst):
1. Add `homeTeamId` / `awayTeamId` columns on Match, backfill via name matching, switch the endpoint to `matches/by-team/:id`.
2. Try both `teamName` and `teamShortName` server-side (union OR).
3. Ship "nothing to show" gracefully (current behavior) and add structured linkage in a follow-up.

---

## Bug 10 — Residual `赛事报名` entry in profile header

**Where**: [app/src/pages/profile/profile-header.tsx](../../app/src/pages/profile/profile-header.tsx)
**PRD**: V3 §4.2 — "我的 — 赛事报名 … V3: 取消".
**Current**: 消息 / 赛事报名 / 收藏 still rendered as icon tiles in the header above the grids. P1 Task 20 removed the grid entry but did not touch this header row.
**Fix**: remove the 赛事报名 tile or replace with a different entry (e.g. 我的投递 shortcut).

---

## Environment details

- Branch: `main` at `d8212b3` (V3 complete tag)
- Browser: Chromium via Playwright MCP
- Viewport: iPhone 11 Pro Max (414×896, DPR 3)
- Test user: phone `13900000001`, password `test123456`, userId 39, playerProfile 21
- Admin user: phone `13800000000`, password `admin123456`, userType 9
- Mock data:
  - 3 published+approved jobs (8/9/10) on teams 14–16
  - 2 AdBanners (team→16, job→7)
  - 2 TeamMembers on player 21 (team 15 active, team 16 accepted)
  - 2 `ProfileView` rows into player 21 from team-role viewers 37/38
  - 1 Application (job 10, profile_link)

---

## Recommendation

Batch the CSS fixes (#2/#3/#4/#6/#7) into one commit — single scope, no logic changes, low risk. #8 needs a product decision (what order to show residence), #9 needs schema work, #5 and #10 are minor polish.

None of the bugs block the V3 flows from working end-to-end. All features are navigable and produce correct server state.
