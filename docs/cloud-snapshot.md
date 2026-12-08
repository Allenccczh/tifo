# Original production cloud snapshot (now test server)

原生产环境基础设施的时间点快照。数据通过 SSH 从运行中的主机和容器直接读取，不包含环境变量值、密钥或其他凭据。

**环境归属更新（2026-10-22）：** 本文记录的 `82.156.31.97` 已由用户指定改作测试服；新正式服为 `49.233.75.47`（`cuji-dev.cloud`）。以下内容保留 2026-08-09 的原始采集结果，不代表当前正式服配置或测试服当前状态。测试服连接配置和发布规则见 [deploy.md](deploy.md#environments-and-release-policy)。

- Captured at: `2026-08-09T05:00:25+08:00`
- Timezone: `Asia/Shanghai`
- Application health: `healthy`

## Cloud instance

| Item | Value |
|------|-------|
| Provider | Tencent Cloud Lighthouse |
| Availability zone | `ap-beijing-6` |
| Instance ID | `ins-56hvtspz` |
| Public IPv4 | `82.156.31.97` |
| Hostname | `VM-0-4-ubuntu` |
| Virtualization | KVM |
| Uptime | 18 weeks, 6 days, 22 hours |

## Machine resources

| Item | Value |
|------|-------|
| Operating system | Ubuntu 24.04 LTS |
| Kernel | Linux 6.8.0-71-generic |
| Architecture | x86_64 |
| CPU | AMD EPYC 7K62 48-Core Processor |
| vCPU | 2 |
| Memory | 3.6 GiB total, 1.9 GiB available |
| Root disk | 59 GiB total, 33 GiB used, 24 GiB available (58% used) |
| Load average | 0.63 / 0.34 / 0.13 |
| Swap usage | 44% |

## Hosting environment

| Component | Version or status |
|-----------|-------------------|
| Docker Engine | 29.3.1 |
| Docker Compose | 5.1.1 |
| Server container OS | Alpine Linux 3.24.1 |
| Node.js | 24.19.0 LTS |
| npm | 11.17.0 |
| pnpm | 10.30.3 |
| `NODE_ENV` | `production` |
| Application port | 3000, internal |
| MySQL | 8.4.8, internal |
| Nginx | 1.29.7, public ports 80 and 443 |

## Service state

| Service | Image | State at capture |
|---------|-------|------------------|
| `mysql` | `mysql:8` | Healthy, running for 2 months |
| `nginx` | `nginx:alpine` | Running for 3 weeks |
| `server` | `server-server` | Running for 25 seconds |

The server image was created at `2026-08-09T04:59:13+08:00`. The public health endpoint returned:

```json
{
  "status": "healthy",
  "version": "1.20260808.2058.0",
  "buildTime": "2026-08-08T20:58:43.889Z"
}
```

## Maintenance observations

- Ubuntu reported 370 available package updates, including 197 standard security updates.
- Expanded Security Maintenance for Applications was not enabled.
- Root disk utilization was 58%; no immediate capacity pressure was observed.
- Issue #121 only added the reviewed backup/patch/reboot/rollback procedure in `docs/runbook.md`; it did not apply host updates, restart services, reboot, or deploy.
- This document is a point-in-time snapshot. Re-query the host before making capacity, patching, or compatibility decisions.

## Repository target after Issue #121

These are source-controlled image/tool pins, not claims about the live host. They take effect only after a separately approved deployment.

| Component | Repository pin |
|-----------|----------------|
| Build and production runtime | Node.js 24.19.0 Alpine |
| Build-stage package manager | pnpm 10.34.5 via the Microsoft package feed |
| Production package manager | Bundled npm only; pnpm/Corepack removed because the entrypoint runs Prisma and Node directly |
| MySQL | 8.4.11 |
| Nginx | 1.28.1-alpine |
