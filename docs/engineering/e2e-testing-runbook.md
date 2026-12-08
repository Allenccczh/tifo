# E2E Testing Runbook — MCP Playwright

This runbook documents how to run AI-driven end-to-end tests against the TiFo H5 build using the Playwright browser tools available to GitHub Copilot. No project-level installation is required — the tools are provided by the agent's browser tooling.

## Prerequisites

Start three things before running any scenario:

```bash
# Terminal 1 — seed the database (first time or after schema changes)
cd server && pnpm run db:setup

# Terminal 2 — start the NestJS backend (port 3000)
cd server && pnpm run start:dev

# Terminal 3 — start the Taro H5 dev server (port 10086)
cd app && pnpm run dev:h5
```

Verify readiness:

- `http://localhost:3000/api/v1/dict/positions` returns JSON with `{ code: 0, data: [...] }`
- `http://localhost:10086/pages/home/home` loads without errors

### Seed data reference

The database seed creates the following test accounts:

| Phone | Role | userType | Notes |
|-------|------|----------|-------|
| `13800000000` (or `ADMIN_PHONE` env var) | Admin | 9 | Seeded admin user |
| (none — created on first dev login) | New user | 0 (unselected) | Any other phone number creates a fresh user |

Mock players (10) and teams (5) are also seeded, with approved profiles visible on the home page.

---

## MCP Playwright configuration

The Playwright browser tools are provided by the agent's MCP configuration. Changes require reloading the agent/editor.

Current config:

```json
{
  "playwright": {
    "command": "npx",
    "args": ["@playwright/mcp@latest", "--browser", "msedge", "--device", "iPhone 14"]
  }
}
```

### Useful CLI flags

| Flag | Description | Example |
|------|-------------|---------|
| `--browser` | Browser engine | `chrome`, `firefox`, `webkit`, `msedge` |
| `--device` | Device emulation (viewport + UA) | `"iPhone 14"`, `"Pixel 7"`, `"Galaxy S9+"` |
| `--headless` | Run without visible browser window | (no value needed) |
| `--viewport-size` | Custom viewport (no device) | `"375x812"` |
| `--ignore-https-errors` | Skip SSL certificate checks | (no value needed) |
| `--storage-state` | Load cookies/localStorage from file | `"path/to/state.json"` |
| `--isolated` | Temp profile, no data persists | (no value needed) |
| `--user-data-dir` | Persistent browser profile path | `"path/to/profile"` |
| `--timeout-navigation` | Navigation timeout in ms | `60000` (default) |
| `--timeout-action` | Click/fill timeout in ms | `5000` (default) |

### Device emulation

Our design width is 375px. Common device choices:

- `"iPhone 14"` — 390x844 (current setting, closest to 375px design)
- `"iPhone 12"` — 390x844
- `"iPhone SE"` — 375x667 (exact 375px match)
- `"Pixel 7"` — 412x915

### Persistent vs isolated profiles

By default, MCP Playwright persists browser state (cookies, localStorage) in a platform-specific cache directory. This means a dev login session survives across agent restarts.

- **Persistent** (default): Login state carries over. Good for iterative testing.
- **Isolated** (`--isolated`): Fresh session every time. Good for testing login flows from scratch.

### Source reference

Full docs: https://github.com/microsoft/playwright-mcp

---

## How MCP Playwright works

GitHub Copilot has access to these MCP Playwright tools. They control a real browser — no test framework setup needed.

| Tool | Purpose |
|------|---------|
| `browser_navigate` | Open a URL in the browser |
| `browser_snapshot` | Get the page accessibility tree (text content, roles, element refs) |
| `browser_take_screenshot` | Capture a visual screenshot for human review |
| `browser_click` | Click an element (by ref from snapshot or text) |
| `browser_fill_form` | Fill an input field with a value |
| `browser_wait_for` | Wait for an element or condition |
| `browser_console_messages` | Retrieve JavaScript console output (errors, warnings) |
| `browser_network_requests` | Inspect HTTP requests and their status codes |
| `browser_close` | Close the browser |

