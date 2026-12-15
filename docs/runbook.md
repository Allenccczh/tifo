# TiFo operational runbook

## Local development

### First-time setup

```powershell
# From repo root
.\setup.ps1
```

This installs dependencies for both `app/` and `server/`, copies `.env.example`, runs Prisma migrations and seed, and detects your LAN IP for the app API URL.

### Manual setup

```bash
# Server
cd server
cp .env.example .env          # edit DATABASE_URL, JWT_SECRET, etc.
pnpm install
pnpm run db:setup              # generate + migrate + seed

# App
cd app
pnpm install
```

### Running locally

```bash
# Terminal 1 — backend
cd server && pnpm run start:dev

# Terminal 2 — frontend (WeChat Mini Program)
cd app && pnpm run dev:weapp

# Terminal 2 — frontend (H5 browser)
cd app && pnpm run dev:h5

# Terminal 3 — admin panel (optional)
cd admin && pnpm dev
```

Open WeChat DevTools and import `app/dist/` as the mini-program project. Admin panel is at `http://localhost:5173/admin/login`.

## Environment variables

### Server (`server/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | Prisma MySQL connection string |
| `JWT_SECRET` | Yes | — | HMAC key for JWT signing; minimum 32 chars, boot fails otherwise |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime |
| `WECHAT_APPID` | Yes | — | WeChat Mini Program AppID |
| `WECHAT_SECRET` | Yes | — | WeChat Mini Program AppSecret |
| `TENCENTCLOUD_SECRET_ID` | Production | — | CAM sub-user SecretId with only `faceid:IdCardVerification` permission |
| `TENCENTCLOUD_SECRET_KEY` | Production | — | Matching CAM sub-user SecretKey; server-side only |
| `UPLOAD_DIR` | No | `./runtime/uploads` | File upload storage path |
| `UPLOAD_MAX_SIZE` | No | `10485760` | Max upload size in bytes (10 MB) |
| `ADMIN_PHONE` | Yes | — | Phone number for the seed admin user |
| `ENCRYPTION_KEY` | Yes | — | AES-256 key for ID number encryption; exactly 64 hex chars, boot fails otherwise |
| `PORT` | No | `3000` | Server listen port |
| `ALLOWED_ORIGINS` | No | `*` (dev) | CORS whitelist (comma-separated, production only) |
| `LOG_LEVEL` | No | `info` (prod) / `debug` | pino log level (`error`/`warn`/`info`/`debug`/`trace`) |
| `SENTRY_DSN` | No | — | Sentry DSN; empty disables error tracking (graceful no-op) |
| `SENTRY_ENVIRONMENT` | No | `NODE_ENV` | Environment tag reported to Sentry |
| `SENTRY_TRACES_SAMPLE_RATE` | No | `0` | Sentry performance trace sample rate (0–1) |

### App (`app/.env.development`, `app/.env.production`)

| Variable | Description |
|----------|-------------|
| `TARO_APP_SERVER_URL` | Server origin (e.g. `http://192.168.x.x:3000`) |
| `TARO_APP_SERVER_API_PATH` | API path appended to the origin (e.g. `/api/v1`); `app/config/index.ts` also derives `TARO_APP_SERVER_WS_URL` from the origin for the self-hosted chat socket |

### Tencent Cloud identity verification

1. Complete Tencent Cloud enterprise verification and activate FaceID/Huiyan PaaS service. `IdCardVerification` does not need a RuleId or WeChat face-recognition permission.
2. Create a programmatic-only CAM sub-user with custom action `faceid:IdCardVerification` and resource `*`.
3. Put that sub-user's SecretId/SecretKey in the two server environment variables above. Never expose them through app build variables.
4. Choose postpaid identity-information verification or buy a matching resource package, then set a billing alert.
5. Before releasing, declare name/ID-number collection and the Tencent Cloud entrusted-processing purpose in both the in-app privacy policy and WeChat Mini Program privacy guide.

## Database operations

