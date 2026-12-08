# TiFo Docs

踢否项目文档索引。

## 根目录文档

| 文件 | 说明 |
|------|------|
| [architecture.md](architecture.md) | 系统级架构总览（前后端边界、数据流） |
| [api.md](api.md) | API 契约（认证、端点分组、服务映射） |
| [data-model.md](data-model.md) | 实体关系与数据模型 |
| [account-lifecycle.md](account-lifecycle.md) | 账号生命周期（创建、身份、审核、密码、管理员、注销） |
| [implementation.md](implementation.md) | 跨层集成模式（请求/响应、审核流、聊天） |
| [features.md](features.md) | 功能总览与代码归属 |
| [setup.md](setup.md) | 本地开发环境搭建 |
| [testing.md](testing.md) | 测试策略 |
| [runbook.md](runbook.md) | 运维手册（部署、常见问题、模块添加） |
| [deploy.md](deploy.md) | 部署指南（Docker Compose、HTTPS、小程序上传） |
| [cloud-snapshot.md](cloud-snapshot.md) | 原生产云主机（现测试服）、容器及运行时历史快照 |
| [requirements-log.md](requirements-log.md) | 需求变更流水记录 |

## 目录

### 📋 product -- 产品
| 文件 | 说明 |
|------|------|
| [prd-v3.md](product/prd-v3.md) | **产品需求文档 V3.0（现行版本）** — 招聘化转向 |
| [prd-v2.md](product/prd-v2.md) | 产品需求文档 V2.0（归档，已被 V3 取代） |
| [prd.md](product/prd.md) | 产品需求文档 V1.0（历史版本） |
| [system-design.md](product/system-design.md) | 系统设计文档（⚠️ 历史文档，描述原生小程序架构） |
| [feature-2026-0410.md](product/feature-2026-0410.md) | 功能规划（2026-04-10） |

### ⚙️ engineering -- 工程
| 文件 | 说明 |
|------|------|
| [architecture.md](engineering/architecture.md) | 工程架构细节（前端 Taro + 后端 NestJS） |
| [implementation.md](engineering/implementation.md) | 实现细节与注意事项 |
| [design-system.md](engineering/design-system.md) | UI 设计规范（黑白主题） |
| [testing.md](engineering/testing.md) | 测试指南（Vitest / Jest / 构建验证） |
| [migration.md](engineering/migration.md) | 从原生小程序迁移到 Taro 的说明 |
| [skills.md](engineering/skills.md) | Agent 技能索引 |

### 📖 reference -- 依赖参考
| 路径 | 说明 |
|------|------|
| [reference/nutui/](reference/nutui/AGENTS.md) | NutUI React Taro 组件参考（20 个组件 + 2 布局摘要） |
| [reference/taro/](reference/taro/) | Taro 组件参考（目前仅 ScrollView 摘要） |

### 微信小程序平台
| 路径 | 说明 |
|------|------|
| [weixin/](weixin/AGENTS.md) | 微信平台配置、官方公告与项目适配记录 |

### 🧩 features -- 功能设计
| 文件 | 说明 |
|------|------|
| [guest-login.md](features/guest-login.md) | 游客浏览能力总结（已实现） |
| [nutui-integration.md](features/nutui-integration.md) | NutUI 集成总结（已实现） |
| [browse-tabs.md](features/browse-tabs.md) | 浏览 Tab 拆分提案（未落地） |
| [taro-migration/](features/taro-migration/design.md) | Taro 迁移设计文档 |
| [home-redesign/](features/home-redesign/design.md) | 首页重设计 |
| [home-filter-redesign/](features/home-filter-redesign/design.md) | 首页筛选重设计 |
| [profile-redesign/](features/profile-redesign/design.md) | 个人页重设计 |
| [chat-ui-redesign/](features/chat-ui-redesign/design.md) | 聊天 UI 重设计 |
| [home-virtuallist/](features/home-virtuallist/design.md) | 首页虚拟列表 |
| [football-theme/](features/football-theme/design.md) | 足球主题设计 |
| [player-form-draft/](features/player-form-draft/design.md) | 球员表单草稿 |
| [profile-section-edit/](features/profile-section-edit/design.md) | 个人页分段编辑 |
| [wechat-profile-collect/](features/wechat-profile-collect/design.md) | 微信资料采集 |
| [admin-panel/](features/admin-panel/design.md) | Web 管理后台 PRD + 任务分解 |
| [testing-workflow/](features/testing-workflow/design.md) | 测试工作流设计 |

