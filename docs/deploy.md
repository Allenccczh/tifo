# Deployment Guide

TiFo deployment has two parts: the **server** (NestJS API + MySQL) runs on Tencent Cloud via Docker Compose, and the **mini program** (Taro app) is uploaded through WeChat DevTools.

## Environments and release policy

2026-11-02 用户确认并已完成：测试环境迁到正式环境所在物理服务器，按目录、Compose 项目、数据库实例和上传卷隔离。旧测试机 `82.156.31.97` 已无法连接，不再作为部署目标。发布仍先测试，经用户明确许可后再更新正式应用。

### 当前配置（已在线核验）

| 配置 | 正式环境 | 测试环境 |
|------|----------|----------|
| 服务器 / SSH | `49.233.75.47`，`ubuntu`，端口 `22` | 同一台服务器 |
| 域名 / Origin | `https://cuji-dev.cloud` | `https://dev.cuji-dev.cloud` |
| API | `https://cuji-dev.cloud/api/v1` | `https://dev.cuji-dev.cloud/api/v1` |
| 管理后台 | `https://cuji-dev.cloud/admin/` | `https://dev.cuji-dev.cloud/admin/` |
| 聊天 WebSocket | `wss://cuji-dev.cloud/ws/chat` | `wss://dev.cuji-dev.cloud/ws/chat` |
| 上传文件 Origin | `https://cuji-dev.cloud/uploads/` | `https://dev.cuji-dev.cloud/uploads/` |
| 部署目录 | `/home/ubuntu/cuji/server` | `/home/ubuntu/cuji-test/server` |
| 服务端环境文件 | `.env.production` | `.env.test` |
| Compose 项目 | `server` | `tifo_test` |
| API 容器 / 镜像标签 | `server-server-1` / `server-server` | `tifo_test-test-api-1` / `tifo-test-api:current` |
| MySQL 容器 | `server-mysql-1` | `tifo_test-test-db-1` |
| MySQL 地址（各自容器内） | `mysql:3306/cuji` | `test-db:3306/cuji` |
| MySQL 数据卷 | `server_mysql_data` | `tifo_test_mysql_data` |
| 上传文件卷 | `server_uploads_data` | `tifo_test_uploads_data`（显式 external 卷） |
| 应用 / 数据库网络 | `server_default` | `tifo_test_default` |
| 小程序配置 | `app/.env.production` | `app/.env.test` |
| 小程序上传 | `pnpm --dir app run mp:upload:production` | `pnpm --dir app run mp:upload:test` |

本地 SSH 私钥：`conf/sshkey_cuji_beijing.pem`。两套服务端环境文件权限均为 `600`，密码和密钥不记录在文档中。测试数据库密码、MySQL root 密码、JWT 签名密钥均单独生成；测试 token 已验证会被正式 API 拒绝（401）。

测试库由 2026-11-02 23:01（北京时间）正式库一致性快照初始化，上传文件另行复制；这不是持续同步。复制后两侧各有 18 个用户、14 个球员档案、3 个球队档案、18 条消息、38 条文件记录。已有账号及密码随快照复制，后续两侧独立修改。为读取复制的加密字段，测试环境沿用正式数据的 `ENCRYPTION_KEY`；微信 / 腾讯云服务身份也沿用正式配置，因此外部服务配额仍共享。

测试环境初始应用与正式环境相同（`1.20261020.0652.0`，镜像 ID `sha256:c0bdeaf6cb9cf8960d9a8fe3a8c967ffb57e632883df95fd3f23716b16ca1ea9`），未发布本地分支上的业务改动。测试 API 和 MySQL 各限制 768 MiB 内存、0.75 CPU。

### 入口、证书和续期

