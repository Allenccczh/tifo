# Profile 分 Section 编辑重构

> Last Updated: 2026-03-14

## 1. 概述

将球员信息填写从"5 步向导大表单"重构为"Profile 页分组展示 + 独立 section 编辑页"模式。用户在 Profile 页面以卡片分组查看已填信息摘要，每组右上角有编辑按钮，点击后跳转到对应 section 的独立编辑页面。取消多步向导，首次注册也在 Profile 页逐个 section 填写。

## 2. 目标

1. Profile 页面按 5 个 section 分组展示球员信息摘要，每组可独立编辑
2. 每个 section 是独立页面，编辑后点保存返回 Profile
3. 取消多步向导，首次填写也通过 Profile 页逐个 section 完成
4. 新增后端 PATCH 接口，支持部分更新
5. 首次用户完成必填 section 后才能提交审核

## 3. 用户故事

- 作为首次注册的球员，我希望在 Profile 页看到需要填写的各个版块，逐个点击进入填写，而不是走完一整个 5 步向导
- 作为已提交的球员，我希望只修改某个 section（如职业经历），而不用重新走完整个表单
- 作为球员用户，我希望 Profile 页清晰展示我已填/未填的信息状态
- 作为球员用户，我希望编辑某个 section 保存后自动返回 Profile，且更新立即可见

## 4. 功能需求

### 4.1 Profile 页面重构

- FR-1: Profile 页面（已登录球员 userType=1）展示 5 个 section 卡片：
  - **基本信息** — 姓名、国籍、身份证号、性别、生日、身高、体重、惯用脚
  - **教育与地区** — 户籍地、学历、学校/专业、社保
  - **比赛与位置** — 比赛类型、场上位置、战术角色
  - **职业经历** — 职业状态、合同、最近球队、履历
  - **高光与求职** — 高光时刻、求职意向、社交二维码
- FR-2: 每个卡片显示已填字段的摘要文本（未填字段显示"未填写"灰色提示）
- FR-3: 每个卡片右上角有编辑图标，点击跳转到对应 section 编辑页
- FR-4: 未有 PlayerProfile 的用户，所有卡片显示"未填写"状态
- FR-5: 底部显示"提交审核"按钮（首次）或审核状态（已提交）
- FR-6: 必填 section（基本信息、比赛与位置）未完成时，提交按钮置灰不可点

### 4.2 独立 Section 编辑页

- FR-7: 新建 5 个独立页面，分别对应 5 个 section：
  - `/pages/player/edit/basic` — 基本信息
  - `/pages/player/edit/location` — 教育与地区
  - `/pages/player/edit/position` — 比赛与位置
  - `/pages/player/edit/career` — 职业经历
  - `/pages/player/edit/highlights` — 高光与求职
- FR-8: 每个编辑页加载时从服务端 `GET /players/me` 获取当前数据，展示在表单中
- FR-9: 用户修改后点击"保存"，调用 `PATCH /players/me` 只提交本 section 的字段
- FR-10: 保存成功后 `Taro.navigateBack()` 返回 Profile 页
- FR-11: 首次用户（无 Profile）进入编辑页时，调用 `POST /players` 创建初始记录，或使用 PATCH upsert 语义（见 4.3）
- FR-12: 编辑页复用现有 Step 组件（StepBasicInfo, StepLocation 等）的 UI

### 4.3 后端 PATCH 接口

- FR-13: 新增 `PATCH /players/me` 端点，接收部分字段
- FR-14: DTO 所有字段可选（Partial），只更新传入的字段
- FR-15: 如果用户无 PlayerProfile，PATCH 自动创建（upsert 语义）
- FR-16: 关系字段（positionIds, tacticalRoleIds, careers）传入时全量替换该关系，未传入则不动
- FR-17: PATCH 不触发审核状态重置（仅首次提交或显式"提交审核"时设置 auditStatus）
- FR-18: idNumber 字段传入时仍需加密处理

### 4.4 提交审核流程

- FR-19: Profile 页底部"提交审核"按钮，点击时校验必填字段（realName, idNumber, birthDate, hukouProvince, matchTypes, positionIds）
- FR-20: 校验通过后调用 `POST /players/me/submit`（新端点），将 `auditStatus` 设为 0（待审核）
- FR-21: 已审核通过的用户编辑后需要重新提交审核

### 4.5 旧向导兼容

- FR-22: 保留 `/pages/player/form/form` 路由但标记为废弃，后续版本移除
- FR-23: 清除旧草稿逻辑（playerDraft, playerStep Storage keys）

## 5. 非目标

- 团队表单（team form）的重构（本期仅处理球员）
- 实时自动保存到服务端（编辑页面只在点保存时提交）
- 字段级别的 diff/审计日志
- 头像上传（保持现有实现）

