# TiFo setup

## Prerequisites

- Node.js 24+ with pnpm 10.34.5 available from the Microsoft package feed
- MySQL 8 reachable at `localhost:3306` for the NestJS API (locally: Docker Desktop + the standalone `cuji-mysql` container, see [Local MySQL](#local-mysql))
- WeChat Mini Program tooling if you need device validation

### Local MySQL

The host-run NestJS dev server (`pnpm run start:dev`) connects to `localhost:3306` using the credentials in `server/.env` (`cuji_app` / `cuji_app_2024`). Run a standalone MySQL container that publishes the port and seeds that user:

```bash
docker run -d --name cuji-mysql \
  -e MYSQL_ROOT_PASSWORD=cuji_root_2024 \
  -e MYSQL_DATABASE=cuji \
  -e MYSQL_USER=cuji_app \
  -e MYSQL_PASSWORD=cuji_app_2024 \
  -p 3306:3306 \
  -v cuji_mysql_data:/var/lib/mysql \
  mysql:8
```

Start/stop it later with `docker start cuji-mysql` / `docker stop cuji-mysql`.

> **Do not** use `docker compose -f server/docker-compose.yml up -d mysql` for local dev. That `mysql` service is **production-only**: it has no host port mapping (only reachable on the internal compose network as `mysql:3306`) and seeds a different user (`cuji_user`), so it cannot serve a host-run dev server. Running it just creates an empty duplicate container.

## Workspace bootstrap

1. Run `./setup.ps1` from the repository root for the full first-time setup flow.
2. If you need to set things up manually, install dependencies in `app/` and `server/` with `pnpm install`.
3. Copy backend environment variables from `server/.env.example`.
4. Ensure the app has `TARO_APP_SERVER_URL` + `TARO_APP_SERVER_API_PATH` pointing at the backend (the `api/v1` base URL).

## Development commands

### App

- `pnpm run dev:weapp` — dev build for WeChat Mini Program (watch mode)
- `pnpm run build:weapp` — production build for WeChat Mini Program
- `pnpm run dev:h5` — dev build for H5/web (watch mode, port 10086)
- `pnpm test` — run Vitest unit tests

### Server

**Prerequisite:** MySQL must be reachable at `localhost:3306` before `start:dev` / `test:e2e` / migrations. Locally, start Docker Desktop and the `cuji-mysql` container (see [Local MySQL](#local-mysql)) — without it, Prisma fails with `P1001 Can't reach database server`.

- `pnpm run start:dev` — dev server with hot-reload (port 3000)
- `pnpm run build` — compile TypeScript
- `pnpm test` — run Jest unit tests
- `pnpm run test:e2e` — run API E2E tests (supertest)
- `pnpm run db:generate` — regenerate Prisma client
- `pnpm run db:migrate` — run Prisma migrations
- `pnpm run db:seed` — seed database
- `pnpm run db:setup` — generate + migrate + seed (full init)

### Admin

- `pnpm dev` — Vite dev server (port 5173), proxies `/api/v1` to localhost:3000
- `pnpm build` — TypeScript check + production build to `admin/dist/`
- `pnpm test` — Vitest unit tests (watch mode)
- `pnpm test:run` — Vitest single run
- `pnpm test:smoke` — Playwright E2E tests

### H5 dev mode

For faster development testing without WeChat Developer Tools, run the app in H5 (web) mode:

```bash
# Terminal 1: Start backend
cd server && pnpm run start:dev

# Terminal 2: Start H5 frontend
cd app && pnpm run dev:h5
```

Open `http://localhost:10086` in your browser. The H5 devServer proxies `/api/v1/*` and `/uploads` requests to `localhost:3000`, so API calls work without CORS configuration. The profile page shows a phone number login form in H5 mode instead of the WeChat login button. Use any seeded phone number (e.g. `13800000000` for admin).

### Admin dev mode

```bash
# Terminal 1: Start backend
cd server && pnpm run start:dev

# Terminal 2: Start admin panel
cd admin && pnpm dev
```

Open `http://localhost:5173/admin/login`. The Vite dev server proxies `/api/v1` and `/uploads` to `localhost:3000`. Log in with the admin phone number (seeded via `ADMIN_PHONE` env var).

## Configuration notes

- The app reads `TARO_APP_SERVER_API_PATH` (and `TARO_APP_SERVER_URL`) in `app/src/utils/request.ts`.
- The app build config lives in `app/config/index.ts` and sets `designWidth: 375` plus NutUI pxtransform exclusions.
- The server bootstraps config globally in `server/src/app.module.ts` with `ConfigModule.forRoot({ isGlobal: true })`.
- Uploads are served from `/uploads` through `ServeStaticModule`.
- The admin SPA is served from `/admin` through a second `ServeStaticModule` entry pointing at `server/public/admin/`.

## Production deployment

The server deploys to Tencent Cloud Lighthouse via Docker Compose.

**Prerequisites on the server:**
- Ubuntu 24.04 LTS with Docker installed
- SSH key at `conf/sshkey_cuji_beijing.pem`

**First-time setup:**
1. SSH in: `bash server/deploy.sh --ssh`
2. Create `.env.production` from `.env.example` and fill in production secrets
3. Deploy: `bash server/deploy.sh --seed`

**Subsequent deploys:**
```bash
bash server/deploy.sh
```

See `docs/runbook.md` for full deployment details.

## Related docs

- `testing.md` for validation commands
- `../app/docs/setup.md` for app-specific run notes
- `../server/docs/setup.md` for backend-specific environment details