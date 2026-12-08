# Server Setup

## Requirements

- Node.js compatible with the NestJS toolchain in `package.json`
- pnpm
- MySQL reachable from `DATABASE_URL`
- a populated `.env`

## Environment

The repository includes `server/.env.example` as the reference template. Local development typically needs:

- `DATABASE_URL`
- `JWT_SECRET` (required, min 32 chars)
- `JWT_EXPIRES_IN`
- `ENCRYPTION_KEY` (required, exactly 64 hex chars / 32 bytes)
- optional WeChat, IM, and upload settings for full feature coverage

Secrets are validated once at boot by `src/config/env.validation.ts` (wired into `ConfigModule.forRoot`). A missing or weak `JWT_SECRET`, or a malformed `ENCRYPTION_KEY`, exits the process with a clear error instead of starting with an insecure default.

## Local MySQL

`start:dev`, `test:e2e`, and migrations need MySQL on `localhost:3306` matching the `DATABASE_URL` user (`cuji_app` / `cuji_app_2024`). Run the standalone `cuji-mysql` container:

```bash
docker run -d --name cuji-mysql \
  -e MYSQL_ROOT_PASSWORD=cuji_root_2024 \
  -e MYSQL_DATABASE=cuji \
  -e MYSQL_USER=cuji_app \
  -e MYSQL_PASSWORD=cuji_app_2024 \
  -p 3306:3306 \
  -v cuji_mysql_data:/var/lib/mysql \
  mysql:8
# created once already? just: docker start cuji-mysql
```

Do **not** run the `docker-compose.yml` `mysql` service locally — it is production-only (no host port, seeds `cuji_user`), so it can't serve the host-run dev server and only creates an empty duplicate container.

## Common Commands

```bash
pnpm install
pnpm run db:generate
pnpm run db:migrate
pnpm start:dev
```

If seed data is required:

```bash
pnpm run db:seed
```

## Guest Mode Validation Prerequisite

Guest browse validation depends on a running API and data in player/team tables. If the database is empty, public endpoints can still be checked for status-code behavior, but not for realistic browse results.

## Browse Filter Validation Prerequisite

To validate the home filter redesign end-to-end, seed or create records that exercise these fields:

- player district, positions, match types, availability types
- team district, registration types, competitions
- match city, date, and keyword-searchable text

## Package-specific notes

- `src/main.ts` serves the API under `/api/v1`.
- Uploads are exposed through `ServeStaticModule` and the configured `UPLOAD_DIR`.
- WeChat login requires `WECHAT_APPID` and `WECHAT_SECRET`.
- Self-hosted chat needs no extra config; real-time delivery uses the `/ws/chat` WebSocket gateway (JWT-authenticated).

## Related docs

- `../../docs/setup.md` for workspace-level setup
- `testing.md` for backend validation guidance
