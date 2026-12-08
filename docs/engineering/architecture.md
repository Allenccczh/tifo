# TiFo System Architecture (Taro Version)

## Overview

TiFo (踢否) is a football industry information platform built as a WeChat Mini Program with a NestJS backend.

```
┌─────────────────────────┐     ┌──────────────────────┐
│  Taro 4 + React + TS    │────▶│   NestJS Backend     │
│  (app/src/)             │     │   (cuji_claw/server/) │
│  - 30+ pages            │     │   - 15 API modules   │
│  - NutUI components     │     │   - Prisma + MySQL   │
│  - Zustand state        │     │   - JWT auth         │
└─────────────────────────┘     └──────────┬───────────┘
                                           │
                                ┌──────────▼───────────┐
                                │   MySQL 8             │
                                │   27 tables           │
                                └──────────────────────┘

┌─────────────────────────┐
│  Self-hosted IM         │  ◀── 1-on-1 chat (text + resume/status)
│  ws gateway + Message   │      REST store + /ws/chat WebSocket
└─────────────────────────┘
```

## Frontend Architecture

- **Framework**: Taro 4 + React + TypeScript
- **Build**: Webpack 5
- **UI Library**: NutUI React Taro (`@nutui/nutui-react-taro`)
- **State**: Zustand (global auth/user state), React hooks (local state)
- **Style**: SCSS + CSS Variables (黑白设计系统)
- **Auth**: Zustand auth store persists authenticated sessions, models guest mode with a session-only `isGuest` flag (userType stays `0`), and injects JWT through `utils/request.ts` when present
- **Form drafts**: `Taro.setStorageSync('playerDraft')` / `Taro.setStorageSync('teamDraft')`
- **Testing**: Vitest

### Page Structure

The canonical page registry is `app/src/app.config.ts` (main package + sub-packages). Pages are co-located three-file bundles (`*.tsx` / `*.config.ts` / `*.scss`). Current main-package pages:

| 页面 | 路径 | 说明 |
|------|------|------|
| home | pages/home/home | 发现（球队/球员/比赛列表，含搜索/筛选） |
| chat-list | pages/chat/list/list | 消息列表 |
| profile | pages/profile/profile | 个人主页、登录与角色选择 |
| admin-landing | pages/admin-landing/admin-landing | 管理后台入口（H5/Web） |

Detail, form, card, chat-room, and admin-review flows live in sub-packages under `pages/profile/*`, `pages/home/*`, `pages/chat/room`, and `pages/common/*` — see `app.config.ts` for the full list.

### Component Structure

| 组件 | 说明 |
|------|------|
| PlayerCard | 球员卡片 |
| TeamCard | 球队卡片 |
| MultiPicker | 多选面板 |
| RegionPicker | 地区选择 |
| ImageUploader | 图片上传 |
| CareerEditor | 履历编辑 |
| FilterPanel | 筛选面板 |
| ChatBubble | 聊天气泡 |
| EmptyState | 空状态 |

### 关键约定

- 用 `Taro.*` 替代所有 `wx.*`
- JSX 组件用大写（`<View>`, `<Text>`, `<Input>`）
- 事件用 `onClick` / `onChange` 替代 `bindtap` / `bindinput`
- 条件渲染用 `{condition && <View/>}` 替代 `wx:if`
- 列表渲染用 `.map()` 替代 `wx:for`
- 不需要自定义 navigation-bar 组件（使用 `navigationStyle: 'default'`）

## Backend Architecture

See [`docs/architecture.md`](../architecture.md) for system boundaries and [`docs/api.md`](../api.md) for the full endpoint surface. Key points:

- **Framework**: NestJS 11 + TypeScript strict
- **ORM**: Prisma with MySQL 8
- **Auth**: JWT (passport-jwt) with global guard, `@Public()` decorator for exempt routes
- **Response format**: `{ code: 0, message: 'success', data }` via global interceptor

## Data Flow

See [`docs/architecture.md`](../architecture.md) and [`docs/implementation.md`](../implementation.md) for detailed data flow and integration patterns.

## Guest Mode Architecture

- Guest mode is implemented as an anonymous read-only whitelist, not as a guest token system.
- Guest mode is a dedicated session-only `isGuest` flag in the auth store; `userType` stays `0` (unselected).
- Guest state is session-only and is never restored from storage.
- Anonymous browse covers player/team list, player/team detail, dict endpoints, and match list.
- Protected pages are guarded in the frontend before protected requests are sent.
- Public detail routes still rely on service-layer approval checks so unapproved content remains owner-only.

### Public vs Protected Frontend Paths

**Public browse flows** (accessible to guests):

- Home player/team lists
- Player detail
- Team detail
- Match list
- Match detail

**Protected flows** (guarded before request execution):

- Chat list and chat room
- Player form and team form
- Card template selection
- Card preview / generation
- Protected CTAs such as "发起私聊"

### Coordination With Request Layer

The request layer still clears auth and relaunches to the profile (login) page on real `401` responses. Guest mode works by preventing guest users from entering protected flows while allowing anonymous list/detail pages to hit public APIs successfully.

This separation matters:

- Page guards prevent noisy guest failures
- Request handling still protects expired or invalid authenticated sessions
