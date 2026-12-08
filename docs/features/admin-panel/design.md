# PRD: TiFo Admin Web Panel (管理后台)

> **Last Updated:** 2026-04-13 (v2: 增加本地测试 & 单元测试章节)

## Context

TiFo 目前的管理功能仅在微信小程序内（`app/src/pages/common/admin/`），仅限球员/球队审核。管理员在手机上操作效率低，且无法扩展用户管理、数据看板、内容管理等高级功能。需要一个独立的 Web 后台管理面板，放在 Server 端但代码独立，方便 AI agent 高效开发和维护。

---

## 1. Introduction/Overview

为 TiFo 平台新增一个 **Web 端管理后台**，作为 monorepo 的第三个 workspace 包（`admin/`），使用 **React + Vite + TypeScript + Ant Design ProComponents** 构建。通过同域名 `/admin` 路径访问（`https://cuji-dev.cloud/admin`），复用现有 JWT 认证和 Server API。

## 2. Goals

1. 提供比小程序更高效的管理体验（大屏、表格、批量操作）
2. 覆盖审核管理、用户管理、数据看板、内容管理四大核心模块
3. 代码与 Server 完全解耦（独立 workspace，独立构建）
4. 技术栈对 AI agent 友好（React + antd 生态，训练数据覆盖最广）
5. 预留 AI 赛事资讯聚合能力（V2）

## 3. User Stories

- **作为管理员**，我想在 Web 浏览器上审核球员/球队资料，这样比在手机上操作更高效。
- **作为管理员**，我想查看平台数据概览（用户数、待审核数、今日新增），以便快速了解平台运营状况。
- **作为管理员**，我想搜索和管理用户（编辑信息、调整角色、启停账号），以便维护用户数据。
- **作为管理员**，我想管理比赛、字典数据和文件，以便维护平台内容。
- **作为管理员**（V2），我想通过 AI 自动聚合最新比赛资讯并发布，以便丰富平台内容。

## 4. Functional Requirements

### 4.1 技术架构

| 决策 | 选择 |
|------|------|
| 技术栈 | React 19 + Vite 8 + TypeScript + Ant Design 5 + ProComponents |
| 状态管理 | Zustand（与 app/ 一致） |
| HTTP 客户端 | Axios |
| 路由 | React Router v7，`basename="/admin"` |
| 目录位置 | `admin/`（monorepo 根目录下，与 `app/`、`server/` 同级） |
| 访问路径 | `https://cuji-dev.cloud/admin`（同域名） |
| 构建产物 | `admin/dist/` → 复制到 `server/public/admin/` → NestJS ServeStaticModule 托管 |

### 4.2 项目结构

```
admin/
├── package.json
├── vite.config.ts            # dev proxy /api/v1 + /uploads → localhost:3000
├── tsconfig.json
├── index.html
└── src/
    ├── main.tsx              # ReactDOM entry
    ├── App.tsx               # Router + ConfigProvider (antd locale)
    ├── layouts/
    │   ├── AdminLayout.tsx   # ProLayout（侧边栏、顶栏、用户菜单）
    │   └── AuthLayout.tsx    # 登录页居中布局
    ├── router/
    │   ├── index.tsx         # createBrowserRouter
    │   ├── routes.tsx        # 路由配置数组
    │   └── AuthGuard.tsx     # JWT + userType=9 校验
    ├── pages/
    │   ├── login/index.tsx
    │   ├── dashboard/index.tsx
    │   ├── audit/
    │   │   ├── players/index.tsx      # 球员审核列表 (ProTable)
    │   │   ├── players/[id].tsx       # 球员详情 + 审核操作
    │   │   ├── teams/index.tsx        # 球队审核列表 (ProTable)
    │   │   └── teams/[id].tsx         # 球队详情 + 审核操作
    │   ├── users/
    │   │   ├── index.tsx              # 用户列表 (ProTable)
    │   │   └── [id].tsx               # 用户详情/编辑 (ProForm)
    │   ├── content/
    │   │   ├── matches/index.tsx      # 赛事列表
    │   │   ├── matches/[id].tsx       # 赛事编辑
    │   │   ├── dict/index.tsx         # 字典管理（Tabs）
    │   │   └── files/index.tsx        # 文件管理
    │   └── settings/index.tsx         # 审计日志
    ├── services/
    │   ├── request.ts        # Axios 实例（JWT 注入、401 处理、响应解包）
    │   ├── auth.ts           # login, getProfile
    │   ├── admin.ts          # players/teams CRUD + audit
    │   ├── user.ts           # user list/detail/edit
    │   ├── dashboard.ts      # stats
    │   ├── match.ts          # match CRUD
    │   ├── dict.ts           # dict CRUD
    │   └── file.ts           # file list/restore
    ├── stores/
    │   └── auth.ts           # Zustand: token + user (localStorage, admin_ prefix)
    ├── types/
    │   ├── api.ts            # ApiResponse<T>, PaginatedResult<T>
    │   ├── user.ts
    │   ├── player.ts
    │   ├── team.ts
    │   └── admin.ts
    ├── utils/
    │   └── constants.ts      # 审核状态映射、角色标签
    └── test-setup.ts         # 全局 mock（localStorage, matchMedia）
```