## 6. 技术设计

### 6.1 后端 PATCH 端点

```typescript
// server/src/modules/player/dto/patch-player.dto.ts
// 所有字段与 CreatePlayerDto 相同，但全部可选（PartialType）

// server/src/modules/player/player.controller.ts
@Patch('me')
patchMyProfile(
  @CurrentUser() user: { id: number },
  @Body() dto: PatchPlayerDto,
) {
  return this.playerService.patchMyProfile(user.id, dto);
}
```

**Service 实现要点：**
- 使用 Prisma `upsert`：无 profile 则 create，有则 update
- 仅更新 dto 中非 undefined 的字段
- 关系字段（positionIds 等）：仅在传入时删除并重建
- idNumber 传入时加密

### 6.2 提交审核端点

```typescript
@Post('me/submit')
submitForReview(@CurrentUser() user: { id: number }) {
  return this.playerService.submitForReview(user.id);
}
```

校验必填字段，设置 `auditStatus: 0`。

### 6.3 前端页面结构

```
src/pages/player/edit/
  ├── basic/
  │   ├── basic.tsx         # 基本信息编辑页
  │   ├── basic.config.ts
  │   └── basic.scss
  ├── location/
  │   ├── location.tsx      # 教育与地区编辑页
  │   ├── location.config.ts
  │   └── location.scss
  ├── position/
  │   ├── position.tsx      # 比赛与位置编辑页
  │   ├── position.config.ts
  │   └── position.scss
  ├── career/
  │   ├── career.tsx        # 职业经历编辑页
  │   ├── career.config.ts
  │   └── career.scss
  └── highlights/
      ├── highlights.tsx    # 高光与求职编辑页
      ├── highlights.config.ts
      └── highlights.scss
```

### 6.4 Profile 页布局

```tsx
// 每个 section 卡片
<View className="profile-card">
  <View className="profile-card__header">
    <Text className="profile-card__title">基本信息</Text>
    <Icon name="edit" onClick={() => navigateTo('/pages/player/edit/basic/basic')} />
  </View>
  <View className="profile-card__body">
    <Text>姓名：{profile.realName ?? '未填写'}</Text>
    <Text>身高：{profile.height ? `${profile.height}cm` : '未填写'}</Text>
    ...
  </View>
</View>
```

### 6.5 编辑页通用模式

```tsx
export default function EditBasicPage() {
  const [form, setForm] = useState<Partial<FormData>>({})
  const [loading, setLoading] = useState(true)

  useLoad(async () => {
    try {
      const profile = await getMyPlayer()
      setForm(mapProfileToForm(profile))
    } catch {
      // 首次用户，使用默认值
    }
    setLoading(false)
  })

  const handleSave = async () => {
    // 校验本 section 必填字段
    const payload = extractBasicFields(form)
    await patchMyPlayer(payload)
    Taro.navigateBack()
  }

  return (
    <View>
      <StepBasicInfo form={form} set={set} />
      <Button type="primary" block onClick={handleSave}>保存</Button>
    </View>
  )
}
```

### 6.6 文件变更清单

| 文件 | 变更类型 | 说明 |
|------|----------|------|
| `server/src/modules/player/dto/patch-player.dto.ts` | 新增 | PATCH DTO（全字段可选） |
| `server/src/modules/player/player.controller.ts` | 修改 | 新增 PATCH /me 和 POST /me/submit |
| `server/src/modules/player/player.service.ts` | 修改 | 新增 patchMyProfile、submitForReview |
| `app/src/services/player.service.ts` | 修改 | 新增 patchMyPlayer、submitPlayerForReview |
| `app/src/pages/profile/profile.tsx` | 修改 | 重构为分组卡片布局 |
| `app/src/pages/profile/profile.scss` | 修改 | 新增卡片样式 |
| `app/src/pages/player/edit/basic/` | 新增 | 基本信息编辑页 |
| `app/src/pages/player/edit/location/` | 新增 | 教育与地区编辑页 |
| `app/src/pages/player/edit/position/` | 新增 | 比赛与位置编辑页 |
| `app/src/pages/player/edit/career/` | 新增 | 职业经历编辑页 |
| `app/src/pages/player/edit/highlights/` | 新增 | 高光与求职编辑页 |
| `app/src/app.config.ts` | 修改 | 注册 5 个新编辑页路由 |

## 7. 成功指标

- Profile 页清晰展示 5 个 section 的填写状态
- 每个 section 可独立编辑保存，保存后返回 Profile 且数据更新
- 首次用户逐个填写 section 后可提交审核
- PATCH 接口仅更新传入字段，未传字段不丢失
- 现有功能（浏览、聊天、状态图）不受影响

## 8. 开放问题

- 无（所有关键决策已通过用户选择确认）
