# 球队职位生命周期闭环（编辑 / 完结 / 软删除）

> PR #16 · 合并提交 `b497b83` · 分支 `feat/job-lifecycle-closure`（已删除）

## 背景

职位模块此前只能 **发布 + 查看列表**，缺少修改、完结、删除入口，功能不闭环。本次补齐编辑、完结、删除（软删除）三项操作，并修复复审发现的越权与软删除遗漏问题。

## 改动概览

### Server（NestJS + Prisma）

| 文件 | 改动 |
| --- | --- |
| `prisma/schema.prisma` | Job 模型新增可空列 `deletedAt`（`null` = 有效） |
| `prisma/migrations/20260603000000_job_soft_delete/migration.sql` | `ALTER TABLE job ADD COLUMN deleted_at DATETIME(3) NULL` |
| `modules/job/job.service.ts` | 所有读取路径（`findAll` / `findOne` / `assertJobOwner` / `listByTeam`）过滤 `deletedAt: null`；新增 `remove()`（写 `deletedAt`，软删除）；`update()` 服务端剥离 `teamId` / `status` |
| `modules/job/job.controller.ts` | 新增 `DELETE /jobs/:id` → `remove()` |
| `modules/application/application.service.ts` | `create()` 拒绝向已软删除职位投递 |
| `modules/favorite/favorite.service.ts` | 拒绝收藏已软删除职位；收藏摘要隐藏已删除职位 |

### App（Taro + NutUI）

| 文件 | 改动 |
| --- | --- |
| `services/job.service.ts` | 新增 `deleteJob(id)`（`DELETE`） |
| `pages/profile/team/jobs/jobs.tsx` | 列表每条新增 **编辑 / 完结 / 删除** 操作；完结仅对「招募中」显示；完结、删除走 `Taro.showModal` 二次确认；`useDidShow` 返回时刷新 |
| `pages/profile/team/jobs/jobs.scss` | 卡片 / 操作行样式（删除为危险色） |
| `pages/profile/team/job-form/job-form.tsx` | 复用为编辑表单：`?id=` 预填，`ready` 门控保证 `initialValues` 正确挂载，按钮文案 **保存** / **发布**；编辑提交剥离 `status` / `teamId` |

## 设计决策

- **软删除**：`deletedAt` 时间戳，`null` 表示有效。删除后不可恢复（前端文案），但保留行用于审计与既有投递关联。
- **完结 vs 删除**：完结 = `status: 'closed'`（保留在「我的职位」列表，标记「已关闭」，不再展示给球员）；删除 = 软删除（从列表移除）。
- **编辑不改状态**：`update()` 不修改 `status` / `teamId`，状态流转只走 `close()`，避免误重开已关闭职位或跨租户改归属。
- **管理端**：保留显示软删除职位（审计需要，符合预期）。

## 复审修复（PR #16 review）

1. **越权 / 批量赋值**：`UpdateJobDto = PartialType(CreateJobDto)` 暴露了 `teamId` / `status`，`update()` 原 `data: { ...dto }` 可被构造请求跨租户改 `teamId` 或重新发布 → 服务端剥离（客户端剥离不算安全控制）。
2. **软删除遗漏读取路径**：球员可向已软删除职位投递 → `ApplicationService.create()` 增加 `deletedAt` 校验。
3. **收藏遗漏**：可收藏 / 列表展示已软删除职位 → `FavoriteService` 增加 `deletedAt` 校验并在摘要隐藏。

## 验证

- `server build` ✅ / `app build:weapp` ✅
- server 全量单测 **170 passed**（+5）/ app 单测 **116 passed**
- H5 端手动功能测试（测试球队账号）：
  - 编辑改标题 → 保存 → 列表更新 ✅
  - 完结 → 「已关闭」且隐藏「完结」按钮 ✅
  - 删除 → 二次确认后移除，刷新不复现（软删除持久化）✅
  - 截图：`.playwright/screenshots/job-lifecycle-closure.png`

## 部署

- 迁移 `20260603000000_job_soft_delete` 仅新增可空列，容器入口 `prisma migrate deploy` 自动应用，向后兼容。