**测试相关 devDependencies：**
```
vitest, @testing-library/react, @testing-library/jest-dom, @testing-library/user-event,
jsdom, @vitest/coverage-v8, @playwright/test
```

### 4.3 路由表

| Path | Page | 说明 |
|------|------|------|
| `/admin/login` | login/index | 手机号+密码登录 |
| `/admin/dashboard` | dashboard/index | 数据看板 |
| `/admin/audit/players` | audit/players/index | 球员审核列表 |
| `/admin/audit/players/:id` | audit/players/[id] | 球员审核详情 |
| `/admin/audit/teams` | audit/teams/index | 球队审核列表 |
| `/admin/audit/teams/:id` | audit/teams/[id] | 球队审核详情 |
| `/admin/users` | users/index | 用户管理列表 |
| `/admin/users/:id` | users/[id] | 用户编辑 |
| `/admin/content/matches` | content/matches/index | 赛事管理 |
| `/admin/content/matches/:id` | content/matches/[id] | 赛事编辑 |
| `/admin/content/dict` | content/dict/index | 字典数据 |
| `/admin/content/files` | content/files/index | 文件管理 |
| `/admin/settings` | settings/index | 审计日志 |

### 4.4 认证流程

1. **登录页** → `POST /api/v1/auth/login/phone` 获取 JWT
2. 校验 `userType === 9`（非管理员拒绝登录）
3. Token 存储到 `localStorage`（key: `admin_token`，避免与小程序 H5 冲突）
4. **Axios 拦截器** → 自动注入 `Authorization: Bearer <token>`
5. **401 响应** → 清除 token，重定向到 `/admin/login`
6. **AuthGuard** → 路由级校验，无 token 或非管理员跳转登录页

### 4.5 功能模块

#### A. 数据看板 (Dashboard)
- 统计卡片：总用户数、球员数、球队数、待审核球员/球队数、今日新增用户
- 需要新增 Server 端点：`GET /api/v1/admin/dashboard/stats`

#### B. 审核管理 (Audit)
- 球员列表：ProTable（姓名、手机、性别、出生日期、审核状态、操作）
- 球队列表：ProTable（队名、城市、注册类型、审核状态、操作）
- 详情页：ProDescriptions 展示完整资料 + 审核操作按钮
- 复用现有 API：`GET/PUT /admin/players|teams/*`、`POST /admin/*/audit`

#### C. 用户管理 (Users)
- 用户列表：ProTable（手机、昵称、角色、状态、注册时间）
- 搜索：按手机号、昵称、角色过滤
- 编辑：修改昵称、角色、启停账号
- **需要新增 Server 端点**：
  - `GET /api/v1/admin/users` — 分页列表 + 搜索
  - `GET /api/v1/admin/users/:id` — 用户详情
  - `PUT /api/v1/admin/users/:id` — 编辑用户

