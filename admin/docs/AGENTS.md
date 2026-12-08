# Admin Panel

TiFo 管理后台 — Web 端 admin dashboard。

## Tech Stack

- **React 19** + TypeScript + Vite 8
- **Ant Design 5** + ProComponents (ProTable, ProForm, ProLayout, ProDescriptions)
- **Zustand** for auth state
- **Axios** for HTTP (with JWT interceptor)
- **React Router v7** with `basename="/admin"`

## Directory Structure

```
src/
├── layouts/      # ProLayout (sidebar) + AuthLayout (login)
├── router/       # createBrowserRouter + AuthGuard
├── pages/        # Page components by route
├── services/     # API call functions (one per domain)
├── stores/       # Zustand auth store
├── types/        # TypeScript interfaces
└── utils/        # Constants (audit status, user type maps)
```

## Commands

```bash
pnpm dev              # Vite dev server at localhost:5173
pnpm build            # TypeScript check + production build
pnpm test             # Vitest watch mode
pnpm test:run         # Vitest single run
pnpm test:coverage    # Coverage report
pnpm test:smoke       # Playwright E2E tests
```

## Auth

- Login via phone+password → `POST /api/v1/auth/login/phone`
- Only admins can log in — `setAuth` requires `roles.includes('admin')` (legacy `userType === 9` fallback)
- JWT stored in `localStorage` with `admin_token` / `admin_user` keys
- Axios interceptor auto-injects Bearer token, handles 401 logout
- API base URL: always `/api/v1` — dev uses Vite proxy (`/api/v1` → `localhost:3000`); prod is served same-origin by NestJS `ServeStaticModule`. Hardcoded in `request.ts` (no `VITE_API_BASE` env indirection; see issue #138).

## Build & Deploy

- `pnpm build` outputs to `admin/dist/`
- Deploy: `admin/dist/*` → `server/public/admin/` → served by NestJS ServeStaticModule at `/admin`
- Production access: `https://cuji-dev.cloud/admin`

## More docs

- [`architecture.md`](architecture.md) — SPA architecture overview
- [`../src/pages/docs/AGENTS.md`](../src/pages/docs/AGENTS.md) — page/domain breakdown + route table
- [`../../server/src/modules/admin/docs/AGENTS.md`](../../server/src/modules/admin/docs/AGENTS.md) — backend admin aggregation module
