# Design: TiFo App — Taro Migration

**Feature**: taro-migration
**Version**: V1.0
**Status**: Implemented
**Last Updated**: 2026-03-14

---

## 1. Introduction / Overview

TiFo (踢否) is a football industry WeChat mini program. This migration builds the complete Taro 4 frontend for an already-finished NestJS backend. Starting from a bare Taro template (4 placeholder pages), we built out the full app: 18 pages, 9 shared components, and the complete infrastructure layer.

**Server** (`server/`): Already complete — NestJS 10, 8 API modules, Prisma + MySQL 8, JWT auth.
**App** (`app/src/`): Built from scratch on top of the Taro 4 + NutUI template.

---

## 2. Goals

1. Build infrastructure: Zustand auth store, HTTP request utility, 9 service files, shared types
2. Build all 18 pages matching `docs/engineering/architecture.md`
3. Build 9 shared components (display + form)
4. Integrate with all backend API modules
5. Use NutUI as the sole component/styling library (no custom CSS)
6. Maintain draft-save for multi-step forms

---

## 3. User Stories

- **Ball player**: Registers with WeChat, fills 5-step profile form (saved as draft), browses teams, generates status card, chats with teams.
- **Team**: Registers with WeChat, fills team form, browses players, chats with players.
- **Admin**: Reviews/approves/rejects player and team profiles with reason.
- **Guest**: Browses player and team lists without logging in.

---

## 4. Functional Requirements

### Infrastructure
- **FR-1**: Zustand `AuthState` (token, userId, userType, nickname, phone) persisted via `Taro.setStorageSync`
- **FR-2**: HTTP request utility wrapping `Taro.request`, auto-injects JWT, unwraps `{ code, message, data }`, redirects to launch on 401
- **FR-3**: 9 service files cover all server API modules (auth, player, team, match, dict, file, chat, admin, card)
- **FR-4**: TypeScript interfaces match all server DTOs and Prisma models

### Auth Flow
- **FR-5**: Launch page selects role (player/team/guest), stores `pendingUserType`
- **FR-6**: Login page uses WeChat `getPhoneNumber` API → JWT → store → route by `userType`
- **FR-7**: Dev mode quick-login button for simulator testing

### Browse
- **FR-8**: Home page: 球队/球员 tabs, SearchBar, FilterPanel, infinite scroll, pull-to-refresh
- **FR-9**: Match page: 全部/职业/业余/校园 tabs, status sub-filter, infinite scroll

### Profiles
- **FR-10**: Player form: 5-step with RegionPicker, MultiPicker (positions/roles from dict API), ImageUploader, CareerEditor; draft saved per step
- **FR-11**: Team form: single-page with logo upload, region picker, registration types, competitions multi-select, gallery
- **FR-12**: Detail pages show all profile fields; "发起私聊" button routes to chat room

### Status Card
- **FR-13**: Card templates loaded from API; Canvas 2D renders player data at 750×1200px
- **FR-14**: Save to album (permission check), share with deep link

### Chat
- **FR-15**: TIM SDK initialized with UserSig from backend; conversation list with unread badges
- **FR-16**: Chat room supports C2C text messaging, auto-scrolls to latest message

### Admin
- **FR-17**: Admin list: 球员/球队 tabs, audit status filter (待审核/已通过/已驳回)
- **FR-18**: Admin review: full profile display, approve button, reject with required reason

---

## 5. Non-Goals (V1.0)

- Custom CSS / design polish (deferred — use NutUI defaults only)
- Vitest unit tests (deferred)
- Group chat, voice/video
- Smart recommendation / matching
- Batch admin operations

---

## 6. Technical Decisions

| Decision | Choice | Reason |
|----------|--------|--------|
| UI library | NutUI React Taro | Cross-platform, Taro-native |
| State | Zustand + Taro.setStorageSync | Lightweight, no Context boilerplate |
| HTTP client | Custom `utils/request.ts` | Taro.request wrapper, not axios |
| Forms | React controlled + draft to storage | Survives app close |
| Path alias | `@/*` → `src/*` | Clean imports |
| TabBar | Custom NutUI Tabbar component | Avoids PNG icon requirement |
| IM SDK | Dynamic `import('@tencentcloud/chat')` | Lazy load to reduce bundle |
| JSON fields | `parseJsonArray()` helper | MySQL JSON fields returned as strings |
| File naming | `{name}.tsx` (e.g. `home.tsx`) | Consistent with existing template |

---

## 7. Architecture

```
app/src/
├── app.ts                   ← useLaunch: rehydrate auth store
├── app.config.ts            ← 18 page routes, no native tabBar
├── types/                   ← TypeScript interfaces (9 files)
├── stores/auth.ts           ← Zustand auth store
├── utils/
│   ├── request.ts           ← HTTP client
│   ├── helpers.ts           ← parseJsonArray, avatar utils
│   ├── validator.ts         ← form validation
│   └── canvas.ts            ← Canvas 2D card drawing
├── services/                ← 9 API service files
├── data/regions.ts          ← Static China region data
├── components/              ← 9 shared components (NutUI-based)
└── pages/                   ← 18 pages
    ├── launch/              ← Role selection
    ├── login/               ← WeChat phone login
    ├── home/                ← Browse players/teams
    ├── match/               ← Match list + detail
    ├── player/form|detail|result
    ├── team/form|detail|result
    ├── card/select|preview
    ├── chat/list|room
    ├── profile/
    └── admin/list|review
```

---

## 8. Success Metrics

- `pnpm run build:weapp` compiles without errors
- All 18 pages render in WeChat DevTools
- Auth flow: launch → login → form → home → detail → chat works end-to-end
- Draft survives app restart on player/team forms
- Admin can approve/reject with reason

---

## 9. Open Questions

1. **WeChat credentials**: Real `WECHAT_APPID`/`WECHAT_SECRET` needed for true e2e login test
2. **IM credentials**: `IM_SDK_APPID`/`IM_SDK_KEY` needed for chat module to function
3. **Production API URL**: `utils/request.ts` has `TODO: set production URL`
4. **NutUI icon names**: Some icons (Find, Calendar) may need verification against installed NutUI version