#### D. 内容管理 (Content)
- **赛事管理**：ProTable 列表 + ProForm 编辑，需新增 `POST/PUT/DELETE /admin/matches/*`
- **字典数据**：Tabs + ProTable（Position, TacticalRole, Competition, RoleCategory），需新增 `POST/PUT/DELETE /admin/dict/:type/*`
- **文件管理**：ProTable 列表 + 预览 + 恢复，需新增 `GET /admin/files`

#### E. 系统设置 (Settings)
- 审计日志列表：ProTable（操作员、目标、动作、时间），需新增 `GET /admin/audit-logs`

### 4.6 Server 端需要新增的 API

| Priority | Method | Path | Description |
|----------|--------|------|-------------|
| P0 | GET | `/admin/dashboard/stats` | 看板统计数据（count 聚合） |
| P0 | GET | `/admin/users` | 用户分页列表 + 搜索 |
| P0 | GET | `/admin/users/:id` | 用户详情 |
| P0 | PUT | `/admin/users/:id` | 编辑用户 |
| P1 | GET | `/admin/files` | 文件列表 |
| P1 | GET | `/admin/audit-logs` | 审计日志列表 |
| P1 | POST | `/admin/matches` | 创建赛事 |
| P1 | PUT | `/admin/matches/:id` | 编辑赛事 |
| P1 | DELETE | `/admin/matches/:id` | 删除赛事 |
| P1 | POST | `/admin/dict/:type` | 创建字典条目 |
| P1 | PUT | `/admin/dict/:type/:id` | 编辑字典条目 |
| P1 | DELETE | `/admin/dict/:type/:id` | 删除字典条目 |

所有新端点都在现有 `AdminController` 中扩展，使用 `@Roles('admin')` 保护。

### 4.7 构建与部署

#### Vite 配置要点
- `base: '/admin/'` — 所有资源路径带 `/admin/` 前缀
- Dev proxy: `/api/v1` → `localhost:3000`
- Output: `admin/dist/`

#### Server 改动
- **`server/src/app.module.ts`**: 新增 ServeStaticModule 条目
  ```typescript
  { rootPath: join(__dirname, '..', '..', 'public', 'admin'), serveRoot: '/admin' }
  ```
- **`server/Dockerfile`**: production stage 添加 `COPY --from=build /app/public ./public`

#### Nginx 改动
- **`server/nginx.conf`**: 新增 location block:
  ```nginx
  location /admin {
      proxy_pass http://server:3000;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $scheme;
  }
  ```

#### 部署流程改动
- 根目录新增脚本 `deploy:admin`: 构建 admin → 复制到 `server/public/admin/`
- `deploy.sh` 在打包前调用 admin 构建
- `server/public/admin/` 加入 `.gitignore`（构建产物）

#### Monorepo 改动
- **`pnpm-workspace.yaml`**: 添加 `"admin"`
- **`package.json` (root)**: 添加 `dev:admin`、`build:admin` 脚本
- **`turbo.json`**: 无需改动（`dist/**` 已覆盖）

### 4.8 本地开发体验

```bash
# Terminal 1: Server
pnpm dev:server

# Terminal 2: Admin Panel
pnpm dev:admin   # Vite dev server at localhost:5173
```

Vite dev proxy 自动将 `/api/v1` 和 `/uploads` 转发到 `localhost:3000`，无需额外 CORS 配置。

### 4.9 测试策略

#### A. 测试框架选择

| 类型 | 框架 | 说明 |
|------|------|------|
| 单元测试 | **Vitest** + jsdom | 与 app/ 保持一致，比 Jest 更快且原生支持 ESM/Vite |
| 组件测试 | **@testing-library/react** | 测试组件渲染和交互行为 |
| E2E 冒烟测试 | **Playwright** | 测试完整页面流程（登录→操作→验证） |
| Server 端新 API | **Jest** (现有) | 在 `server/` 现有测试框架内扩展 |

#### B. 测试文件结构