```bash
cd server

pnpm run db:generate           # Regenerate Prisma client after schema changes
pnpm run db:migrate            # Create and apply a new migration (dev)
pnpm run db:migrate:prod       # Apply pending migrations (production)
pnpm run db:seed               # Re-seed dictionary data
pnpm run db:studio             # Open Prisma Studio web UI (localhost:5555)
pnpm run db:setup              # Full init: generate + migrate + seed
```

### Role-chat rollout

1. Back up the database, deploy migration `20260930070000_chat_role_identity` and v2 server with `CHAT_ROLE_ISOLATION_ENABLED=false`. Do not backfill old roles or replace old application conversation ids.
2. Verify the new mini-program in the experience version: all four role pairs, role-specific unread/push/read receipts, role switching and read-only legacy/application links. Creating a profile must activate its role with a fresh JWT.
3. Once the new formal mini-program is available, set `CHAT_ROLE_ISOLATION_ENABLED=true` in `.env.production` and run `docker compose --env-file .env.production up -d --force-recreate --no-deps server` so the new environment reaches the container (a plain restart does not reload it). Verify old REST returns 426 and old sockets close with 4006; v2 remains functional.
4. To withdraw cutover, restore the flag to false while retaining v2 code and data. Do not revert to a pre-v2 server image or drop role columns: old account-wide queries would expose role message previews.

### Adding a new table

1. Add the model to `server/prisma/schema.prisma`.
2. Run `pnpm run db:migrate` — name the migration descriptively.
3. Run `pnpm run db:generate` to update the Prisma client.
4. If seed data is needed, update `server/prisma/seed.ts`.

## Adding a new backend module

1. Create `server/src/modules/<name>/` with:
   - `<name>.module.ts` — NestJS module with `@Module({ controllers, providers })`
   - `<name>.controller.ts` — route handlers
   - `<name>.service.ts` — business logic using `PrismaService`
   - `dto/` — request/response DTOs with `class-validator` decorators
2. Register the module in `server/src/app.module.ts` imports array.
3. Public endpoints: add `@Public()` decorator on the controller method.
4. Admin-only endpoints: add `@Roles('admin')` decorator.
5. Add the endpoint group to `docs/api.md` and the service mapping table.
6. Add the corresponding app service file in `app/src/services/<name>.service.ts`.

## Adding a new app page

1. Create the page directory under `app/src/pages/<name>/`.
2. Create a co-located `<name>.config.ts` with `definePageConfig()`.
3. Register the page path in `app/src/app.config.ts`.
4. If it's a tab page, add it to the `tabBar.list` array.

## Secret rotation

### JWT secret

1. Update `JWT_SECRET` in `server/.env` — minimum 32 characters, or the server refuses to boot.
2. Restart the server. All existing tokens become invalid — users will need to re-login.

### Encryption key

1. **Warning**: Changing `ENCRYPTION_KEY` makes all encrypted ID numbers unreadable.
2. To rotate, write a migration script that decrypts with the old key and re-encrypts with the new key.
3. Update `ENCRYPTION_KEY` in `server/.env` and restart. It must be exactly 64 hex chars (`openssl rand -hex 32`), or the server refuses to boot.

## Build and deploy