- 公网 `80/443` 共用现有 `server-nginx-1`，按域名分流；API / MySQL 不映射公网端口。正式 API / MySQL / Nginx 容器均未重启，入口只做 Nginx 平滑 reload。
- 正式入口：`/home/ubuntu/cuji/server/nginx.conf`。测试 HTTPS 配置源：`/home/ubuntu/cuji-test/server/nginx.conf`，加载副本：`/home/ubuntu/cuji/server/ssl/dev-https.conf`。
- 正式目录新增 `docker-compose.override.yml`，让 Nginx 同时加入 `tifo_test_ingress` 外部网络；只有测试 API 和公共 Nginx 加入，测试 MySQL 留在测试私有网络。测试上游别名为 `tifo-test-api:3000`。
- 测试上游通过 Docker DNS 动态解析，测试 API 重建后无需重启公共 Nginx；测试 API 不在线也不会阻止正式入口启动。
- 测试证书源：`/home/ubuntu/cuji-test/letsencrypt/live/dev.cuji-dev.cloud/`；部署副本位于两侧 `server/ssl/dev.cuji-dev.cloud_bundle.pem` 和 `dev.cuji-dev.cloud.key`。测试证书到期日 `2027-01-31`，正式证书到期日 `2027-01-11`。
- 测试证书使用 [Certbot webroot](https://eff-certbot.readthedocs.io/en/stable/using.html#webroot)，验证目录为 `/home/ubuntu/cuji/server/ssl/acme`，无需释放公共 80 端口。证书目录权限 `711` 允许 Nginx worker 访问挑战文件，私钥权限仍为 `600`。
- 测试证书自动续期：`tifo-test-cert-renew.timer`，每天北京时间 04:00 后随机一小时内执行；脚本 `/usr/local/sbin/tifo-test-cert-renew`，换证后同步副本并校验、平滑 reload Nginx。此任务只管理测试证书，正式证书仍按腾讯云流程续期。
- 已执行 `--dry-run --no-random-sleep-on-renew` 模拟续期并通过，定时器状态为 enabled / active。

同机隔离仍共享主机、磁盘和公共入口；正式部署必须保留新增 Compose override、测试域名配置、证书及 ACME 目录。不要删除或整目录替换正式部署目录。

### 当前运维命令（SSH 后执行）

`server/deploy.sh` 已指向当前服务器，但尚未适配同机双环境，且会删除远端目录。**目前禁止直接运行该脚本及其子命令**；下文旧的一键部署示例不适用于当前同机双环境。修改脚本须另走代码 PR。

```bash
# 测试：状态 / 日志 / 只重启 API
cd /home/ubuntu/cuji-test/server
docker compose --env-file .env.test ps
docker compose --env-file .env.test logs --tail=100 test-api
docker compose --env-file .env.test restart test-api

# 测试：将目标版本源码和后台产物更新到测试目录后构建和发布
# 保留本目录的 docker-compose.yml、.env.test 和 ssl/，勿用仓库配置覆盖。
docker compose --env-file .env.test build test-api
docker compose --env-file .env.test up -d test-api

# 正式：只读状态 / 日志；更新正式应用仍须获得本次发布的明确许可
cd /home/ubuntu/cuji/server
docker compose --env-file .env.production ps
docker compose --env-file .env.production logs --tail=100 server

# 测试证书：任务状态 / 无随机等待的模拟续期
systemctl list-timers tifo-test-cert-renew.timer
sudo /usr/local/sbin/tifo-test-cert-renew --dry-run --no-random-sleep-on-renew
```

上线经纪发现页评分时，在迁移完成后运行 `docker compose --env-file .env.test exec -T test-api node dist/src/scripts/backfill-profile-scores.js --agents-only` 回填经纪资料。核对排序和管理后台认证后再上传测试开发包。

上线球队档案新评分时，在迁移完成后运行 `docker compose --env-file .env.test exec -T test-api node dist/src/scripts/backfill-profile-scores.js --teams-only`，按新权重重算已有球队档案，再验证发现页排序。

不要对任一环境使用 `docker compose down -v` 或运行全局 prune；测试库初始化后也无需再运行 seed。

### 迁移验证与备份

- 两域名的 HTTPS 健康接口、位置字典和后台均返回 200；测试账号密码登录、认证资料读取、聊天 WebSocket 通过。
- 测试数据库写入探针在正式库不可见；测试上传文件在测试域名可访问、正式域名返回 404。探针已清理。
- 数据库 / 上传快照和迁移前正式 Nginx / Compose / 容器元数据：`/home/ubuntu/cuji-test/migration-20261102T150153Z/`（受限目录，未提交仓库）。
- 验证记录：`/home/ubuntu/cuji-test/migration-verification.json`。浏览器会话不可用，本次通过实际 HTTPS / WebSocket 请求完成验证；微信真机未验证。
- 回退入口：从上述快照恢复正式 `nginx.conf`（原文件就地写入以保持 bind mount），执行 `nginx -t` 后 reload；停止测试 Compose，移除新增 override 的测试网络连接。旧测试机恢复可用后，方可将测试 DNS 改回旧地址。正式数据库及上传卷没有被本次操作改写。

经纪职位和投递的 `team_id` 可以为空。启用经纪后，应用回退应使用已支持该数据库结构的镜像。上线前保留数据库快照和已通过兼容验证的镜像。

### 发布顺序（强制）

1. 开发完成后，按改动范围执行单元测试、H5 功能验证和微信构建，再部署到 `/home/ubuntu/cuji-test/server` 验证。
2. 记录测试提交、步骤与结果；测试通过后等待用户对本次正式发布的明确许可。
3. 获得许可后再更新 `/home/ubuntu/cuji/server`，保留公共入口的测试域名配置，执行正式健康检查与必要回归。开发、修复、合并或测试通过均不代表正式应用发布授权。

## Prerequisites

- Tencent Cloud Lighthouse server for the selected environment (test and production: `49.233.75.47`, isolated deployment directories)
- SSH key at `conf/sshkey_cuji_beijing.pem`
- Docker and Docker Compose installed on the server
- HTTPS domain for the selected environment (production: `cuji-dev.cloud` → `49.233.75.47`; test: `dev.cuji-dev.cloud` → `49.233.75.47`)
- WeChat Mini Program AppID and AppSecret

## Server deployment

### Infrastructure

Docker Compose runs three services:

| Service | Image | Port | Volume |
|---------|-------|------|--------|
| mysql | mysql:8.4.11 | 3306 (internal) | `mysql_data` — database files |
| server | Node 24.19.0 Alpine custom build | 3000 (internal) | `uploads_data` — uploaded images |
| nginx | nginx:1.28.1-alpine | 80, 443 (public) | `ssl/` — TLS certificates |

Key files in `server/`:

| File | Purpose |
|------|---------|
| `Dockerfile` | Multi-stage Node 24.19.0 Alpine build; pnpm is build-stage only |
| `docker-compose.yml` | Service orchestration |
| `nginx.conf` | Reverse proxy `/api/v1` and `/uploads` to NestJS |
| `deploy.sh` | One-click deploy script (pack, upload, build, restart) |
| `.env.production` | Production secrets (not committed) |

### One-click deploy

After checking the actual deployment target and satisfying the [release policy](#environments-and-release-policy), run from your local machine (repo root or `server/` directory):

```bash
bash server/deploy.sh              # upload, build, restart
bash server/deploy.sh --seed       # first-time: also seed database
SKIP_ADMIN_BUILD=1 bash server/deploy.sh  # reuse existing server/public/admin output
```

The script:
1. Packs `server/` (excluding node_modules, dist, runtime)
2. Uploads the tarball to the server via `rsync` over SSH (falls back to `scp` if `rsync` is unavailable)
3. Extracts on server (preserves `.env.production`)
4. Builds the Docker image
5. Starts services with `docker compose up -d`
6. Health-checks the API
7. Seeds the database (if `--seed` flag)

### Server management

```bash
bash server/deploy.sh --status    # service status
bash server/deploy.sh --logs      # tail logs
bash server/deploy.sh --down      # stop services
bash server/deploy.sh --ssh       # open SSH session
```

If upload appears stuck, enable the VPN and retry. The deploy script uses `rsync` by default, which is more reliable than raw `scp` for this server connection.

### First-time server setup

1. Ensure Docker is installed on the server:

```bash
bash server/deploy.sh --ssh
curl -fsSL https://get.docker.com | sh
sudo systemctl enable docker && sudo systemctl start docker
```

2. Create `.env.production` on the server:

```bash
bash server/deploy.sh --ssh
cd /home/ubuntu/cuji/server
cp .env.example .env.production
nano .env.production    # fill in all secrets
```

Required variables:

| Variable | Description |
|----------|-------------|
| `MYSQL_ROOT_PASSWORD` | MySQL root password |
| `MYSQL_USER` | App database user (default: `cuji_user`) |
| `MYSQL_PASSWORD` | App database password |
| `JWT_SECRET` | Strong random string for JWT signing |
| `WECHAT_APPID` | WeChat Mini Program AppID |
| `WECHAT_SECRET` | WeChat Mini Program AppSecret |
| `TENCENTCLOUD_SECRET_ID` | Tencent Cloud CAM sub-user SecretId for FaceID |
| `TENCENTCLOUD_SECRET_KEY` | Matching SecretKey; never expose to the app |
| `ENCRYPTION_KEY` | 32-byte hex string for AES-256 encryption |
| `ADMIN_PHONE` | Phone number for the seed admin user |
| `ALLOWED_ORIGINS` | CORS whitelist (e.g. `https://your-domain.com`) |

3. Deploy with seed:

```bash
bash server/deploy.sh --seed
```

### Database backup

```bash
bash server/deploy.sh --ssh
cd /home/ubuntu/cuji/server
docker compose --env-file .env.production exec -T mysql sh -c \
  'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers cuji' \
  | gzip -9 > backup_$(date +%Y%m%d).sql.gz
```

For host security patching, including the required system snapshot, uploads backup, reboot gate, verification, and rollback procedure, follow [runbook.md](runbook.md#ubuntu-2404-security-patching).

## Mini program deployment

Follow the [test-first release policy](#environments-and-release-policy). Use the test API for development-package validation; update the production API only after test acceptance and explicit user permission, and ensure production packages use the production domain. Within each environment: deploy the API, build the mini program, create a real-device preview, test login, then upload the development package.

### 1. Select the server connection

Choose the server at build time; both targets use `NODE_ENV=production` for optimized mini-program packages:

| 连接目标 | 配置文件 | 仅构建（仓库根目录） | 构建并上传开发包（仓库根目录） |
|----------|----------|-----------------------|--------------------------------|
| 测试服 `https://dev.cuji-dev.cloud` | `app/.env.test` | `pnpm --dir app run build:weapp:test` | `pnpm --dir app run mp:upload:test` |
| 正式服 `https://cuji-dev.cloud` | `app/.env.production` | `pnpm --dir app run build:weapp:production` | `pnpm --dir app run mp:upload:production` |

`mp:upload` 和 `mp:preview` 默认连接测试服；`build:weapp` 保留正式服构建默认值。上传命令先为所选环境重新构建，再上传同一个 `app/dist/`，构建失败则停止。两种包共用输出目录，不并行构建或上传；`node app/scripts/upload.js upload` 仅上传现有产物，不负责选择或切换环境。

`TIFO_SERVER_ENV=test|production` selects the connection independently of `NODE_ENV`; the selected `.env` file overrides the shared `app/.env`. API, file origin and WebSocket derive from the selected server origin; each target file also sets the matching admin URL. Build logs print `[build] server=... url=...`; confirm the target before uploading. Both URLs use HTTPS.

#### 按版本动态切换审核服与正式服（`client-config`）

正式构建（`app/.env.production`）配置了 `TARO_APP_CLIENT_CONFIG_URL=https://cuji-dev.cloud/client-config` 与白名单 `TARO_APP_ALLOWED_SERVER_URLS=https://cuji-dev.cloud,https://dev.cuji-dev.cloud`。小程序冷启动时会按构建内嵌的产品版本号 `PRODUCT_VERSION` 请求：

```text
https://cuji-dev.cloud/client-config/config-<PRODUCT_VERSION>.json
```

该路径由正式入口 `server-nginx-1` 直接托管宿主机 `/home/ubuntu/cuji/server/client-config/`（`Cache-Control: no-store`，不依赖正式 API 容器重启）。文件不存在（404）、请求超时（2.5s）或域名不在白名单内时，客户端静默回退到默认正式服 `https://cuji-dev.cloud`；切换目标域名后客户端会自动清理来自另一环境的本地登录态。

**大版本不兼容升级标准发布顺序（严格遵守）：**
1. 微信公众平台「开发设置 → 服务器域名」中同时配置 `cuji-dev.cloud` 与 `dev.cuji-dev.cloud` 的 `request` / `socket` / `uploadFile` / `downloadFile` 合法域名，并确保测试服无占位测试数据。
2. 在 `/home/ubuntu/cuji/server/client-config/config-<新版本>.json` 写入 `{"serverUrl":"https://dev.cuji-dev.cloud"}`（注意 `<新版本>` 须与 `mp:upload:production` 递增后的 `PRODUCT_VERSION` 一致）。
3. 执行 `pnpm --dir app run mp:upload:production` 上传并提交微信审核（提审期间新包连测试服，线上老客户端继续连老正式服互不干扰）。
4. 审核通过后**先不要点发布**：先备份并升级正式服 API（含迁移与必要评分回填），确认正式服健康。
5. 将 `/home/ubuntu/cuji/server/client-config/config-<新版本>.json` 改为 `{"serverUrl":"https://cuji-dev.cloud"}`（或删除该文件），通过 `curl -I` 确认生效。
6. 最后在微信公众平台点击「全量发布」。

测试服构建（`app/.env.test`）与 H5 不启用远程版本路由，始终直连构建期指定的地址。

### 2. Deploy the API

From the repository root:

```bash
bash server/deploy.sh
```

Continue only after the script reports `API is healthy (HTTP 200)`.

On Windows, the script must use LF line endings. If WSL reports `$'\r'`, run a temporary normalized copy:

```bash
bash -lc "tr -d '\r' < server/deploy.sh > server/.deploy-run.sh && chmod +x server/.deploy-run.sh && trap 'rm -f server/.deploy-run.sh' EXIT && bash server/.deploy-run.sh"
```

### 3. Build the mini program

Use Windows Node 24 LTS. Node 25 may crash Taro/Webpack with exit code `0xC0000005`; WSL cannot reuse the Windows SWC bindings.

```powershell
pnpm --dir app run build:weapp:test
```

If the machine's default Node is not 24:

```powershell
$env:TIFO_SERVER_ENV = 'test' # production only for an approved production-server package
pnpm --dir app run version:stamp
Push-Location app
npx --yes node@24.14.1 node_modules\@tarojs\cli\bin\taro build --type weapp
Pop-Location
```

The output is `app/dist/`.

### 4. Create a real-device preview

`app/project.config.json` points `miniprogramRoot` to `dist/`, so pass the `app/` directory to WeChat DevTools, not `app/dist/`.

```powershell
$cli = "${env:ProgramFiles(x86)}\Tencent\微信web开发者工具\cli.bat"
$project = (Resolve-Path app).Path
& $cli preview `
  --project $project `
  --qr-format image `
  --qr-output (Join-Path $project 'preview-qr.png')
```

The command uploads a temporary preview for the AppID in `app/project.config.json` and writes `app/preview-qr.png`. Only developers and experience members can scan it; preview does not publish a release.

### 5. Run the real-device login check

1. Scan `app/preview-qr.png` in WeChat.
2. Open **我的** and tap **手机号一键登录**.
3. Accept the phone-number authorization.
4. Confirm an existing account logs in and a new account opens role selection.
5. If login fails, run `bash server/deploy.sh --logs` and inspect the WeChat `code2session` or phone-code exchange error.

Observed real-device flow: after selecting a phone number, WeChat may ask for an SMS verification code. The SMS is sent and verified by WeChat; TiFo does not send or validate it. The app receives the final one-time `phoneCode` only.

### 6. Upload and release

Upload with the WeChat-provided `miniprogram-ci` path. The canonical rules, including key placement and IP allowlisting, are in [weixin/platform-guidelines.md](weixin/platform-guidelines.md).

```powershell
$date = Get-Date -Format 'yyyyMMdd'
$gitVersion = (git rev-list --count HEAD).Trim()
$env:CI_VERSION = "1.$date.$gitVersion"
$env:CI_DESC = 'release notes'
pnpm --dir app run mp:upload:test
```

The version format is `1.<yyyyMMdd>.<git rev-list --count HEAD>`. `miniprogram-ci` requires `conf/private.<appid>.key` and an allowlisted public IP. On success it prints a per-subpackage size table; check that the packages you expect are listed.

The command above builds and uploads a test-server development package. Use `mp:upload:production` for a production-server package only after test acceptance and explicit user permission.

A successful development-package upload completes the automated publishing task; report the uploaded version and CI robot number. Experience-version setup and verification, review submission, and release in [WeChat MP Admin](https://mp.weixin.qq.com/) are subsequent manual steps, so no MP Admin browser connection is required for this upload.

Or do it by hand: open WeChat DevTools, import `app/`, click **Upload**.

For a build-only check:

```bash
cd app
pnpm run build:weapp
```

## HTTPS setup

Domain `cuji-dev.cloud` with Let's Encrypt SSL certificate. Nginx handles TLS termination.

| Item | Value |
|------|-------|
| Domain | `cuji-dev.cloud` |
| SSL provider | Tencent Cloud SSL (domain validation) |
| Certificate | `server/ssl/cuji-dev.cloud_bundle.pem` |
| Local private key | `conf/ssl/cuji-dev.cloud.key` |
| Firewall | TCP 443 open on Tencent Cloud Lighthouse |
| ICP filing | Required for domain access on mainland China servers |

Nginx listens on port 80 (redirects to HTTPS) and 443 (SSL). See `server/nginx.conf` and `server/docker-compose.yml`.

### Renewing the certificate

Download a new certificate from Tencent Cloud SSL console, then replace the files locally:

Place the public bundle in `server/ssl/` and the private key in `conf/ssl/`, then follow [the TLS renewal procedure](../server/ssl/AGENTS.md#uploading-a-renewed-certificate).

Nginx references these files via `server/nginx.conf`. The docker-compose volume mounts `server/ssl/` read-only into the nginx container at `/etc/nginx/ssl/`.

### WeChat MP domain whitelist

1. Log in to [mp.weixin.qq.com](https://mp.weixin.qq.com/)
2. Go to **Development** -> **Development Settings** -> **Server Domain**
3. Add `https://cuji-dev.cloud` to:
   - **request valid domain** (for API calls)
   - **downloadFile valid domain** (for canvas image rendering via `Taro.getImageInfo()` in player poster photos)

## Production checklist

- [ ] The exact release commit passed test-server validation, with results recorded
- [ ] The user explicitly permitted this production update after reviewing the test results
- [ ] Actual deployment target is `49.233.75.47`; production builds use `https://cuji-dev.cloud`
- [ ] `.env.production` on server has strong random values for `JWT_SECRET` and `ENCRYPTION_KEY`
- [ ] `ALLOWED_ORIGINS` is set to restrict CORS
- [ ] HTTPS configured with valid SSL certificate
- [ ] Domain `https://cuji-dev.cloud` added to WeChat MP Admin **request valid domain** (API calls)
- [ ] Domain `https://cuji-dev.cloud` added to WeChat MP Admin **downloadFile valid domain** (poster photos via `Taro.getImageInfo()`)
- [ ] `TARO_APP_SERVER_URL` (+ `TARO_APP_SERVER_API_PATH`) in `app/.env.production` uses the HTTPS domain URL
- [ ] `bash server/deploy.sh --status` shows all services healthy
- [ ] Database backups are scheduled
- [ ] First deploy used `--seed` to initialize dictionary data

## Related docs

- [runbook.md](runbook.md) -- operational procedures, secret rotation, common issues
- [setup.md](setup.md) -- local development setup
- [architecture.md](architecture.md) -- system boundaries

## 服务号审核提醒

服务端默认关闭真实发送。请按[独立服务号配置与验收顺序](weixin/review-notifications.md)核对环境、模板、回调与测试账号名单。
