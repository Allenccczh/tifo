# Tasks: TiFo App — Taro Migration

**Design doc**: `docs/features/taro-migration/design.md`
**Branch**: `dev/0314/migrate`
**Status**: In Progress

---

## Phase 0: Foundation / 基础设施

**Status**: ✅ Complete

**Parallel Group A** (no dependencies):
- [x] 0A-1 Create `src/types/` — 9 TypeScript interface files matching server DTOs
- [x] 0A-2 Add `@/*` path alias to `tsconfig.json`

**Sequential** (depends on 0A):
- [x] 0B-1 `pnpm add zustand` — install state management
- [x] 0B-2 Create `src/stores/auth.ts` — Zustand store, Taro.setStorageSync persist
- [x] 0B-3 Create `src/utils/request.ts` — HTTP client, JWT injection, 401 redirect
- [x] 0B-4 Create `src/utils/helpers.ts` + `validator.ts`

**Parallel Group C** (depends on 0B):
- [x] 0C-1 `src/services/auth.service.ts`
- [x] 0C-2 `src/services/dict.service.ts` (with in-memory cache)
- [x] 0C-3 `src/services/player.service.ts`
- [x] 0C-4 `src/services/team.service.ts`
- [x] 0C-5 `src/services/match.service.ts`
- [x] 0C-6 `src/services/file.service.ts`
- [x] 0C-7 `src/services/chat.service.ts`
- [x] 0C-8 `src/services/admin.service.ts`
- [x] 0C-9 `src/services/card.service.ts`

**Sequential** (depends on 0A + 0B):
- [x] 0D-1 Rewrite `src/app.config.ts` — all 18 routes, no native tabBar
- [x] 0D-2 Update `src/app.ts` — call `rehydrate()` on launch
- [x] 0D-3 Update `src/components/app-tabbar/` — 4 tabs with NutUI icons
- [x] 0D-4 Delete `pages/news/`, `pages/discover/` placeholder pages

---

## Phase 1: Entry Flow / 登录流程

**Status**: ✅ Complete

**Parallel Group**:
- [x] 1-1 Create `pages/launch/launch.tsx` — role selection (球员/球队/游客)
- [x] 1-2 Create `pages/login/login.tsx` — WeChat getPhoneNumber login + dev mode button

---

## Phase 2: Shared Components / 公共组件

**Status**: ✅ Complete

**Parallel Group A** (display):
- [x] 2A-1 `components/player-card/` — NutUI Cell + Avatar + Tag
- [x] 2A-2 `components/team-card/` — NutUI Cell + Avatar + Tag
- [x] 2A-3 `components/empty-state/` — NutUI Empty
- [x] 2A-4 `components/chat-bubble/` — left/right bubbles with timestamp

**Parallel Group B** (form):
- [x] 2B-1 `components/multi-picker/` — NutUI Popup + Checkbox + Button
- [x] 2B-2 `components/region-picker/` — NutUI Picker cascading columns
  - [x] `src/data/regions.ts` — static China province/city data
- [x] 2B-3 `components/image-uploader/` — Taro.chooseImage → upload → Cell preview
- [x] 2B-4 `components/career-editor/` — grouped entries, inline edit, NutUI Input
- [x] 2B-5 `components/filter-panel/` — collapsible, player/team modes, NutUI Input + Radio

---

## Phase 3: Core Browse Pages / 浏览页面

**Status**: ✅ Complete

**Parallel Group**:
- [x] 3-1 Rewrite `pages/home/home.tsx` — Tabs, SearchBar, FilterPanel, infinite scroll
- [x] 3-2 Create `pages/match/match.tsx` — competitionType Tabs, status filter, Cell list

---

## Phase 4: Detail + Form Pages / 详情与表单

**Status**: ✅ Complete

**Parallel Group A** (detail):
- [x] 4A-1 `pages/player/detail/detail.tsx` — all fields + "发起私聊"
- [x] 4A-2 `pages/team/detail/detail.tsx` — all fields + gallery + "发起私聊"
- [x] 4A-3 `pages/match/detail/detail.tsx` — match info display

**Parallel Group B** (forms):
- [x] 4B-1 `pages/player/form/form.tsx` — 5-step, draft to storage, all components integrated
- [x] 4B-2 `pages/team/form/form.tsx` — single-page, draft to storage
- [x] 4B-3 `pages/player/result/result.tsx` — clears draft, returns home
- [x] 4B-4 `pages/team/result/result.tsx` — clears draft, returns home

---

## Phase 5: Profile + Card

**Status**: ✅ Complete

**Parallel Group**:
- [x] 5-1 Rewrite `pages/profile/profile.tsx` — menu, logout, admin entry
- [x] 5-2 `pages/card/select/select.tsx` — template grid from API
- [x] 5-3 `pages/card/preview/preview.tsx` — Canvas 2D render, save to album
  - [x] `src/utils/canvas.ts` — `drawPlayerCard()` helper

---

## Phase 6: Chat

**Status**: ✅ Complete

- [x] 6-0 `pnpm add @tencentcloud/chat`
- [x] 6-1 `pages/chat/list/list.tsx` — TIM init, conversation list
- [x] 6-2 `pages/chat/room/room.tsx` — message list, send text, auto-scroll

---

## Phase 7: Admin

**Status**: ✅ Complete

**Parallel Group**:
- [x] 7-1 `pages/admin/list/list.tsx` — 球员/球队 tabs, audit filter
- [x] 7-2 `pages/admin/review/review.tsx` — full profile, approve/reject

---

## Deferred / 待做

- [ ] UI polish — apply `docs/engineering/design-system.md` (black/white theme, CSS variables)
- [ ] Vitest setup — unit tests for auth store, request util, helpers, validator
- [ ] NutUI icon audit — verify `Find`, `Calendar`, `Comment` icons exist in installed version
- [ ] Production API URL — update `src/utils/request.ts` BASE_URL
- [ ] WeChat credentials — configure `.env` for real login flow testing
- [ ] IM credentials — configure `IM_SDK_APPID` / `IM_SDK_KEY` for chat testing
- [ ] `@/` alias in webpack — verify `config/index.ts` resolves path alias at build time
- [ ] Gallery upload on team form — multiple ImageUploader instances (up to 9)

---

## File Tree (Created/Modified)

```
app/src/
├── app.config.ts          ✏️  modified
├── app.ts                 ✏️  modified
├── types/                 🆕  9 files
├── stores/auth.ts         🆕
├── utils/
│   ├── request.ts         🆕
│   ├── helpers.ts         🆕
│   ├── validator.ts       🆕
│   └── canvas.ts          🆕
├── services/              🆕  9 files
├── data/regions.ts        🆕
├── components/
│   ├── app-tabbar/        ✏️  modified (4 tabs)
│   ├── player-card/       🆕
│   ├── team-card/         🆕
│   ├── empty-state/       🆕
│   ├── chat-bubble/       🆕
│   ├── multi-picker/      🆕
│   ├── region-picker/     🆕
│   ├── image-uploader/    🆕
│   ├── career-editor/     🆕
│   └── filter-panel/      🆕
└── pages/
    ├── launch/            🆕
    ├── login/             🆕
    ├── home/              ✏️  rewritten
    ├── match/match + detail  🆕
    ├── player/form|detail|result  🆕
    ├── team/form|detail|result    🆕
    ├── card/select|preview        🆕
    ├── chat/list|room             🆕
    ├── profile/           ✏️  rewritten
    └── admin/list|review  🆕
```