**2026-11-02：旧 `server/deploy.sh` 尚未适配同机双环境，暂勿运行下文的脚本示例；以 [当前部署命令](deploy.md#environments-and-release-policy) 为准。**

**发布约束：** 开发完成后先部署测试服 `49.233.75.47`（独立目录 `/home/ubuntu/cuji-test/server`）验证；测试通过并获得用户对本次正式发布的明确许可后，才允许更新正式服 `49.233.75.47`（`cuji-dev.cloud`）。执行下列部署命令前先核对实际目标与环境配置；服务器配置、测试域名待办及完整流程见 [deploy.md](deploy.md#environments-and-release-policy)。

### App production build

```bash
cd app
pnpm run build:weapp           # Output: app/dist/
```

Then upload with WeChat `miniprogram-ci` according to [weixin/platform-guidelines.md](weixin/platform-guidelines.md):

```powershell
$date = Get-Date -Format 'yyyyMMdd'
$gitVersion = (git rev-list --count HEAD).Trim()
$env:CI_VERSION = "1.$date.$gitVersion"
$env:CI_DESC = 'release notes'
pnpm --dir app run mp:upload:test
```

This requires `conf/private.<appid>.key` and an allowlisted public IP. A successful upload exits with code `0` and prints the package table.

`mp:upload:test` builds a package connected to `https://dev.cuji-dev.cloud`; after test acceptance and explicit user permission, use `mp:upload:production` for `https://cuji-dev.cloud`. Each command rebuilds before uploading; do not run the two targets in parallel because they share `app/dist/`.

### Admin production build

```bash
cd admin
pnpm build                     # Output: admin/dist/
```

Copy `admin/dist/*` to `server/public/admin/` before deploying the server. The deploy script handles this automatically.

### Server production build

```bash
cd server
pnpm run build                 # Output: server/dist/
NODE_ENV=production node dist/main
```

### Docker deployment (production)

The server runs on Tencent Cloud Lighthouse via Docker Compose (MySQL + NestJS + nginx).

**One-click deploy from local:**
```bash
bash server/deploy.sh          # upload, build, restart
bash server/deploy.sh --seed   # first-time: also seed database
SKIP_ADMIN_BUILD=1 bash server/deploy.sh  # reuse existing server/public/admin output
```

**Infrastructure files:**
- `server/Dockerfile` — multi-stage Node 24.19.0 Alpine build (copies `public/admin/` for SPA serving); pnpm 10.34.5 is installed only in the build stage from the Microsoft package feed
- `server/docker-compose.yml` — MySQL 8.4.11 + server + nginx 1.28.1-alpine
- `server/nginx.conf` — reverse proxy to server:3000, includes `/admin` location block
- `server/deploy.sh` — builds admin, packs, uploads, builds Docker image, restarts remotely

**Docker services:**
| Service | Image | Port | Volume |
|---------|-------|------|--------|
| mysql | mysql:8.4.11 | 3306 (internal) | mysql_data |
| server | Node 24.19.0 Alpine custom build | 3000 (internal) | uploads_data |
| nginx | nginx:1.28.1-alpine | 80/443 (public) | — |

**Server management:**
```bash
bash server/deploy.sh --logs      # tail logs
bash server/deploy.sh --down      # stop services
bash server/deploy.sh --status    # service status
bash server/deploy.sh --ssh       # SSH session
```

## Ubuntu 24.04 security patching

This is an operator runbook, not an automated deployment step. Issue #121 did **not** run these commands, patch the production host, restart services, or reboot the instance. Execute only in an approved maintenance window with a named operator and rollback owner.

### 1. Approval and stop conditions

Before touching the host:

1. Re-query the host; do not rely on the point-in-time values in `docs/cloud-snapshot.md`.
2. Confirm a maintenance window, expected downtime, operator, approver, and rollback owner.
3. Confirm Tencent Cloud Lighthouse console access and enough snapshot quota.
4. Stop if the system-disk snapshot is not complete, either data backup fails validation, disk free space is below 10 GiB, `docker compose ps` is not healthy, or `unattended-upgrade --dry-run` proposes a non-security origin.
5. Treat installing `unattended-upgrades`, changing APT origins, applying non-security packages, deploying application code, restarting containers, and rebooting as separate approval gates.

### 2. Capture backups and baseline

First create a **Tencent Cloud Lighthouse system-disk snapshot** in the console. Wait for it to reach a completed/normal state and record its snapshot ID in the change ticket.

Then SSH to the host and capture an independent database dump, uploads archive, package inventory, and service baseline. These commands read production state and create files only; they do not patch or restart anything.

```bash
set -euo pipefail
cd /home/ubuntu/cuji/server

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="/home/ubuntu/maintenance-backups/$STAMP"
install -d -m 0700 "$BACKUP_DIR"

uname -a > "$BACKUP_DIR/uname.txt"
lsb_release -a > "$BACKUP_DIR/lsb-release.txt" 2>&1
df -h > "$BACKUP_DIR/df.txt"
dpkg-query -W -f='${binary:Package}\t${Version}\n' > "$BACKUP_DIR/packages.tsv"
apt-mark showmanual > "$BACKUP_DIR/manual-packages.txt"
docker version > "$BACKUP_DIR/docker-version.txt"
docker compose --env-file .env.production ps > "$BACKUP_DIR/compose-ps.txt"

docker compose --env-file .env.production exec -T mysql sh -c \
  'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers cuji' \
  | gzip -9 > "$BACKUP_DIR/mysql-cuji.sql.gz"

docker compose --env-file .env.production exec -T server \
  tar -czf - -C /app/runtime/uploads . > "$BACKUP_DIR/uploads.tar.gz"

test -s "$BACKUP_DIR/mysql-cuji.sql.gz"
test -s "$BACKUP_DIR/uploads.tar.gz"
gzip -t "$BACKUP_DIR/mysql-cuji.sql.gz"
tar -tzf "$BACKUP_DIR/uploads.tar.gz" >/dev/null
(cd "$BACKUP_DIR" && sha256sum *.gz > SHA256SUMS)
```

Copy the backup directory to encrypted, access-controlled storage outside the instance and verify `sha256sum -c SHA256SUMS` there. A backup that exists only on the host is not sufficient for host rollback.

### 3. Inventory and dry-run

Ubuntu's `unattended-upgrade` uses the configured allowed origins, normally the Ubuntu security pocket. Do not edit that policy during the same change.

```bash
set -euo pipefail
cd /home/ubuntu/cuji/server
BACKUP_DIR="/home/ubuntu/maintenance-backups/<STAMP>"

command -v unattended-upgrade >/dev/null || {
  echo "STOP: unattended-upgrades is not installed; request separate approval"
  exit 1
}

sudo apt-get update
apt list --upgradable 2>/dev/null | tee "$BACKUP_DIR/upgradable-before.txt"
apt-config dump | grep -E 'Unattended-Upgrade::Allowed-Origins|Unattended-Upgrade::Origins-Pattern' \
  | tee "$BACKUP_DIR/allowed-origins.txt"
apt-config dump | grep 'Unattended-Upgrade::Automatic-Reboot' \
  | tee "$BACKUP_DIR/automatic-reboot.txt" || true
sudo unattended-upgrade --dry-run --debug 2>&1 \
  | tee "$BACKUP_DIR/unattended-upgrade-dry-run.txt"
```

Review the dry-run package list and origins. Proceed only after the approver confirms that the set is security-only, automatic reboot is not enabled, and the backup/snapshot IDs are recorded.

### 4. Apply security updates

```bash
set -euo pipefail
BACKUP_DIR="/home/ubuntu/maintenance-backups/<STAMP>"

sudo env NEEDRESTART_MODE=l unattended-upgrade --verbose 2>&1 \
  | tee "$BACKUP_DIR/unattended-upgrade-apply.txt"

apt list --upgradable 2>/dev/null | tee "$BACKUP_DIR/upgradable-after.txt"
command -v needrestart >/dev/null \
  && sudo needrestart -r l 2>&1 | tee "$BACKUP_DIR/needrestart.txt" \
  || true
```

`NEEDRESTART_MODE=l` reports affected services without allowing `needrestart` to restart them. Obtain a separate approval before any targeted service restart; prefer the single approved reboot when kernel or core libraries also require it. Do not run `apt full-upgrade`, `apt autoremove`, deploy application code, or change Docker image tags in this maintenance change.

### 5. Verify before any reboot

```bash
cd /home/ubuntu/cuji/server

sudo systemctl --failed
docker compose --env-file .env.production ps
docker compose --env-file .env.production exec -T mysql sh -c \
  'exec mysqladmin ping -uroot -p"$MYSQL_ROOT_PASSWORD"'
curl -fsS https://cuji-dev.cloud/api/v1/dict/positions >/dev/null

if [ -f /var/run/reboot-required ]; then
  echo "REBOOT APPROVAL REQUIRED"
  cat /var/run/reboot-required.pkgs
else
  echo "No reboot required"
fi
```

Review `$BACKUP_DIR/needrestart.txt` before closure. If it reports services using replaced libraries, obtain approval to restart the exact units or use the already-approved reboot path. After targeted restarts, rerun and retain the result:

```bash
sudo needrestart -r l 2>&1 | tee "$BACKUP_DIR/needrestart-after.txt"
```

Close the maintenance window only when `needrestart` reports no stale services, `systemctl --failed` is clear, all application checks pass, and `/var/run/reboot-required` is absent. If a reboot is required, record the package list and obtain explicit reboot approval before running `sudo shutdown -r now`; then complete the post-reboot verification below.

### 6. Post-reboot verification

Wait for SSH to return, then run:

```bash
set -euo pipefail
cd /home/ubuntu/cuji/server

uptime
uname -r
sudo systemctl --failed
docker version
docker compose --env-file .env.production ps
docker compose --env-file .env.production exec -T mysql sh -c \
  'exec mysqladmin ping -uroot -p"$MYSQL_ROOT_PASSWORD"'
curl -fsS https://cuji-dev.cloud/api/v1/dict/positions >/dev/null
```

Also verify `/admin`, one authenticated API request, one uploaded image, and the WeChat Mini Program's browse/login path. Keep the snapshot and off-host backups until the agreed observation period ends.

### 7. Rollback

Stop and roll back if SSH does not return, Docker fails, any container is unhealthy, MySQL does not answer, the public API fails, or application smoke checks regress.

1. Capture failed-state logs when possible: `journalctl -b -p warning`, `docker compose --env-file .env.production ps`, and `docker compose --env-file .env.production logs --tail=300`.
2. If the host is healthy and only containers stopped, run `docker compose --env-file .env.production up -d` and repeat all checks. No application image was changed in this procedure.
3. Do not attempt ad-hoc package downgrades. With explicit rollback approval, stop the instance and restore the recorded Lighthouse system-disk snapshot, then repeat the post-reboot checks.
4. Restore MySQL or uploads only if validation proves data corruption and the system-disk rollback did not restore them. Take a failed-state backup first. Because the snapshot predates the on-host backup directory, retrieve the matching `<STAMP>` directory from the verified off-host copy into a new recovery directory before setting `BACKUP_DIR`. Database restoration is destructive:

```bash
cd /home/ubuntu/cuji/server
RECOVERY_DIR="/home/ubuntu/maintenance-recovery/<STAMP>"
install -d -m 0700 "$RECOVERY_DIR"

# Retrieve the complete off-host <STAMP> directory into $RECOVERY_DIR using
# the approved encrypted-storage client, then verify it before continuing.
test -s "$RECOVERY_DIR/mysql-cuji.sql.gz"
test -s "$RECOVERY_DIR/uploads.tar.gz"
test -s "$RECOVERY_DIR/SHA256SUMS"
(cd "$RECOVERY_DIR" && sha256sum -c SHA256SUMS)
BACKUP_DIR="$RECOVERY_DIR"

docker compose --env-file .env.production stop server
gzip -dc "$BACKUP_DIR/mysql-cuji.sql.gz" \
  | docker compose --env-file .env.production exec -T mysql sh -c \
    'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" cuji'
```

Keep the server stopped while restoring `uploads.tar.gz` into the `uploads_data` volume under an approved recovery procedure; preserve the failed volume until validation completes. After all selected database/uploads restoration is complete, restart the application:

```bash
docker compose --env-file .env.production up -d server
docker compose --env-file .env.production ps
```

Re-run the database, API, admin, upload, and mini-program checks before reopening traffic.

### Production checklist

- [ ] 本次提交已通过测试服验证并记录结果，且用户已明确许可本次正式服更新
- [ ] Set `TARO_APP_SERVER_URL` + `TARO_APP_SERVER_API_PATH` in `app/.env.production` to the production backend URL
- [ ] Set `ALLOWED_ORIGINS` to restrict CORS to your domain
- [ ] Ensure `JWT_SECRET` and `ENCRYPTION_KEY` are strong random values (not defaults)
- [ ] Run `pnpm run db:migrate:prod` on the production database
- [ ] Verify uploads directory exists and is writable at `UPLOAD_DIR` path
- [ ] Confirm rate limiting (`100 req / 60s`) is appropriate for expected traffic
- [ ] Ensure `server/.env.production` exists on remote with real secrets
- [ ] Run `bash server/deploy.sh --seed` on first deployment

## Logging and monitoring

### Structured logging (pino)

The server logs via [`nestjs-pino`](https://github.com/iamolegga/nestjs-pino) (configured in `server/src/common/logger/logger.config.ts`).

- **Format:** JSON in production (`NODE_ENV=production`), pretty-printed single-line in development. JSON logs are queryable by any log aggregator (e.g. `cat app.log | jq 'select(.level >= 50)'`).
- **Per-request fields:** every request log carries timestamp, level, HTTP method/url, response status code, response time, and a correlation id (`req.id`).
- **Correlation id:** each request gets an `X-Request-ID`. If the caller sends the header it is reused; otherwise one is generated. The id is echoed back on the response header and attached to any error reported to Sentry, so a client-visible request id maps directly to server logs and Sentry events.
- **Level:** set `LOG_LEVEL` (`error`/`warn`/`info`/`debug`/`trace`). Defaults to `info` in production, `debug` otherwise.
- **Redaction:** `authorization`, `cookie`, and `set-cookie` headers are redacted from logs.

### Error tracking (Sentry)

Unhandled exceptions and the global `AllExceptionsFilter` (`server/src/common/filters/all-exceptions.filter.ts`) report 5xx failures to [Sentry](https://sentry.io) (`server/src/common/sentry/sentry.ts`), tagged with the request correlation id.

- Set `SENTRY_DSN` to enable. Leaving it empty disables Sentry gracefully — no init, no network traffic, no startup error. The bootstrap log line `Sentry error tracking: enabled|disabled` confirms the state.
- Optional: `SENTRY_ENVIRONMENT` (defaults to `NODE_ENV`) and `SENTRY_TRACES_SAMPLE_RATE` (0–1, default `0`).
- **Verify:** force a 500 (e.g. an endpoint that throws) and confirm the event appears in Sentry with the matching `request_id` tag and the same id in the server logs / `X-Request-ID` response header.

### Alert rules (configure in Sentry)

Set these alerts in the Sentry project (Alerts → Create Alert):

| Alert | Condition | Action |
|-------|-----------|--------|
| Error rate spike | Number of errors > 50 in 5 minutes (tune to traffic) | Notify on-call |
| New issue | A new (unseen) issue is created | Notify on-call |
| p99 latency | Transaction p99 duration > 1s over 10 minutes (requires `SENTRY_TRACES_SAMPLE_RATE > 0`) | Notify on-call |

## Common issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| `401` on all requests after restart | JWT secret changed or token expired | Re-login on the app; verify `JWT_SECRET` matches |
| Prisma `P1001` connection refused | MySQL not running or wrong `DATABASE_URL` | Check MySQL service; verify connection string |
| `pnpm run dev:weapp` CSS order warnings | Webpack chunk ordering — bundler noise | Ignore unless behavior regresses |
| Upload returns 413 | Nginx rejected the request body | Check the active `client_max_body_size` (15M in the template) and the size of the selected file. The API separately rejects files above `UPLOAD_MAX_SIZE` (10 MiB by default) with HTTP 400. |
| Deploy upload appears stuck | Network path to the cloud server is unstable | Enable VPN and retry; deploy uses `rsync` over SSH by default, then verify with `bash server/deploy.sh --status` |
| Chat messages not arriving live | WebSocket disconnected or token missing | App reconnects automatically with backoff; verify `/ws/chat?token=<jwt>` is reachable and the nginx `/ws` proxy is configured |
| Mini-program white screen | Page not registered in `app.config.ts` | Add the page path to the pages array |
| `db:migrate` fails with "shadow database" | MySQL user lacks `CREATE DATABASE` privilege | Grant the privilege or use a separate shadow DB URL |

## Related docs

- [deploy.md](deploy.md) — full deployment guide (Docker, HTTPS, mini program upload)
- [setup.md](setup.md) — first-time local setup
- [architecture.md](architecture.md) — system boundaries
- [api.md](api.md) — endpoint surface
- [testing.md](testing.md) — validation commands