### Key principles

- Always call `browser_snapshot` before `browser_click` to discover element references.
- After any navigation, check `browser_console_messages` for JavaScript errors.
- After API-dependent actions, check `browser_network_requests` to verify status codes.
- Use `browser_take_screenshot` when visual verification is needed (layout, styling, empty states).

---

## Test Scenarios

### Scenario 1: 首页浏览（无需登录）

**Goal:** Verify the public home page loads, tabs work, and API calls succeed.

```
1. browser_navigate → http://localhost:10086/pages/home/home
2. browser_snapshot
   ✓ Verify three tab labels are present: 赛事, 球队, 球员
   ✓ Verify the default active tab is 赛事
   ✓ Verify the search bar is visible
3. browser_network_requests
   ✓ GET /api/v1/matches → 200
   ✓ GET /api/v1/dict/positions → 200
   ✓ GET /api/v1/dict/competitions → 200
4. browser_click → "球队" tab
5. browser_snapshot
   ✓ Verify team cards render (look for team names from seed data)
6. browser_network_requests
   ✓ GET /api/v1/teams → 200
7. browser_click → "球员" tab
8. browser_snapshot
   ✓ Verify player cards render (look for player names like 陈伟明, 王磊)
9. browser_network_requests
   ✓ GET /api/v1/players → 200
10. browser_console_messages
    ✓ No JavaScript errors
```

### Scenario 2: H5 开发登录流程

**Goal:** Verify the dev-mode phone login works end-to-end in the H5 build.

```
1. browser_navigate → http://localhost:10086/pages/profile/profile
2. browser_snapshot
   ✓ Verify the phone input field is present (placeholder: 请输入手机号)
   ✓ Verify the login button text is "手机号登录（开发模式）"
   ✓ Verify NO WeChat button is shown (H5 mode uses phone login)
3. browser_fill_form → enter "13800000000" in the phone input
4. browser_click → click "手机号登录（开发模式）" button
5. browser_wait_for → wait for the page to update (profile header or grid section)
6. browser_snapshot
   ✓ Verify logged-in state: profile header visible, grid sections visible
   ✓ Admin user (13800000000) should see "常用功能" grid with 管理后台
7. browser_network_requests
   ✓ POST /api/v1/auth/login/dev → 200 (or 201)
   ✓ Response contains token and userId
8. browser_console_messages
   ✓ No JavaScript errors
```

**Variation — new user login (triggers role selection):**

```
1. browser_navigate → http://localhost:10086/pages/profile/profile
2. browser_fill_form → enter "13900000001" (new phone number)
3. browser_click → login button
4. browser_wait_for → wait for role selection popup
5. browser_snapshot
   ✓ Verify role selection popup appears (userType === 0 triggers it)
```

### Scenario 3: 登录后页面导航

**Goal:** Verify authenticated navigation across main pages works correctly.

**Prerequisite:** Complete Scenario 2 login first.

```
1. browser_navigate → http://localhost:10086/pages/home/home
2. browser_snapshot
   ✓ Verify home page loads with tabs and content
3. browser_click → click on a player card (any player name)
4. browser_snapshot
   ✓ Verify player detail page loads
   ✓ Page should show player info (name, position, stats)
5. browser_network_requests
   ✓ GET /api/v1/players/:id → 200
6. browser_navigate → http://localhost:10086/pages/home/home
7. browser_click → "赛事" tab (if not already active)
8. browser_click → click on a match card
9. browser_snapshot
   ✓ Verify match detail page loads
10. browser_network_requests
    ✓ GET /api/v1/matches/:id → 200
11. browser_console_messages
    ✓ No JavaScript errors across all navigations
```

### Scenario 4: 个人中心功能入口

**Goal:** Verify profile grid items navigate to the correct edit pages.

**Prerequisite:** Log in as a player user (not the admin).