### 🗃️ schema -- 数据库
15 张表的 JSON Schema 定义，是 Prisma 27 个模型中核心表的子集（完整 schema 见 `server/prisma/schema.prisma`）。详见 [schema/](schema/) 目录。

### 📐 decisions -- 技术决策
| 文件 | 说明 |
|------|------|
| [001-taro-over-native.md](decisions/001-taro-over-native.md) | Taro 取代原生小程序 |
| [002-zustand-over-mobx.md](decisions/002-zustand-over-mobx.md) | Zustand 取代 MobX |
| [003-prisma-over-typeorm.md](decisions/003-prisma-over-typeorm.md) | Prisma 取代 TypeORM |
| [004-nutui-over-weui.md](decisions/004-nutui-over-weui.md) | NutUI 取代 WeUI |

### 🚀 superpowers -- 设计草案与实施计划
审批通过但尚未完成编码的设计（specs）和实施计划（plans）。实现完成后应在文档头部标注 `Status: Implemented`，或迁移到 [tasks/](tasks/)。

| 路径 | 说明 |
|------|------|
| [superpowers/specs/](superpowers/specs/) | 设计规格（image-backup, phone-password-login, multi-role-user） |
| [superpowers/plans/](superpowers/plans/) | 实施计划（按任务拆分的 checkbox 列表） |

### 📝 tasks -- 任务记录
已完成任务的总结文档。详见 [tasks/](tasks/) 目录。

### 📅 meeting -- 会议纪要
按日期归档的产品/技术会议记录（如 [meeting/2026-04-21.md](meeting/2026-04-21.md)）。作为设计规格的前置讨论材料，不替代 `superpowers/specs/` 或 `features/` 下的正式文档。

### 🐞 bugs -- Bug / QA 报告
按日期归档的 bug 清单与 QA 报告（如 [bugs/2026-04-23-v3-smoke-bugs.md](bugs/2026-04-23-v3-smoke-bugs.md)）。修复完后保留作为修复决策的留痕。

### 🧪 qa -- 测试用例 / QA 报告
按功能/日期归档的测试用例与 QA 审计报告。详见 [qa/](qa/) 目录。

### 📦 downloads -- 部署素材
部署相关的截图与归档包（非文档内容）。详见 [downloads/](downloads/) 目录。

## 文档层级说明

| 层级 | 说明 |
|------|------|
| 根目录文档 | **当前架构的权威描述**，面向日常开发参考 |
| `product/` | 产品需求与早期技术设计（部分为历史文档） |
| `engineering/` | 工程细节：页面结构、设计系统、迁移记录、技能索引 |
| `features/` | 单个功能的设计文档与任务分解 |
| `reference/` | 第三方组件（NutUI / Taro）用法参考 |

## 快速导航

按你的角色或任务选择起点：

| 我要… | 先看 | 然后 |
|--------|------|------|
| 了解整体系统 | [architecture.md](architecture.md) | [api.md](api.md) + [data-model.md](data-model.md) |
| 搭建本地环境 | [setup.md](setup.md) | `server/.env.example` 了解变量 |
| 开发前端页面 | [implementation.md](implementation.md) | [engineering/design-system.md](engineering/design-system.md) + [engineering/architecture.md](engineering/architecture.md) |
| 开发后端接口 | [api.md](api.md) | [data-model.md](data-model.md) + [runbook.md](runbook.md) §新增模块 |
| 调试认证/登录 | [implementation.md](implementation.md) §Auth | [engineering/implementation.md](engineering/implementation.md) §WeChat Login |
| 调试游客模式 | [features/guest-login.md](features/guest-login.md) | [implementation.md](implementation.md) §Guest mode |
| 调试聊天 | [implementation.md](implementation.md) §Chat | [engineering/implementation.md](engineering/implementation.md) §Self-hosted IM |
| 使用 NutUI 组件 | [reference/nutui/AGENTS.md](reference/nutui/AGENTS.md) | 组件文档在 `reference/nutui/components/` |
| 了解产品需求 | [product/prd.md](product/prd.md) | [features.md](features.md) |
| 查看技术决策 | [decisions/](decisions/) | 各 ADR 文件 |
| 部署 / 运维 | [runbook.md](runbook.md) | [deploy.md](deploy.md) + [setup.md](setup.md) |
| 跑测试 | [testing.md](testing.md) | [engineering/testing.md](engineering/testing.md) |