```
admin/
├── vitest.config.ts              # Vitest 配置（jsdom, @/ alias, setupFiles）
├── playwright.config.ts          # Playwright 配置（baseURL: localhost:5173）
├── smoke/
│   └── admin-smoke.spec.ts       # E2E 冒烟测试
└── src/
    ├── test-setup.ts             # 全局 mock（localStorage, window.matchMedia）
    ├── stores/
    │   └── auth.spec.ts          # Auth store 单元测试
    ├── services/
    │   ├── request.spec.ts       # Axios 拦截器单元测试
    │   ├── auth.spec.ts          # Auth service 单元测试
    │   └── admin.spec.ts         # Admin service 单元测试
    ├── router/
    │   └── AuthGuard.spec.tsx    # 路由守卫组件测试
    ├── layouts/
    │   └── AdminLayout.spec.tsx  # Layout 渲染测试
    └── pages/
        ├── login/index.spec.tsx          # 登录页测试
        ├── dashboard/index.spec.tsx      # Dashboard 测试
        ├── audit/players/index.spec.tsx  # 球员列表测试
        ├── audit/teams/index.spec.tsx    # 球队列表测试
        ├── users/index.spec.tsx          # 用户列表测试
        └── content/dict/index.spec.tsx   # 字典管理测试
```

#### C. 单元测试要求（admin/ 前端）

**stores/auth.spec.ts — Auth Store**
- `login()` 成功后 token 和 user 正确存储到 state 和 localStorage
- `login()` 拒绝非管理员（`userType !== 9`）
- `logout()` 清除 state 和 localStorage，key 为 `admin_token`/`admin_user`
- `isAuthenticated()` 在有 token 时返回 true，无 token 时返回 false
- localStorage key 使用 `admin_` 前缀，不与小程序的 `tifo_auth` 冲突

**services/request.spec.ts — Axios 拦截器**
- 请求自动注入 `Authorization: Bearer <token>` header
- 无 token 时不注入 header
- 成功响应正确解包 `{ code: 0, data }` → 返回 `data`
- `code !== 0` 时抛出错误（含 `message`）
- 401 响应触发 `logout()` + 重定向到 `/admin/login`
- 非 2xx 状态码抛出错误
- `baseURL` 硬编码为 `/api/v1`（无 `VITE_API_BASE` 间接层，见 issue #138）

**services/auth.spec.ts — Auth Service**
- `login(phone, password)` 调用 `POST /auth/login/phone` 并返回正确数据
- `getProfile()` 调用 `GET /auth/profile`

**services/admin.spec.ts — Admin Service**
- `getPlayers(params)` 调用 `GET /admin/players` 并传递分页参数
- `getTeams(params)` 调用 `GET /admin/teams`
- `auditPlayer(id, payload)` 调用 `POST /admin/players/:id/audit`
- `auditTeam(id, payload)` 调用 `POST /admin/teams/:id/audit`

**router/AuthGuard.spec.tsx — 路由守卫**
- 有 token + `userType === 9` 时渲染子组件
- 无 token 时重定向到 `/admin/login`
- `userType !== 9` 时重定向到 `/admin/login`

**pages/login/index.spec.tsx — 登录页**
- 渲染手机号和密码输入框
- 空表单提交时显示验证错误
- 手机号格式校验（11 位数字）
- 提交正确数据后调用 auth service 的 `login()`
- 登录成功后导航到 `/admin/dashboard`
- 登录失败（非管理员）显示错误提示

**pages/dashboard/index.spec.tsx — Dashboard**
- 渲染统计卡片区域
- Mock API 返回数据后正确显示各项统计数字
- API 失败时显示错误/空状态

**pages/audit/players/index.spec.tsx — 球员审核列表**
- 渲染 ProTable 并加载数据
- Tab 切换正确过滤审核状态
- 点击"查看"按钮导航到详情页
- 空数据时显示空状态

**pages/audit/teams/index.spec.tsx — 球队审核列表**
- 同上球员列表测试模式