```
1. Login setup — create a player user:
   a. browser_navigate → http://localhost:10086/pages/profile/profile
   b. browser_fill_form → enter "13900000002" (new user)
   c. browser_click → login button
   d. browser_wait_for → role selection popup
   e. browser_snapshot → verify popup visible
   (Note: selecting a role requires clicking the 球员 option in the popup)
   f. browser_click → select 球员 role
   g. browser_wait_for → profile page updates
   h. browser_snapshot
      ✓ Verify "球员功能" grid section is visible

2. browser_click → click "比赛与位置" grid item
3. browser_snapshot
   ✓ Verify position/match edit page loads
4. browser_network_requests
   ✓ No 401 errors (auth token sent correctly)

5. browser_navigate → http://localhost:10086/pages/profile/profile
6. browser_click → click "职业经历" grid item
7. browser_snapshot
   ✓ Verify career edit page loads

8. browser_console_messages
   ✓ No JavaScript errors
```

**Admin user variation:**

```
1. Login as admin (13800000000)
2. browser_snapshot → verify "常用功能" grid section
3. browser_click → click "管理后台"
4. browser_snapshot → verify admin list page loads
```

### Scenario 5: 游客模式拦截

**Goal:** Verify that unauthenticated users are blocked from protected features.

```
1. browser_navigate → http://localhost:10086/pages/chat/list/list
2. browser_snapshot
   ✓ Verify the chat list page behavior for unauthenticated users
   ✓ If guest guard is active, a modal should appear with text:
     "需要登录才能使用该功能，是否前往登录？"
   ✓ Modal should have buttons: 前往登录, 取消
3. browser_take_screenshot → capture visual state for review
4. browser_click → click "前往登录"
5. browser_wait_for → page redirect
6. browser_snapshot
   ✓ Verify redirect to profile page (login form)
7. browser_console_messages
   ✓ No unexpected JavaScript errors
```

### Scenario 6: 搜索与筛选功能

**Goal:** Verify search and filter functionality on the home page.

```
1. browser_navigate → http://localhost:10086/pages/home/home
2. browser_click → "球员" tab
3. browser_wait_for → player list loads
4. browser_fill_form → type "深圳" in the search bar
5. browser_click → trigger search (press enter or click search icon)
6. browser_wait_for → list refreshes
7. browser_snapshot
   ✓ Verify filtered results (players from 深圳 should appear)
8. browser_network_requests
   ✓ GET /api/v1/players?keyword=深圳 → 200
9. browser_console_messages
   ✓ No JavaScript errors
```

### Scenario 7: API 错误处理

**Goal:** Verify the app handles API failures gracefully.

```
1. browser_navigate → http://localhost:10086/pages/home/player-detail/detail?id=99999
2. browser_snapshot
   ✓ Verify the page handles a non-existent player gracefully
   ✓ Should show an error state or empty state (not a blank/crashed page)
3. browser_network_requests
   ✓ GET /api/v1/players/99999 → 404
4. browser_console_messages
   ✓ No uncaught exceptions (handled errors are OK)
```

### Scenario 8: 反馈驱动的 P0 修复验证流程

**Goal:** After fixing a batch of P0 bugs from a feedback document, walk through each affected entry point to confirm the change reaches the UI. Use this template for any future PRD/feedback round.

**Pre-flight checklist:**

```
1. All unit tests green: `pnpm test` in app/, server/, admin/
2. Mini program build OK:  cd app  && pnpm run build:weapp
3. Server type-check OK:   cd server && pnpm run build
4. Playwright H5 smoke OK: cd app  && pnpm exec playwright test
```

**Local environment (see Prerequisites at top):**

```
- MySQL up (docker compose up -d mysql)
- Server on :3000 (pnpm run start:dev)
- App H5 on :10086 (pnpm run dev:h5)
- Admin on :5173 (pnpm dev, optional)
- DB seeded (pnpm run db:seed) — confirms test accounts exist
```

**Per-fix verification pattern:**

