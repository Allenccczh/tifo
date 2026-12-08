# 球员信息表单草稿自动保存与同步

> Last Updated: 2026-03-14

## 1. 概述

球员信息填写页面是一个多步骤表单（5 步），用户填写过程中可能因意外关闭、网络中断等原因丢失数据。本功能为该表单实现**本地草稿持久化 + 服务端草稿同步**双保险机制，确保用户填写的数据不丢失，并在切换步骤时自动同步到服务器。

## 2. 目标

1. 用户填写的信息实时保存到本地 Storage，意外关闭后重新打开仍能恢复
2. 点击"上一步"后所有已填信息保持不变
3. 点击"下一步"时自动将当前表单数据同步到服务端草稿
4. 网络失败时静默处理，不阻断用户流程，下次操作时重试
5. 提交审核后清除本地和服务端草稿

## 3. 用户故事

- 作为球员用户，我希望填写表单时数据自动保存，这样即使微信被杀死或手机没电，我下次打开还能继续填写
- 作为球员用户，我希望在多个步骤之间来回切换时所有数据都保留
- 作为球员用户，我希望在 A 手机上填了一半的数据，换到 B 手机上也能恢复继续填写（服务端同步）
- 作为球员用户，编辑已提交的资料时，我希望直接保存提交，不走草稿流程

## 4. 功能需求

### 4.1 本地草稿保存（已实现，需优化）

- FR-1: 每次字段变更时，将完整表单数据序列化为 JSON 写入 `Taro.setStorageSync`
- FR-2: 当前步骤编号同步保存到 Storage
- FR-3: 页面 `useLoad` 时从 Storage 恢复草稿数据和步骤
- FR-4: 提交成功后清除本地草稿

### 4.2 服务端草稿同步（新增）

- FR-5: 新建 `PlayerDraft` 数据库模型，以 JSON 格式存储草稿数据，与 `PlayerProfile` 隔离
- FR-6: 每个用户最多一条草稿记录（`userId` 唯一约束）
- FR-7: 服务端提供 `PUT /players/draft` 接口，接收 `{ step: number, data: object }` 保存/更新草稿
- FR-8: 服务端提供 `GET /players/draft` 接口，返回用户的草稿数据
- FR-9: 服务端提供 `DELETE /players/draft` 接口，清除草稿
- FR-10: 草稿没有过期时间，永久保留直到用户提交或手动清除
- FR-11: 提交 `POST /players` 或 `PUT /players/me` 成功后，服务端自动删除对应用户的草稿

### 4.3 同步触发时机

- FR-12: 用户点击"下一步"通过校验后，触发服务端草稿同步（后台静默执行）
- FR-13: 同步失败时不弹提示、不阻断流程，本地草稿作为兜底
- FR-14: 页面加载时，优先从服务端拉取草稿，若服务端草稿比本地更新则使用服务端数据
- FR-15: 如果服务端和本地都没有草稿，使用初始默认值

### 4.4 草稿恢复优先级

- FR-16: 恢复优先级：服务端草稿 > 本地草稿 > 默认值
- FR-17: 恢复时合并策略：直接用高优先级数据覆盖（非字段级合并）

### 4.5 编辑模式

- FR-18: 已提交资料的用户编辑时，直接调用 `PUT /players/me` 提交，不创建草稿
- FR-19: 编辑模式不影响本地 Storage 实时保存（防意外关闭）
- FR-20: 未来应支持按 section 单独编辑（不在本期范围，预留接口设计空间）

## 5. 非目标（不在范围内）

- 草稿过期自动清理
- 多端实时冲突解决（以最后一次保存为准）
- 按 section 单独编辑已提交资料的 UI（预留接口，UI 后续实现）
- 草稿版本历史

## 6. 技术设计

### 6.1 数据库：`PlayerDraft` 模型

```prisma
model PlayerDraft {
  id        Int      @id @default(autoincrement())
  userId    Int      @unique
  step      Int      @default(0)
  data      Json
  updatedAt DateTime @updatedAt
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id])
}
```

### 6.2 服务端 API

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| `GET` | `/players/draft` | 获取当前用户草稿 | 需要登录 |
| `PUT` | `/players/draft` | 保存/更新草稿 | 需要登录 |
| `DELETE` | `/players/draft` | 删除草稿 | 需要登录 |

**PUT /players/draft 请求体：**
```json
{
  "step": 2,
  "data": { "realName": "张三", "nationality": "中国", ... }
}
```

**GET /players/draft 响应：**
```json
{
  "code": 0,
  "data": {
    "step": 2,
    "data": { "realName": "张三", ... },
    "updatedAt": "2026-03-14T12:00:00Z"
  }
}
```

草稿不存在时返回 `{ "code": 0, "data": null }`。

### 6.3 前端同步流程

```
页面加载 (useLoad)
  ├── 从本地 Storage 读取草稿 → localDraft
  ├── 从服务端 GET /players/draft → serverDraft
  ├── 选择 serverDraft ?? localDraft ?? INITIAL_FORM
  └── 设置 form 和 step

用户修改字段 (set)
  └── 实时保存到本地 Storage（同步、立即）

用户点击"下一步" (goNext)
  ├── 校验通过
  ├── step++，保存 step 到 Storage
  └── 后台调用 PUT /players/draft（fire-and-forget，失败静默）

用户点击"提交审核" (handleSubmit)
  ├── 调用 POST /players 或 PUT /players/me
  ├── 成功后：服务端自动删除草稿
  └── 前端清除本地 Storage
```

### 6.4 静默同步实现

```typescript
const syncDraft = useCallback((currentStep: number, currentForm: FormData) => {
  saveDraftToServer({ step: currentStep, data: currentForm }).catch(() => {
    // 静默失败，本地 Storage 兜底
  })
}, [])
```

### 6.5 文件变更清单

| 文件 | 变更类型 | 说明 |
|------|----------|------|
| `server/prisma/schema.prisma` | 修改 | 新增 `PlayerDraft` 模型 |
| `server/src/modules/player/player.controller.ts` | 修改 | 新增 3 个草稿 endpoint |
| `server/src/modules/player/player.service.ts` | 修改 | 新增草稿 CRUD + 提交时自动删除 |
| `server/src/modules/player/dto/save-draft.dto.ts` | 新增 | 草稿保存 DTO |
| `app/src/services/player.service.ts` | 修改 | 新增 3 个草稿 API 函数 |
| `app/src/pages/player/form/usePlayerForm.ts` | 修改 | 加载时拉取服务端草稿、下一步时同步 |

## 7. 成功指标

- 用户杀死小程序后重新打开，表单数据和步骤 100% 恢复
- 换设备登录后，能从服务端恢复草稿数据
- 下一步同步网络失败时用户无感知，不影响填写流程
- 提交成功后本地和服务端草稿均被清除

## 8. 开放问题

- 无（所有问题已在设计阶段确认）
