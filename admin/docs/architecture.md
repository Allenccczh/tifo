# Admin Panel Architecture

Web 管理后台的结构与约定。小而集中的 SPA，与 app/ 共用后端 JWT 但使用独立的 token / store。

## SPA 入口与路由

入口 [admin/src/main.tsx](../src/main.tsx) → [admin/src/App.tsx](../src/App.tsx) → `RouterProvider`。

- Router: `createBrowserRouter(routes, { basename: '/admin' })` in [src/router/index.tsx](../src/router/index.tsx)
- 路由表: [src/router/routes.tsx](../src/router/routes.tsx)

两条顶层分支：

| 分支 | Layout | 内容 |
|------|--------|------|
| 未登录 | `AuthLayout` | `/login` |
| 已登录 | `AuthGuard` → `AdminLayout` | 其余全部业务路由 |

## 鉴权：AuthGuard

[src/router/AuthGuard.tsx](../src/router/AuthGuard.tsx) 仅放行 `token && user.userType === 9`，否则重定向到 `/login`。没有 role-based 细分：**admin 身份 = 后台全权访问**。

> 注：后续多角色用户方案（[docs/superpowers/specs/2026-04-19-multi-role-user-design.md](../../docs/superpowers/specs/2026-04-19-multi-role-user-design.md) §5）会把这条闸门从 `userType === 9` 改为 `roles.includes('admin')`。

## 鉴权状态：Zustand + localStorage

[src/stores/auth.ts](../src/stores/auth.ts) 是唯一的 auth store。key 与 app/ **不共用**，避免 admin session 和小程序 session 互相覆盖：

| key | 内容 |
|-----|------|
| `admin_token` | JWT 字符串 |
| `admin_user` | 序列化的 `LoginResponse`（含 `userType`, `nickname`, `phone`） |

`setAuth` 在写入前校验 `userType === 9`，不是管理员直接抛错。`logout` 清理两个 key 并 reset store。

## HTTP 层：axios + NestJS 响应信封

[src/services/request.ts](../src/services/request.ts) 的 axios 实例做 3 件事：

1. **请求拦截**：注入 `Authorization: Bearer <admin_token>`
2. **响应拦截 — 成功分支**：NestJS 统一返回 `{ code, data, message }`。`code === 0` 时 resolve `data`，否则 reject `new Error(message)`。→ 业务层只拿 `data`，代码更干净
3. **响应拦截 — 401**：自动调 `logout()`，下一次导航会被 `AuthGuard` 弹回 `/login`

> `baseURL` 硬编码为 `/api/v1`。dev 依赖 Vite proxy（`/api/v1` → `localhost:3000`），prod 由 NestJS 同源伺服，两边一致，无 `VITE_API_BASE` 间接层（见 issue #138）。

## 服务层：一 domain 一文件

[src/services/](../src/services/) 下每个领域一个文件（`admin.ts`, `auth.ts`, `dashboard.ts`, `dict.ts`, `file.ts`, `match.ts`, `user.ts`），都 `import request from './request'`。每个文件同级有 `.spec.ts`，使用 mock 的 axios 断言请求 shape。

## 布局：ProLayout

[src/layouts/AdminLayout.tsx](../src/layouts/AdminLayout.tsx) 包装业务页面：

- 左侧菜单由本地 `menuRoutes` 常量描述（不是自动从路由表推导）— 增删菜单要同时改 `routes.tsx` 和 `AdminLayout.tsx`
- 头部右侧显示当前用户昵称 + 退出按钮
- `layout="mix"`，顶栏 + 侧栏 fixed

[src/layouts/AuthLayout.tsx](../src/layouts/AuthLayout.tsx) 是登录页的空壳容器。

## 业务模块

见 [src/pages/docs/AGENTS.md](../src/pages/docs/AGENTS.md) 逐个域的说明。高层分组：

| 菜单 | 路径 | 页面 |
|------|------|------|
| 首页 | `/dashboard` | 平台统计卡片 |
| 审核管理 | `/audit/players`, `/audit/teams` | ProTable 列表 + `[id]` 详情页 |
| 用户管理 | `/users`, `/users/:id` | 列表 + ProForm 编辑 |
| 内容管理 | `/content/{matches,dict,files}` | 赛事 CRUD、字典、文件库 |
| 系统设置 | `/settings` | AuditLog 列表 |

## 构建与部署

1. `pnpm build`（在 admin/ 下执行）— Vite 产出到 `admin/dist/`
2. 部署脚本把 `admin/dist/*` 拷贝到 `server/public/admin/`
3. NestJS 的第二个 `ServeStaticModule` 挂载 `server/public/admin/` 到 URL `/admin`（详见 [server/src/app.module.ts](../../server/src/app.module.ts)）
4. 生产访问：`https://cuji-dev.cloud/admin`

因为 Router 的 `basename='/admin'`，构建出的静态资源 `href` 均以 `/admin/` 开头，与 NestJS 的挂载路径对齐。修改 basename 必须同时改 Vite 的 `base` 配置与 NestJS 的 `serveRoot`。

## 测试

- **单元**: Vitest + @testing-library/react，`.spec.tsx` 与源文件同目录。跑 `pnpm test` 或 `pnpm test:run`
- **E2E 烟测**: Playwright，脚本在 `admin/smoke/`。跑 `pnpm test:smoke`，前提是 admin dev server + backend 都在运行
- AuthGuard 的测试（[AuthGuard.spec.tsx](../src/router/AuthGuard.spec.tsx)）是理解鉴权边界的最短入口
