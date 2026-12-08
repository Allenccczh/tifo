# App Setup

## Requirements

- Node.js compatible with the Taro toolchain in `app/package.json`
- pnpm

## Install

```bash
pnpm install
```

Run from `app/`.

## Common Commands

```bash
pnpm run dev:weapp
pnpm run build:weapp
pnpm run build:weapp:test        # https://dev.cuji-dev.cloud
pnpm run build:weapp:production  # https://cuji-dev.cloud
pnpm run mp:upload:test         # rebuild test package, then upload
pnpm run mp:upload:production   # rebuild production package, then upload
pnpm test
```

`mp:upload` 和 `mp:preview` 默认使用测试服；正式服上传须在测试通过并获得用户明确许可后执行。两种上传命令都先重新构建，输出共用 `dist/`，不要并行执行。`build:weapp` 保留正式服默认值，`TIFO_SERVER_ENV=test|production` 只选择连接目标，不改变生产压缩模式。完整上传规范见 [platform-guidelines.md](../../docs/weixin/platform-guidelines.md)。

## Home Filter Redesign Note

The home filter shell depends on the public position dictionary endpoint. If the backend or `.env` is unavailable, the page still builds, but position filters may show no dynamic options.

## Package-specific notes

- `src/app.config.ts` must register every page added under `src/pages/`.
- `config/index.ts` sets `designWidth: 375` and excludes NutUI selectors from pxtransform.
- `process.env.TARO_APP_SERVER_API_PATH` (API base) and `process.env.TARO_APP_SERVER_URL` (file URL resolution) are read by `src/utils/request.ts` for normal API calls and file URL resolution.

## Related docs

- `../../docs/setup.md` for workspace-level setup
- `testing.md` for app validation steps
