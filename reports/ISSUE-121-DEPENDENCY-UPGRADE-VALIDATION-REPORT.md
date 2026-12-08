# Issue #121 依赖升级及本地验证报告

- **生成时间：** 2026-08-08 18:18 PDT
- **仓库：** `Doresimon/cuji`
- **分支：** `doresimon-upgrade-dependencies-toolchain`
- **实现基线：** `71333612ac081b38505f41c2a37477e1642579ff`
- **PR：** [#122](https://github.com/Doresimon/cuji/pull/122)
- **PR 状态：** OPEN / MERGEABLE

## 1. 结论

本次依赖、工具链、容器运行时及测试夹具升级已在最终实现基线上完成本地验证。全量单元测试、E2E、H5/Admin smoke、lint、三包构建和微信小程序构建均通过。

## 2. 主要改动

| 范围 | 结果 |
|---|---|
| Root | pnpm 升至 10.34.5，Turborepo 升至 2.10.8 |
| Server | NestJS 11、Jest 30、ESLint 9、TypeScript 5.9；清理废弃/无用依赖 |
| Admin | React 19、Router 7、Vite 8、Vitest 4；AntD 保持稳定 5.x 并加入 React 19 官方补丁 |
| App | NutUI 3.0.20、稳定 icons 3.0.1、Babel/Playwright/jsdom 等兼容升级 |
| 容器 | Node 24.19.0、MySQL 8.4.11、nginx 1.28.1；pnpm 仅用于 build stage，production 无 pnpm/Corepack |
| 运维 | 增加 Ubuntu 安全更新、备份、校验、审批和回滚 runbook；stale services 清零后才允许关闭窗口 |
| 测试安全 | H5 fixture 改为幂等、非污染、仅允许 loopback 目标；application/profile-view 由 canonical seed 重建 |
| 初始化 | `setup.ps1` 从根 `packageManager` 读取 pnpm 版本，仅通过 Microsoft feed 安装并校验 10.34.5 |

## 3. 兼容性保留

- 小程序继续使用 Taro 4.2.1、React 18.3.1、Webpack 5.91.0、Vite 4.5.14、Vitest 0.34.6，以满足 Taro peer matrix。
- AntD 保持 5.29.3；ProComponents 3 稳定发布后再评估 AntD 6。
- Prisma 保持 6.19.2；Prisma 7 需单独完成 ESM、generated client、driver adapter 和 pooling 迁移。
- 所有 npm/pnpm 安装继续使用公司 Microsoft package feed；未采用 alpha、beta、canary 直接依赖或强制 override。

## 4. 本地验证结果

| 验证项 | 命令 | 结果 |
|---|---|---|
| 全仓单元测试 | `pnpm exec turbo test --concurrency=1 --force` | **574/574 通过**：app 231、server 279、admin 64；33.9 秒，0 cache |
| H5 Playwright | `pnpm --dir app exec playwright test` | **74/74 通过**；2.1 分钟 |
| Server E2E | `pnpm --dir server run test:e2e --runInBand` | **16/16 通过**，5 个 suites；14.3 秒 |
| Admin smoke | 带本地测试环境变量执行 `pnpm --dir admin run test:smoke` | **6/6 通过**；23.3 秒 |
| Lint | `pnpm lint` | 通过，0 errors；保留 12 个既有 hook warnings |
| 三包构建 | `pnpm build` | app/server/admin 全部成功 |
| 微信小程序构建 | `pnpm --dir app run build:weapp` | Taro 4.2.1 / Webpack 编译成功；19.92 秒 |
| pnpm feed | Microsoft feed 下执行 `npm view pnpm@10.34.5 version` | 返回稳定版 `10.34.5` |
| 初始化脚本 | Windows PowerShell 5.1 AST parse + 版本/失败/registry scope probes | 解析并校验 `10.34.5`，非零退出可正确终止，workspace install 使用 Microsoft feed 后恢复调用方环境 |
| Application seed | 注入重复/已决 fixture 后连续执行两次 `db:seed` | 每次均收敛为 1 条 pending、双方 unread |

本机 Node 25.8.2 下，首次并发执行 `pnpm test` 时 231 个 app 断言全部通过后发生一次 V8 原生退出崩溃；隔离重跑和最终 Turborepo 串行全量重跑均通过。仓库及生产镜像的目标运行时仍为 Node 24.19.0。

## 5. 本地运行状态

| 服务 | 地址 | 报告生成时状态 |
|---|---|---|
| NestJS API | `http://localhost:3000` | 可访问，响应 `code: 0` |
| H5 | `http://localhost:10086/#/pages/home/home` | 完成 74 项 smoke 后已停止开发服务 |
| MySQL | `localhost:3306` / `cuji-mysql` | E2E 与本地 API 使用正常 |

本地 API 暂留运行用于最终 review 检查；未启动或修改任何生产服务。

## 6. Review 状态

- Independent final code review：复核全部 PR diff 及三项修复后无剩余发现。
- Copilot final review：`4890249753`，覆盖 52/55 个变更文件，无新增评论。
- 全部 6 个历史 review threads 已解决，未解决 threads 为 0。

## 7. 剩余人工门禁

无代码、依赖、feed 或 review 阻塞。合并/发布前仍需使用已生成的 WeChat preview 二维码完成一次真实设备扫码运行确认。

## 8. 生产操作声明

本次仅执行本地测试、Docker 验证及 WeChat Developer Tools preview。**未执行生产部署、Ubuntu 升级、服务/容器重启、宿主机 reboot 或 PR 合并。**