**pages/users/index.spec.tsx — 用户管理列表**
- 渲染用户列表
- 搜索功能正确传递参数
- 分页交互

#### D. Server 端新 API 测试要求

在 `server/src/modules/admin/` 下扩展现有测试：

**admin.controller.spec.ts — 扩展**
- `getDashboardStats()` 委托 service 并返回统计数据
- `getUsers(dto)` 委托 service 并传递搜索/分页参数
- `getUserDetail(id)` 委托 service 并传递 ID
- `editUser(operatorId, id, dto)` 委托 service
- `getFiles(dto)` 委托 service
- `getAuditLogs(dto)` 委托 service

**admin.service.spec.ts — 新增**（当前不存在，需创建）
- `getDashboardStats()` 调用正确的 `prisma.*.count()` 聚合
- `getUsers(dto)` 返回分页结果，支持 phone/nickname/userType 过滤
- `getUserDetail(id)` 返回用户及关联 profile
- `editUser()` 更新用户并创建 AuditLog
- `getFiles()` 返回分页的 FileRecord 列表
- `getAuditLogs()` 返回分页的 AuditLog 列表

#### E. E2E 冒烟测试（Playwright）

**admin/smoke/admin-smoke.spec.ts**

```
1. 登录流程
   - 登录页渲染手机号和密码输入框
   - 错误凭证显示错误提示
   - 正确凭证登录后跳转 Dashboard
   
2. Dashboard
   - 登录后 Dashboard 页面渲染，显示统计卡片
   
3. 审核管理
   - 球员审核列表加载成功
   - 球队审核列表加载成功
   - Tab 切换正常工作
   
4. 用户管理
   - 用户列表加载成功
   - 搜索功能正常
   
5. 未授权访问
   - 未登录访问 /admin/dashboard 重定向到 /admin/login
   - 无 JS 错误检查（主要页面）
```

#### F. 测试命令

```bash
# 从 admin/ 目录运行
pnpm test                      # Vitest 单元测试（watch 模式）
pnpm test -- --run             # Vitest 单元测试（单次运行，CI 用）
pnpm test -- --coverage        # 带覆盖率报告

# 从 admin/ 目录运行 E2E 测试
pnpm exec playwright test      # 需要先启动 admin dev server + server

# 从 repo 根目录
pnpm test:admin                # turbo 运行 admin 测试
```

#### G. 测试覆盖率目标

| 层 | 覆盖率目标 | 说明 |
|----|-----------|------|
| stores/ | ≥ 90% | 核心状态逻辑必须高覆盖 |
| services/ | ≥ 85% | API 调用和拦截器逻辑 |
| router/ | ≥ 80% | 路由守卫 |
| pages/ | ≥ 60% | 页面渲染和关键交互（ProTable/ProForm 内部不需测） |
| 总体 | ≥ 70% | |

### 4.10 本地开发与测试体验

#### A. 本地开发环境

```bash
# 一键启动（3 个终端）
pnpm dev:server      # Terminal 1: NestJS API at localhost:3000
pnpm dev:admin       # Terminal 2: Vite admin at localhost:5173
# Terminal 3: （可选）pnpm dev:app 同时开发小程序
```

**Vite Dev Server 配置要点：**
- Port: `5173`
- Proxy: `/api/v1` → `localhost:3000`，`/uploads` → `localhost:3000`
- HMR: 开箱即用，修改文件即时刷新
- Open: 启动后自动打开浏览器 `http://localhost:5173/admin/login`

#### B. 测试数据准备

**admin 登录需要 `userType=9` 的用户。** 现有 seed 脚本 (`server/prisma/seed.ts`) 会通过 `ADMIN_PHONE` 环境变量创建管理员账号。

本地测试流程：
1. `pnpm db:setup` — 初始化数据库 + seed 管理员账号
2. 使用 `ADMIN_PHONE` 对应的手机号 + 设置的密码登录
3. seed 脚本应确保有测试用的球员/球队/赛事数据供 admin 面板展示

#### C. Playwright E2E 测试启动

