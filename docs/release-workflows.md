# TiFo 三套环境的预览与发布流程

日常开发先在本地 H5 验证。需要在微信真机验收时，先部署测试 API，再上传连接测试服的微信开发包。测试通过且用户明确许可本次正式发布后，才更新正式 API，并上传连接正式服的候选版本供微信审核和发布。

| 流程 | 用户打开的入口 | 客户端连接的 API | 完成标准 |
| --- | --- | --- | --- |
| 本地服务器 · 本地网页预览 | 浏览器 `http://localhost:10086` | H5 代理到 `http://localhost:3000/api/v1` | 网页加载，账号密码登录和改动功能通过 |
| 测试服服务器 · 微信开发包 | 微信开发版本或人工设置的体验版 | `https://dev.cuji-dev.cloud/api/v1` | 测试 API 健康，真机验收通过，开发包上传成功 |
| 正式服服务器 · 微信正式包 | 微信小程序线上版本 | `https://cuji-dev.cloud/api/v1` | 正式 API 健康，微信审核通过并人工发布，线上回归通过 |

**服务器部署和微信版本状态是两件事。** 部署服务器会更新该域名提供的 API。两个上传命令都会向同一个 AppID 上传微信开发版本，连接的后端域名在构建时写入包内。测试包设为体验版后仍连测试服。正式候选包经审核并由发布人员点击「发布」后，才成为用户可打开的线上版本。单独更新正式 API 时，已有线上小程序也会访问更新后的接口，因此正式 API 要兼容当前线上包。[微信平台规范](weixin/platform-guidelines.md) · [小程序协同工作和发布](https://developer.cloud.tencent.com/article/2241022?policyId=1003)

## 1. 本地服务器 · 本地网页预览

```mermaid
flowchart TD
    L1["启动本机 MySQL · 3306"] --> L2["启动 NestJS API · 3000"]
    L2 --> L3{"API 和数据库健康？"}
    L3 -->|是| L4["启动 Taro H5 · 10086"]
    L3 -->|否| L5["检查本地 MySQL、环境配置和迁移"]
    L5 --> L2
    L4 --> L6["浏览器打开 localhost:10086"]
    L6 --> L7["账号密码登录并验证功能"]
```

1. **准备本地数据库。** 首次使用时打开 Docker Desktop，在仓库根目录运行 `.\setup.ps1`。如果脚本首次运行只创建了 `server/.env`，填写本地配置并确认 `DATABASE_URL` 指向 `localhost:3306` 后再次运行，完成依赖安装、迁移和测试账号初始化。日常使用时，若已有 `cuji-mysql` 容器且处于停止状态，执行 `docker start cuji-mysql`。[本地环境搭建](setup.md#workspace-bootstrap)
2. **分别启动后端和页面。** 在仓库根目录打开两个终端，已有对应进程时直接复用。

   ```powershell
   # 终端 1：NestJS API
   pnpm --dir server run start:dev
   ```

   ```powershell
   # 终端 2：Taro H5
   pnpm --dir app run dev:h5
   ```

3. **在浏览器验收。** 先访问 `http://localhost:3000/api/v1/health`，确认响应中的 `data.status` 和 `data.database.status` 均为 `healthy`。再打开 `http://localhost:10086`，在「我的」用本地测试账号的手机号和密码登录，验证本次改动。H5 把 `/api/v1`、`/uploads`、`/static` 和 `/ws/chat` 转发到本机 `3000`。微信手机号授权等原生能力在测试服用真机验证。[H5 代理配置](../app/config/dev.ts)

## 云端部署与微信上传的共同准备

- **选定环境和提交。** 测试服与正式服共用主机 `49.233.75.47` 和公共 Nginx，部署目录、Compose 项目、MySQL 和上传卷各自独立。核对本次 Git 提交、目标域名、证书、目录和环境文件。旧 `server/deploy.sh` 会替换远端目录，当前禁用。 [同机双环境部署说明](deploy.md#environments-and-release-policy)
- **准备服务端构建材料。** 将目标提交的 `server/` 构建所需文件同步到指定环境目录。把仓库的 `scripts/generate-version.js` 放入该构建目录的 `.deploy-scripts/`。本次包含后台改动时，运行 `pnpm --dir admin run build`，将 `admin/dist/` 产物放入目标目录的 `public/admin/`。保留目标机器上的环境文件、Compose 配置及其覆盖文件、Nginx 配置、证书和数据卷。 [服务端 Dockerfile](../server/Dockerfile)
- **准备微信上传。** 上传前确认工作区干净，`conf/private.<appid>.key` 对应构建产物中的 AppID，当前公网 IP 已加入微信「小程序代码上传」白名单。在微信开发设置里核对目标环境的合法域名，覆盖请求、上传、下载和聊天 WebSocket 实际使用的地址。两种包共用 `app/dist/`，按顺序构建和上传。 [微信平台规范](weixin/platform-guidelines.md#小程序代码上传)

每次上传前，在仓库根目录用同一个 PowerShell 终端设置微信 CI 版本号，再执行所选环境的上传命令。`CI_ROBOT` 未设置时使用机器人 `1`。

```powershell
if (git status --porcelain) { throw '请先整理工作区，使包体对应确定的 Git 提交' }
$date = Get-Date -Format 'yyyyMMdd'
$gitVersion = (git rev-list --count HEAD).Trim()
$env:CI_VERSION = "1.$date.$gitVersion"
$env:CI_DESC = '填写本次上传说明'
```

## 2. 测试服服务器 · 微信开发包

```mermaid
flowchart TD
    T1["单测、H5 功能验证和微信构建"] --> T2["部署测试 API · dev.cuji-dev.cloud"]
    T2 --> T3{"API 和数据库健康？"}
    T3 -->|是| T4["构建测试包并生成真机预览码"]
    T3 -->|否| T5["查看 test-api 日志并修复"]
    T5 --> T2
    T4 --> T6{"真机验收通过？"}
    T6 -->|否| T7["修复后用新提交重新验证"]
    T7 --> T1
    T6 -->|是| T8["上传测试开发包并记录版本和机器人"]
    T8 -.-> T9["如需分发，由发布人员设为体验版"]
```

1. **部署测试 API。** 按改动范围通过本地验证后，准备同一提交的构建材料。SSH 登录 `ubuntu@49.233.75.47`，在测试目录更新 `test-api`，检查容器状态和 HTTPS 健康响应。

   ```bash
   cd /home/ubuntu/cuji-test/server &&
   docker compose --env-file .env.test build test-api &&
   docker compose --env-file .env.test up -d test-api &&
   docker compose --env-file .env.test ps &&
   curl -fsS https://dev.cuji-dev.cloud/api/v1/health
   ```

2. **真机验证。** 检查健康响应的 `data.status` 和 `data.database.status` 都为 `healthy`。必要时用 `docker compose --env-file .env.test logs --tail=100 test-api` 排查。在仓库根目录运行 `pnpm --dir app run mp:preview`，核对构建日志显示 `server=test` 和测试域名，扫描生成的 `app/preview-qr.png`，验证微信登录、改动流程及涉及的图片或聊天功能。
3. **上传开发包。** 在已设置 CI 版本号的终端执行 `pnpm --dir app run mp:upload:test`。脚本重新读取 `app/.env.test` 构建并上传。确认退出码为 `0`，日志有 `[upload] version=... robot=...` 和完整 `subPackageInfo`。记录 Git 提交、验证结果、微信 CI 版本和机器人编号。如需发给体验成员，由发布人员在微信公众平台选中该测试开发版本，设为体验版并发体验码。 [微信上传验收标准](weixin/platform-guidelines.md#小程序代码上传)

## 3. 正式服服务器 · 微信正式包

```mermaid
flowchart TD
    P1["同一提交已通过测试服和真机验收"] --> P2{"用户明确许可本次正式发布？"}
    P2 -->|等待许可| P3["保留测试验收记录，等待确认"]
    P2 -->|已许可| P4["部署正式 API · cuji-dev.cloud"]
    P4 --> P5{"API、数据库及现有线上包回归通过？"}
    P5 -->|否| P6["暂停发布，排查或按相容方案回退"]
    P5 -->|是| P7["真机确认正式候选包，上传为开发版本"]
    P7 --> P8["发布人员选中正式候选版本并送审"]
    P8 --> P9{"微信审核通过？"}
    P9 -->|通过| P10["人工发布并验证线上版本和关键功能"]
    P9 -->|驳回| P11["按审核意见处理，代码变更重新走测试流程"]
```

1. **取得许可并更新正式 API。** 核对本次发布的测试提交与验收记录，取得用户对本次正式发布的明确许可。保留可回退的现网镜像和所需备份，确认涉及迁移时旧客户端和回退镜像仍能使用新结构。SSH 登录同一主机，在正式目录只更新 API 服务 `server`。其 Compose 启动命令会先执行 `prisma migrate deploy`，成功后再启动 NestJS。 [正式发布顺序](deploy.md#environments-and-release-policy) · [正式服务启动配置](../server/docker-compose.yml)

   ```bash
   cd /home/ubuntu/cuji/server &&
   docker compose --env-file .env.production build server &&
   docker compose --env-file .env.production up -d --no-deps server &&
   docker compose --env-file .env.production ps &&
   curl -fsS https://cuji-dev.cloud/api/v1/health
   ```

2. **确认正式环境及候选包。** 检查健康响应的 `data.status` 和 `data.database.status` 都为 `healthy`，确认当前线上小程序的关键功能仍可用。必要时用 `docker compose --env-file .env.production logs --tail=100 server` 排查。在仓库根目录运行 `pnpm --dir app run build:weapp:production`，核对构建日志显示 `server=production` 和正式域名。用微信开发者工具导入 `app/` 并生成真机预览，验证登录及本次改动。`mp:preview` 固定构建测试包，正式预览使用上述显式正式构建。 [真机预览说明](deploy.md#4-create-a-real-device-preview)
3. **上传正式候选包。** 在已设置 CI 版本号的终端执行 `pnpm --dir app run mp:upload:production`。脚本用 `app/.env.production` 和递增后的产品版本重建，上传成功后才把新产品版本写回根目录 `version.json`。微信 CI 版本号来自 `CI_VERSION`，产品版本号是应用内显示的版本，正式上传脚本也会把它用作上传备注。按测试包相同的日志标准确认上传成功，同时记录两种版本号。 [正式上传脚本](../app/scripts/upload-production.js)
4. **人工送审并发布。** 发布人员登录微信公众平台，在「版本管理」按上传记录核对正式候选包的版本号、备注和上传时间，选择连接正式服的候选版本提交审核。审核通过后点击「发布」。在后台确认对应版本成为线上版本，再用微信打开线上小程序核对版本并回归登录和关键功能。若审核驳回，按审核意见处理。涉及代码修改时，用新提交重新走测试和正式流程。 [微信公众平台](https://mp.weixin.qq.com/) · [审核与发布说明](https://developer.cloud.tencent.com/article/2241022?policyId=1003)
