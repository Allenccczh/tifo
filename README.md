# 踢否 TiFo ⚽

足球从业者与球队的建档、筛选与沟通平台。

球员完整建档 → 球队按需筛选 → 状态图一键分享 → 私聊直接沟通。

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Taro 4 + React 18 + TypeScript + NutUI |
| 后端 | NestJS 11 + Prisma ORM + MySQL |
| 管理后台 | React 19 + Vite 8 + Ant Design 5 |
| 即时通讯 | 自建 WebSocket IM（self-hosted） |
| 部署 | Docker Compose + Nginx |
| 包管理 | pnpm workspaces + Turborepo |

## 项目结构

```
├── app/          # Taro 小程序 & H5（主要目标：微信小程序）
├── server/       # NestJS REST API
├── admin/        # React + Vite + Ant Design 管理后台（由 server 在 /admin 提供）
├── docs/         # 架构文档、PRD、ADR
└── resources/    # 吉祥物素材
```

## 快速开始

### 环境要求

- Node.js 24+
- pnpm 10.34.5
- MySQL 8

### 一键初始化

```powershell
.\setup.ps1
```

脚本会安装依赖、创建 `.env`、执行数据库迁移和种子数据、检测局域网 IP。

### 开发

```bash
# 启动后端（热重载）
cd server && pnpm run start:dev

# 启动小程序开发构建
cd app && pnpm run dev:weapp

# 启动 H5 开发服务器（localhost:10086）
cd app && pnpm run dev:h5

# 启动管理后台开发服务器（localhost:5173）
cd admin && pnpm dev
```

> 也可在仓库根目录用 Turborepo 统一运行：`pnpm dev` / `pnpm build` / `pnpm test`，按需加 `:app` / `:server` / `:admin` 过滤。

### 测试

```bash
pnpm test              # 全部测试（Turborepo）
cd app && pnpm test    # 前端单测（Vitest）
cd server && pnpm test # 后端单测（Jest）
```

## 核心功能

- **身份建档** — 球员 / 球队完整资料录入与审核
- **首页浏览** — 球员、球队、比赛多维度筛选
- **状态图** — 生成球员数据卡片，一键转发微信
- **即时聊天** — 基于自建 WebSocket IM 的一对一私聊
- **后台管理** — 资料审核、权限管理

## 部署

```bash
bash server/deploy.sh            # 构建 & 上线
bash server/deploy.sh --status   # 查看状态
bash server/deploy.sh --logs     # 查看日志
```

## 许可

私有项目，未经授权不得使用。