```bash
# 方式 1: 手动启动 server + admin
pnpm dev:server                    # Terminal 1
pnpm dev:admin                     # Terminal 2
cd admin && pnpm exec playwright test   # Terminal 3

# 方式 2: admin/package.json 中配置 webServer
# playwright.config.ts 中 webServer 配置自动启动 admin dev server
```

**admin/playwright.config.ts 关键配置：**
```typescript
{
  testDir: './smoke',
  use: {
    baseURL: 'http://localhost:5173',
  },
  webServer: [
    {
      command: 'cd ../server && pnpm run start:dev',
      url: 'http://localhost:3000/api/v1/status',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: 'pnpm run dev',
      url: 'http://localhost:5173/admin/login',
      reuseExistingServer: true,
      timeout: 15_000,
    },
  ],
}
```

#### D. admin/package.json 测试相关 scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest",
    "test:run": "vitest run",
    "test:coverage": "vitest run --coverage",
    "test:smoke": "playwright test",
    "lint": "eslint src/ --ext .ts,.tsx"
  }
}
```

#### E. 根目录 package.json 新增 scripts

```json
{
  "dev:admin": "turbo dev --filter=admin",
  "build:admin": "turbo build --filter=admin",
  "test:admin": "turbo test --filter=admin"
}
```

#### F. Vitest 配置（admin/vitest.config.ts）

```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.spec.{ts,tsx}'],
    setupFiles: ['./src/test-setup.ts'],
    clearMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.spec.*', 'src/test-setup.ts', 'src/vite-env.d.ts', 'src/main.tsx'],
    },
  },
})
```

#### G. 测试 setup 文件（admin/src/test-setup.ts）

```typescript
import '@testing-library/jest-dom'

// Mock localStorage
const store: Record<string, string> = {}
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, val: string) => { store[key] = val },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { Object.keys(store).forEach(k => delete store[k]) },
  },
})