```
For each fixed task:
  1. browser_navigate → entry point page
  2. (login if needed) browser_fill_form phone + password → click 登录
  3. Reach the changed UI via navigation clicks
  4. browser_snapshot to confirm new structure
  5. browser_take_screenshot to capture visual evidence
  6. browser_console_messages — flag any uncaught error from the change
  7. Record result (✅ / ⚠️ + fix needed) in the task summary
```

**Bug-during-test policy:** if the manual run uncovers a runtime error in the fix itself (e.g. wrong API on a store), patch it in the same session, re-verify, and commit separately under the same task scope.

**Result table format** — record one row per task in the PR / commit body:

```
| Task | Path | Verification | Result |
|---|---|---|---|
| T1 | 我的(球队) → 编辑球队 | "保存" sticky at bottom | ✅ |
| ...  |
```

Reference example: commits `343519f` (T5 fix found during manual test) and the test process recorded in the 2026-05-25 zhaoti feedback batch.

---

## Error Checking Patterns

Run these checks after each major interaction:

### Console errors

```
browser_console_messages
✓ Filter for "error" level messages
✓ Ignore known noise: CSS order warnings, Taro framework info logs
✓ Flag: uncaught exceptions, React rendering errors, network failures
```

### Network health

```
browser_network_requests
✓ All /api/v1/* calls should return 200 (or 201 for POST create)
✓ No 401 responses after successful login (auth token propagation)
✓ No 500 responses (server errors)
✓ Check that Authorization header is present on authenticated requests
```

### Visual verification

```
browser_take_screenshot
✓ Use when verifying layout (card grids, form layouts, modal overlays)
✓ Use when a snapshot's accessibility tree is ambiguous
✓ Use to capture evidence of bugs for human review
```

---

## Tips for AI Testing

### Getting started

1. Always begin with `browser_navigate` to establish a page context.
2. Call `browser_snapshot` immediately after navigation — this gives you element references for subsequent clicks.
3. Element references from `browser_snapshot` are the most reliable way to target clicks. Prefer them over text matching.

### Login state management

- The H5 build stores auth tokens in memory (Zustand store). Tokens persist within a browser session.
- After calling `browser_close`, all auth state is lost — you must log in again.
- To test both guest and authenticated flows in one session, test guest flows first, then log in.

### Form interaction

1. `browser_snapshot` to find the input element reference.
2. `browser_fill_form` to enter text.
3. `browser_snapshot` again to verify the value was entered.
4. `browser_click` on the submit button.

### Handling Taro routing

- Taro H5 uses hash-based routing. Page URLs follow the pattern: `http://localhost:10086/pages/<path>`.
- After `browser_click` on navigation elements (cards, grid items), the URL changes. Use `browser_snapshot` to confirm the new page loaded.
- Some navigations use `Taro.navigateTo` (pushes onto stack) while others use `Taro.redirectTo` (replaces current). Both work normally in H5 mode.

### Dealing with async data

- Lists load asynchronously. After navigating to a page, use `browser_wait_for` or add a short delay before `browser_snapshot` if the snapshot shows a loading state.
- Pull-to-refresh and infinite scroll behaviors may not work identically in H5 vs. WeChat Mini Program. Focus on verifying initial data load.

### Common pitfalls

| Issue | Cause | Solution |
|-------|-------|----------|
| Snapshot shows no list items | Data still loading | `browser_wait_for` a known element, then re-snapshot |
| Click does nothing | Wrong element reference | Re-run `browser_snapshot` to get fresh refs |
| 401 after login | Token not persisted | Verify `browser_network_requests` shows the login succeeded |
| Page is blank | Route not found or JS error | Check `browser_console_messages` for errors |
| Guest guard modal not appearing | Already logged in from previous test | `browser_close` and reopen, or clear auth state first |

---

## Related docs

- [testing.md](testing.md) — Unit test commands and patterns
- [../runbook.md](../runbook.md) — Operational runbook (server setup, DB, secrets)
- [../api.md](../api.md) — API endpoint reference
- [../features/testing-workflow/design.md](../features/testing-workflow/design.md) — Feature design for this testing workflow
