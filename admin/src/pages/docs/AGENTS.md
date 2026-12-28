# admin/src/pages

后台页面按业务领域分目录。路由表在 [admin/src/router/routes.tsx](../../router/routes.tsx)，菜单在 [admin/src/layouts/AdminLayout.tsx](../../layouts/AdminLayout.tsx)。

## 约定

- **一个 index.tsx 对应一个路由**；动态路由用 `[id].tsx` 文件命名（Next.js 风格），在 `routes.tsx` 里手动映射到 `:id`
- **列表页用 ProTable**，详情页用 ProDescriptions，编辑页用 ProForm。直接调 `src/services/<domain>.ts` 取数，不要在页面内自己 fetch
- **页面里不做 auth 检查** — 所有业务路由在 `AuthGuard` 下面，进到组件就一定是 admin
- **表格筛选 + 分页参数**交给 ProTable，`request` 函数返回 `{ data, success, total }` 即可；服务层从 NestJS 响应解包 `data` 后原样返回列表

球员、球队、经纪审核共用 `audit/AuditTable.tsx`，由 URL 保存页码、每页条数和审核状态。详情由 `AuditDetailLayout` 提供顶部返回按钮，手动返回和操作成功后都回到来源列表。直接打开详情时返回对应列表首页。

## 领域清单

| 目录 | 路由 | 职责 | 关键服务 |
|------|------|------|---------|
| [dashboard](../dashboard/) | `/dashboard` | 登录后的默认着陆页，平台统计卡片 | `services/dashboard.ts` |
| [audit/players](../audit/players/) | `/audit/players`, `/audit/players/:id` | 球员资料审核列表与详情（同意/驳回/备注） | `services/admin.ts` |
| [audit/teams](../audit/teams/) | `/audit/teams`, `/audit/teams/:id` | 球队资料审核列表与详情，详情可授予或撤销球队 V 认证 | `services/admin.ts`, `services/user.ts` |
| [audit/agents](../audit/agents/) | `/audit/agents`, `/audit/agents/:id` | 经纪审核列表与详情 | `services/agent.ts` |
| [users](../users/) | `/users`, `/users/:id` | 用户列表与编辑（含封禁、角色、基本资料） | `services/user.ts` |
| [content/matches](../content/matches/) | `/content/matches`, `/content/matches/:id` | 赛事 CRUD（列表、创建、编辑） | `services/match.ts` |
| [content/jobs](../content/jobs/) | `/content/jobs`, `/content/jobs/:id` | 招聘职位 CRUD（列表、创建、编辑） | `services/job.ts` |
| [content/applications](../content/applications/) | `/content/applications` | 求职申请列表（查看、状态流转） | `services/application.ts` |
| [content/ad-banners](../content/ad-banners/) | `/content/ad-banners`, `/content/ad-banners/:id` | 首页轮播广告 CRUD，支持无跳转图片、“拉新奖励”“关注与联系（客服）”“我们是谁”“使用手册”“让更多人看见你”和旧介绍入口 | `services/ad-banner.ts` |
| [content/referral-rewards](../content/referral-rewards/) | `/content/referral-rewards` | 拉新奖励兑换券链接池：批量粘贴导入、去重校验、查看库存与发货状态及领取用户、删除未发放链接 | `services/referral-reward.ts` |
| [content/dict](../content/dict/) | `/content/dict` | 字典数据管理（位置、战术角色、赛事分类等） | `services/dict.ts` |
| [content/files](../content/files/) | `/content/files` | 上传文件库（查看、删除、从 ImageBackup 恢复） | `services/file.ts` |
| [settings](../settings/) | `/settings` | 系统设置 — 目前主要是 AuditLog 列表 | `services/admin.ts` |
| [login](../login/) | `/login` | 唯一位于 `AuthLayout` 分支下的页面；手机号+密码登录 | `services/auth.ts` |

## 页面骨架范式

```tsx
import { ProTable } from '@ant-design/pro-components'
import { listX } from '@/services/x'

export default function XListPage() {
  return (
    <ProTable
      rowKey="id"
      columns={columns}
      request={async (params) => {
        const { items, total } = await listX(params)
        return { data: items, success: true, total }
      }}
    />
  )
}
```

编辑页同理：`ProForm` 的 `request` 返回初始值，`onFinish` 调 `updateX`。

## 相关文档

- [admin/docs/architecture.md](../../../docs/architecture.md) — SPA 总体架构
- [server/src/modules/admin/docs/AGENTS.md](../../../../server/src/modules/admin/docs/AGENTS.md) — 后台对应的后端 API 聚合模块
- [docs/features/admin-panel/design.md](../../../../docs/features/admin-panel/design.md) — 原始功能设计文档