// Mock window.matchMedia (antd uses this)
Object.defineProperty(window, 'matchMedia', {
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})
```

## 5. Non-Goals (Out of Scope)

1. **AI 赛事资讯聚合** — 列入 V2 阶段，本次 PRD 仅做架构预留
2. **权限细分** — AdminPermission 模型已存在但 V1 仅做 admin/非 admin 二分
3. **国际化** — V1 仅中文界面
4. **移动端适配** — 管理后台仅面向桌面浏览器
5. **SSR/SEO** — 纯 SPA，无 SEO 需求
6. **WebSocket 实时通知** — V1 使用轮询或手动刷新

## 6. Design Considerations

- **ProLayout** 提供侧边栏菜单、面包屑、用户信息下拉，开箱即用
- **ProTable** 自带搜索表单、分页、列排序，直接对接 API
- **ProForm** 用于编辑页面，支持复杂表单布局
- 配色可延续 TiFo 品牌色（`--tifo-brand-base` 接近 antd 默认主题色）
- 中文 locale 通过 antd `ConfigProvider` 的 `locale={zhCN}` 设置

## 7. Technical Considerations

### 已有基础设施可直接复用
- JWT 认证 + 角色守卫（`@Roles('admin')`）— `server/src/common/guards/roles.guard.ts`
- 统一响应格式（`{ code, data, message }`）— `server/src/common/interceptors/response.interceptor.ts`
- 全局验证管道（class-validator）— `server/src/common/pipes/validation.pipe.ts`
- Prisma ORM（数据库操作）— `server/src/prisma/prisma.service.ts`
- AuditLog 审计日志机制 — `server/src/modules/admin/admin.service.ts`
- 现有 Admin API（审核管理）— `server/src/modules/admin/admin.controller.ts`

### 潜在风险
- **SPA Fallback**: NestJS ServeStaticModule 需正确处理 `/admin/*` 子路由 fallback 到 `index.html`。默认行为已支持，且不与 `/api/v1/admin/*` 路径冲突（API 有 `/api/v1` 前缀）。
- **Token 冲突**: admin 使用 `admin_token` localStorage key，与小程序 H5 的 `tifo_auth` key 互不影响。
- **Dockerfile 改动**: production stage 当前不复制 `public/`，需添加 COPY 指令。

## 8. V2 预留：AI 赛事资讯聚合

### 架构方向
1. 新增 Prisma 模型 `NewsArticle`（title, content, sourceUrls, status, publishedAt）
2. 新增 `server/src/modules/news/` 模块（CRUD + 聚合服务）
3. 聚合管线：抓取源站 → 内容提取 → LLM 处理（摘要、去重、合并）→ 草稿 → 管理员编辑发布
4. Admin 前端：新闻列表 + 一键聚合 + 富文本编辑器
5. 公开端点：`GET /api/v1/news` 供小程序展示

### 所需环境变量
- `AI_API_KEY` — LLM 提供商 API key
- `NEWS_SOURCES` — 新闻源 URL 配置

## 9. Success Metrics

- 管理员可在 Web 端完成所有审核操作（替代小程序审核页面）
- Dashboard 加载时间 < 2 秒
- 管理后台构建产物 < 2MB (gzip)
- 开发新页面的平均时间（AI agent 辅助）< 30 分钟

## 10. Open Questions

1. ~~技术栈选择~~ → 已确认 React + Vite + Ant Design
2. ~~目录位置~~ → 已确认 admin/ 同级
3. ~~访问方式~~ → 已确认同域名 /admin
4. V2 AI 赛事聚合的 LLM 选择（Claude API vs OpenAI）— 待定
5. 是否需要管理后台的操作通知（邮件/微信推送审核结果）— 暂不需要

---

## Implementation Phases

### Phase 1: 基础搭建 + 测试基础
- Scaffold `admin/` workspace（package.json, vite.config.ts, tsconfig.json, index.html）
- **Vitest + testing-library 配置**（vitest.config.ts, test-setup.ts）
- **Playwright 配置**（playwright.config.ts, smoke/ 目录）
- React Router + ProLayout + AuthLayout
- 认证流程（登录页、token store、request interceptor、AuthGuard）
- **单元测试**：auth store (6 cases), request interceptor (7 cases), AuthGuard (3 cases), login page (6 cases)
- Monorepo 集成（pnpm-workspace, root scripts）
- Server 端 ServeStaticModule 配置

### Phase 2: 核心功能 + 测试
- Server: dashboard stats + user management API
- **Server 测试**：admin.controller.spec.ts 扩展, admin.service.spec.ts 新增
- Admin: Dashboard 数据看板
- Admin: 球员/球队审核列表 + 详情 + 操作
- Admin: 用户管理列表 + 编辑
- **单元测试**：dashboard page, audit list pages, user list page, admin/user service
- **Playwright 冒烟测试**：登录流程, Dashboard 渲染, 审核列表加载, 未授权重定向

### Phase 3: 内容管理 + 测试
- Server: match/dict/file/audit-log admin API
- Admin: 赛事管理页
- Admin: 字典数据管理页
- Admin: 文件管理页
- Admin: 审计日志页
- **单元测试**：match/dict/file service, dict 管理页
- **Server 测试**：match/dict/file 新端点 controller 测试

### Phase 4: 部署集成 + CI
- 更新 deploy.sh（构建 admin → 复制到 server/public/admin/）
- 更新 Dockerfile（COPY public/）
- 更新 nginx.conf（/admin location）
- 端到端部署验证
- **验证所有测试通过**：`pnpm test:admin`（Vitest）+ Playwright 冒烟测试

### Critical Files to Modify
- `pnpm-workspace.yaml` — 添加 admin
- `package.json` (root) — 添加 admin 相关脚本
- `server/src/app.module.ts` — 添加 ServeStaticModule 条目
- `server/src/modules/admin/admin.controller.ts` — 扩展新端点
- `server/src/modules/admin/admin.service.ts` — 扩展新服务方法
- `server/Dockerfile` — 添加 COPY public/
- `server/nginx.conf` — 添加 /admin location
- `server/deploy.sh` — 集成 admin 构建步骤
