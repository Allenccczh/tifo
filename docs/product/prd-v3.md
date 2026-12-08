# 产品需求文档（PRD）V3 — 招聘化转向

**产品名称**：踢否（TiFo）
**版本**：V3.0
**文档状态**：草案（待评审）
**最后更新**：2026-04-21
**来源**：2026-04-21 产品会议 + [`multi-role-user-design.md`](../superpowers/specs/2026-04-19-multi-role-user-design.md)

> V3 为**现行版本**，取代 [`prd-v2.md`](prd-v2.md)。V2 归档，不再维护。V2 已实现的底座（建档 / 认证 / 状态图 / 筛选 / 私聊 / 管理后台）继续有效，V3 在其上做定位调整与能力扩展。

---

## 文档修订记录

| 版本 | 日期 | 作者 | 变更说明 |
|------|------|------|---------|
| V1.0 | 2026-03 | — | 初始冻结版本 |
| V1.0-R1 | 2026-03-29 | — | 修订：隐私合规、NFR、验收标准等 |
| V2.0 | 2026-03 | — | MVP 冻结修订版（prd-v2.md） |
| V3.0 | 2026-04-21 | YUDONG | 招聘化转向：赛事→职位发布、首回复门槛、一键投简历、谁看过我、多角色、球员多球队归属、首页广告位 |

---

## § 1. 产品定位调整

### 1.1 V3 核心变化

**定位转向**：从 V2 的「信息展示与沟通工具」转向「业余足球招聘平台」（参考猎聘 + 小红书混合模式）。V2 的建档 / 认证 / 状态图 / 筛选 / 私聊继续作为底座；V3 在其上增加主动招募的能力。

### 1.2 V2 → V3 变化一览

| 主题 | V2 | V3 |
|---|---|---|
| 主干发现内容 | 球员 / 球队 / 赛事 三 tab | 球员 / 球队 / **职位发布** |
| 赛事入口 | 独立 tab + 报名功能 | 降级为球队主页子资源 |
| 私聊 | 直接发消息 | **首回复门槛**：对方未回复前，发起方只能发一条 |
| 投简历 | 不存在 | **一键投简历**：从聊天窗口发送「状态图」或「完整档案链接」 |
| 谁看过我 | 不存在 | 以**球队**为单位展示 |
| 我的 — 赛事报名 | 有 | 取消 |
| 我的 — 投递 | 无 | 新增 |
| 我的 — 收藏 | 有 | 保留（扩展到职位） |
| 用户身份 | 单角色（player/team/admin 互斥） | 多角色共存（引用 multi-role spec） |
| 球员-球队关系 | 无 | N:M 归属 |
| 首页 | 无广告位 | 顶部可滚动广告位 |
| 球员主页 | 所属球队（强制显示） | **常驻地**（必填）+ 多球队归属（展示） |
| 球队主页参赛信息 | 赛事报名列表 | 进行中 / 准备中 / 已完结 三状态标签 |

### 1.3 不变的部分

- 建档字段体系（~30 项）
- 认证审核流（auditStatus 0→1）
- 状态图生成与微信分享
- 筛选器基础架构（含本期修复的 bug，另见 bugfix-list）
- 私聊底层（腾讯 IM）
- 管理后台审核工作流
- 隐私合规（PIPL、PII 加密）
- 引导注册策略（V3 扩展触发点，不重做机制）

### 1.4 V3 验证目标

| 序号 | 假设 | 成功指标 |
|---|---|---|
| 1 | 球队愿意主动发布招募需求 | 上线 30 天内发布职位数 ≥ 20 |
| 2 | 职位能引导有效投递 | 职位详情 → 投递转化率 ≥ 10% |
| 3 | 首回复门槛能防骚扰但不劝退 | 首条消息 → 对方回复率 ≥ 40% |
| 4 | 多球队归属是真实需求 | 多球队球员占比 ≥ 5% |
| 5 | 「谁看过我」有吸引力 | 页面访问 DAU / 注册用户 ≥ 15% |
| 6 | 广告位有效 | 顶部 banner CTR ≥ 3% |
| 7 | 引导注册不激进 | 游客 → 注册转化率 ≥ 30% |

---

## § 2. 用户与角色

### 2.1 多角色用户

直接引用 [`2026-04-19-multi-role-user-design.md`](../superpowers/specs/2026-04-19-multi-role-user-design.md)。一个手机号可持有 `{player, team, admin}` 任意子集，通过 `activeRole` 切换当前视图。本 PRD 不重复多角色的数据模型与流程。

### 2.2 球员 ↔ 球队 多对多归属（新增）

描述的是 `PlayerProfile` 与 `TeamProfile` 之间的归属关系，与多角色用户体系独立。

**关系语义**：一个球员可隶属于多支球队；一支球队可拥有多个球员。

**加入方式（V3 MVP）**：
- **邀请制**：球队管理成员发起邀请 → 球员在「我的 → 通知」中接受/拒绝。
- 申请制（球员主动申请加入）列为 Follow-up，不在本期。

**退出**：
- 球员可随时退出所属球队。
- 球队可从成员列表中移除球员。

**展示**：
- 球员主页：列出所属球队（点击跳转球队主页），可为空，不影响档案完成度。
- 球队主页：成员列表沿用 V2 的球员列表组件。

### 2.3 球队内部角色

**V3 初期**：所有球队成员权限相同，均可发布职位 / 查看投递 / 编辑球队资料 / **邀请球员加入**。

**不做**：领队 / 总经理 / 教练 等精细化角色权限。列为 Follow-up，由 YUDONG 与高老板后续讨论。

---

## § 3. 核心功能

### 3.1 职位发布（取代 V2「赛事」）

**目的**：球队主动发布招募需求，球员主动浏览并投递。定位类似猎聘的职位发布。

**发布方**：仅球队角色可发布（multi-role 用户以 `activeRole=team` 切入时）。

**字段清单（V3 初版）**：

| 字段 | 类型 | 必填 | 备注 |
|---|---|---|---|
| 职位标题 | string (≤30) | ✓ | 例「中场招募 / 业余联赛」 |
| 招募位置 | multi-select | ✓ | 复用 Position 字典 |
| 招募人数 | int (1-20) | ✓ | |
| 薪资范围 | object{ min, max, unit } | ✗ | unit ∈ {月, 场, 季度}；空=面议 |
| 常驻地 | 地区选择 | ✓ | 省市二级 |
| 能力要求 | text (≤500) | ✗ | |
| 球队介绍 | text (≤500) | — | 默认回填球队简介，可覆盖 |
| 关联赛事 | relation → Match | ✗ | 仅能选择本队已录入的 Match |
| 截止日期 | date | ✗ | 过期自动 `closed` |

**状态机**：

```
draft ──发布──▶ published ──手动关闭/过期──▶ closed
                     │
                     └──审核不通过──▶ draft（带审核备注）
```

- `draft`：仅发布者可见。
- `published`：发现页可见（需 `auditStatus=1`）。
- `closed`：不在发现页出现；已投递的球员仍可在「我的 → 投递」中访问历史聊天。

**审核**：继承 V2 审核机制，`auditStatus` 字段（0=未审，1=通过）。未过审不上发现页。

**字段清单最终确认**：由 21 会后整理发给 YUDONG（会议待办）。

---

### 3.2 球队参赛信息（原赛事的新形态）

**数据**：`Match` entity 保留，字段不变。

**展示**：仅在球队主页上，以三色标签呈现球队参与的比赛。

| 状态 | 判定条件 | 视觉 |
|---|---|---|
| 进行中 | `start ≤ now ≤ end` | 品牌强调色 |
| 准备中 | `start > now` | 中性色 |
| 已完结 | `end < now` | 灰色 |

**无独立发现入口**：V2 的「赛事」tab 删除，发现页不出现赛事列表。

**赛事报名流程**：删除。「我的 → 赛事报名」入口取消。

**管理后台**：CRUD 保留，admin 可代为录入。

---

### 3.3 聊一聊（首回复门槛）

**机制**：发起方向陌生对象（无历史会话）发送第一条消息后，在对方**回复之前**不能再发第二条。对方一旦回复，状态永久解锁，后续无限制。

**状态机（per conversation）**：

```
(空会话) ──A 发第一条──▶ pending ──B 回复──▶ active
                                          (active 永久状态，不回退)
```

**阻拦策略（pending 状态）**：
- 普通消息输入框禁用，提示「等待对方回复后才能继续聊天」。
- 允许发送的消息类型：**仅一键投简历**（见 3.4）。投简历算作首轮邀约的一部分，不视为突破门槛。
- 其他类型（图片、语音、链接、表情）在 pending 状态下全部禁用。

**门槛解除后**：所有消息类型放开。

**特殊情形**：
- 若一方删除会话再重新发起，视为新会话，重新进入 pending。
- 若对方拉黑发起方，发起方在 pending 状态下永远无法继续。

**实现指引**：保留腾讯 IM 作为消息通道，门槛由自家后端校验——通过腾讯 IM 的**「发送前回调」(beforeSendMsg Webhook)** 在消息转发前调用 NestJS 接口，后端维护 `ConversationState.isFirstReply` 字段并返回 allow/deny。不前端拦截（可绕过），不迁移 IM。

---

### 3.4 一键投简历

**入口**：聊天窗口底部「+」菜单中的「投简历」按钮。

**可见性规则**：按钮仅在以下情形下显示：
- 聊天上下文携带 `jobId`（从职位详情页的「联系」进入）；或
- 发送方 `activeRole = player` 且对方**持有** `team` 角色（即聊天对象代表一支球队）。

球员↔球员私聊、球队→球员私聊不显示该按钮。对方是否持有 team 角色以 `UserRole` 表为准，与其当前 `activeRole` 无关。

**两种投递选项**（用户二选一）：

| 选项 | 载体 | 内容 |
|---|---|---|
| 状态图 | 图片消息 | 复用 V2 状态图（概要版） |
| 完整简历 | 链接卡片消息 | 跳转发送方的球员档案页（`/pages/player/detail?id=<playerId>`） |

**重要**：「完整简历」= 球员档案页链接，**不新建简历实体**，不生成新图片。球员档案页已具备 PII 字段的展示级脱敏，链接外发不带来额外隐私风险。

**投递记录（Application）**：发送任一选项即创建一条 `Application` 记录。

**职位归属**：
- 若聊天上下文**携带 `jobId`**（用户从「职位详情 → 联系」进入会话）：Application 与该 Job 关联，`application.jobId = <该职位>`。
- 若从球队主页或球员主页直接私聊（无 jobId）：Application 仅记录 `teamId`，`jobId = null`。

**职位详情 → 私聊入口**：球队的每条 Job 详情页底部「联系」按钮在创建 / 复用会话时附带 `jobId`，用于投递归属。

**实现指引**：用腾讯 IM 的**自定义消息类型（Custom Elem）**承载投简历消息，payload 示例 `{ type: 'resume_link' | 'status_image', playerId, jobId? }`；前端渲染成卡片，点击跳档案页或展示状态图。发送时由客户端调用 NestJS `/chat/applications` 接口同步 insert `Application` 记录（`conversationId` 取 IM 会话 ID，便于「我的 → 投递」里回跳会话）。

---

### 3.5 谁看过我（球队维度）

**统一粒度：球队**。不展示个人球员浏览者。

**球员视角**：看到「哪些球队」查看过我的档案。按球队聚合，列表项为球队名 + 最近浏览时间。

**球队视角**：看到「哪些球员」查看过球队主页。列表项为球员名 + 最近浏览时间。

**计入规则**：
- 同一浏览者 24 小时内多次浏览，只计最后一次。
- 未注册的游客浏览不计入。
- 列表按最近浏览时间倒序，默认展示最近 30 天。

**隐私**（V3 MVP）：
- 不提供隐身浏览。
- 不提供「清空浏览记录」（个人可视，但系统保留用于聚合）。
- 这些列为 Follow-up。

---

### 3.6 身份切换

直接引用 [`2026-04-19-multi-role-user-design.md`](../superpowers/specs/2026-04-19-multi-role-user-design.md)。

**V3 相关补充**：切换身份后的入口差异如下。

| activeRole | 可见能力 |
|---|---|
| `player` | 浏览职位 / 投递简历 / 看「谁看过我（球队维度）」 / 多球队归属列表 |
| `team` | 发布职位 / 接收投递 / 看「谁看过我（球员维度）」 / 邀请球员 |
| `admin` | 跳转 web 管理后台（不在小程序内操作） |

---

### 3.7 引导注册

**策略沿用 V2**：游客可浏览概览；触发「动作」时强制引导注册。

**V3 新增/确认的触发点**：

| 动作 | V2 | V3 |
|---|---|---|
| 进入球员详情 | 拦截 | 保留 |
| 进入球队详情 | 拦截 | 保留 |
| 进入**职位详情** | — | **新增** |
| 发起私聊 | 拦截 | 保留 |
| **一键投简历** | — | **新增**（聊天已登录，但投递动作再次确认登录态） |
| 收藏 | 拦截 | 保留（扩展到职位） |
| 查看「谁看过我」 | — | **新增** |
| 切换身份 | — | **新增**（隐含已登录，此项仅做防御） |

**实现**：扩展 V1 已有的 `app/src/utils/guestGuard.ts`，不重写机制。

---

### 3.8 首页广告位

**形态**：首页顶部可滚动横幅（banner），点击跳转。

**实现方案**：简易 CMS。admin panel 新增「广告位」CRUD，支持字段：

- 图片 URL（admin panel 上传）
- 跳转类型：`external` / `job` / `team`
- 跳转值：外链 URL / Job ID / Team ID
- 排序权重
- 启用开关
- 生效时间窗（可选 `startAt` / `endAt`）

**小程序侧**：启动时拉取启用中的 banner 列表，按 `sortOrder` 展示；时间窗过期的 banner 不返回。

**跳转登录态**：游客点 banner 若跳转至需登录的详情页，走 §3.7 的引导注册流程。

---

## § 4. 页面结构调整

### 4.1 首页 / 发现

- **顶部**：可滚动广告位（§3.8）
- **三 Tab**：**职位** / 球员 / 球队（默认落 tab = 职位）
- **赛事 tab**：删除

**筛选器变化**：
- 新增「职位」筛选器（按位置 / 地区 / 薪资）。
- 球员 / 球队筛选沿用 V2，修复会议中列出的 bug（独立 bugfix-list 文档）。

### 4.2 「我的」页面

| 区块 | V2 | V3 |
|---|---|---|
| 我的档案 | ✓ | 保留 |
| 赛事报名 | ✓ | **移除** |
| 收藏 | ✓ | 保留；扩展支持「收藏的职位」 |
| 投递 | — | **新增**（见下） |
| 谁看过我 | — | **新增**（§3.5） |
| 状态图 | ✓ | 保留 |
| 常用功能（身份切换 / 设置） | ✓ | 保留 |

**「投递」列表项规范**：
- 左侧：职位标题 + 球队名（若 `jobId=null` 显示「直投 · 球队名」）
- 右侧：投递时间 + 最近一条消息摘要 + 未读红点
- 点击 → 进入该投递关联的聊天会话

### 4.3 球员主页

- **常驻地**：新增必填字段，替代原「所属球队」的强制显示位置。
- **所属球队**：列表展示；可为空；不影响档案完成度。
- **生涯履历**：bug 修复（支持多段经历 / 可编辑字段完整显示）→ 见 bugfix-list。
- **必填项星号**：UI 恢复 → 见 bugfix-list。

### 4.4 球队主页

- **参赛信息**：三状态标签（§3.2）。
- **成员列表**：沿用 V2。
- **右上角「联系」按钮**：游客拦截 / 登录后进入私聊（不携带 `jobId`）。
- **「发布职位」入口**：仅 `activeRole=team` 且为该队成员时可见。

### 4.5 职位详情页（新页面）

**路径**：`/pages/job/detail?id=<jobId>`

**内容**：
- 完整职位字段（§3.1 字段清单）。
- 发布球队简介 + 入口链接（跳球队主页）。
- 关联赛事（若有）以三状态标签展示。

**底部吸底条**：
- 「联系」按钮 → 携带 `jobId` 进入私聊（Q4-A 的闭环）。
- 「收藏」按钮 → 加入「我的 → 收藏」。

**访问控制**：游客点详情页拦截（§3.7 新增触发点）。

---

## § 5. 数据模型变化（Schema Delta vs V2）

### 5.1 新增表

```prisma
model Job {
  id              Int       @id @default(autoincrement()) @db.UnsignedInt
  teamId          Int       @map("team_id") @db.UnsignedInt
  title           String    @db.VarChar(60)
  positions       Json                              // Position ID 数组
  headcount       Int       @db.UnsignedTinyInt
  salaryMin       Int?      @map("salary_min")
  salaryMax       Int?      @map("salary_max")
  salaryUnit      String?   @map("salary_unit") @db.VarChar(10)  // month/match/season
  location        String    @db.VarChar(50)
  requirements    String?   @db.Text
  description     String?   @db.Text
  matchId         Int?      @map("match_id") @db.UnsignedInt
  deadline        DateTime?
  status          String    @db.VarChar(20)                      // draft/published/closed
  auditStatus     Int       @default(0) @map("audit_status") @db.TinyInt
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  team            TeamProfile   @relation(fields: [teamId], references: [id])
  match           Match?        @relation(fields: [matchId], references: [id])
  applications    Application[]

  @@index([teamId])
  @@index([status, auditStatus])
  @@map("job")
}

model Application {
  id             Int       @id @default(autoincrement()) @db.UnsignedInt
  playerId       Int       @map("player_id") @db.UnsignedInt
  jobId          Int?      @map("job_id") @db.UnsignedInt        // null = 未关联职位的直投
  teamId         Int       @map("team_id") @db.UnsignedInt       // 冗余，便于按球队聚合
  resumeType     String    @map("resume_type") @db.VarChar(20)   // status_image / profile_link
  conversationId String?   @map("conversation_id") @db.VarChar(80)
  createdAt      DateTime  @default(now()) @map("created_at")

  player         PlayerProfile @relation(fields: [playerId], references: [id])
  job            Job?          @relation(fields: [jobId], references: [id])
  team           TeamProfile   @relation(fields: [teamId], references: [id])

  @@index([playerId, createdAt])
  @@index([jobId])
  @@index([teamId])
  @@map("application")
}

model TeamMember {
  id         Int       @id @default(autoincrement()) @db.UnsignedInt
  teamId     Int       @map("team_id") @db.UnsignedInt
  playerId   Int       @map("player_id") @db.UnsignedInt
  status     String    @default("pending") @db.VarChar(20)  // pending/active
  invitedBy  Int?      @map("invited_by") @db.UnsignedInt
  invitedAt  DateTime  @default(now()) @map("invited_at")
  joinedAt   DateTime? @map("joined_at")                    // 接受邀请时写入

  team       TeamProfile   @relation(fields: [teamId], references: [id])
  player     PlayerProfile @relation(fields: [playerId], references: [id])

  @@unique([teamId, playerId])
  @@index([playerId, status])
  @@map("team_member")
}

model ProfileView {
  id         Int      @id @default(autoincrement()) @db.UnsignedInt
  viewerId   Int      @map("viewer_id") @db.UnsignedInt          // User.id
  viewerRole String   @map("viewer_role") @db.VarChar(20)        // player/team
  targetId   Int      @map("target_id") @db.UnsignedInt
  targetType String   @map("target_type") @db.VarChar(20)        // player/team
  viewedAt   DateTime @default(now()) @map("viewed_at")

  @@index([targetId, targetType, viewedAt])
  @@index([viewerId, viewedAt])
  @@map("profile_view")
}

model AdBanner {
  id        Int       @id @default(autoincrement()) @db.UnsignedInt
  imageUrl  String    @map("image_url") @db.VarChar(500)
  linkType  String    @map("link_type") @db.VarChar(20)          // external/job/team
  linkValue String    @map("link_value") @db.VarChar(500)
  sortOrder Int       @default(0) @map("sort_order")
  enabled   Boolean   @default(true)
  startAt   DateTime? @map("start_at")
  endAt     DateTime? @map("end_at")
  createdAt DateTime  @default(now()) @map("created_at")

  @@index([enabled, sortOrder])
  @@map("ad_banner")
}
```

### 5.2 保留不变

- `Match`（字段不变，语义降级为球队子资源）
- `PlayerProfile` / `TeamProfile`
- `User` / 字典表（Position / TacticalRole / Competition / RoleCategory）
- 审核相关：`AuditLog`、`PlayerDraft`、`ImageBackup`、`FileRecord`

### 5.3 引用其他 spec

`UserRole` 表及 `User.userType` 的语义变化见 [`multi-role-user-design.md`](../superpowers/specs/2026-04-19-multi-role-user-design.md)。

### 5.4 字段扩展（PlayerProfile）

| 字段 | 类型 | 必填 | 备注 |
|---|---|---|---|
| `residenceLocation` | `VARCHAR(50)` | ✓（V3 新用户）| 新增，常驻地（省市二级） |

**对存量用户的兼容**：`residenceLocation` 对已建档用户不回填，允许为 NULL；在 V3 上线后用户下次进入档案编辑页时通过「资料不完整」提示（见 bugfix-list §3.2）引导补充。

**`latestTeam` 字段（现有）**：V2 的 `PlayerProfile.latestTeam`（`varchar(100)` 自由文本）继续保留作为「最近效力球队」的历史记录字段，不删除。V3 新增的球队归属关系由 `TeamMember` 表承载，语义不同，两者共存。

---

## § 6. 不做（Not in scope）

- 球队内部角色权限细分（领队 / 总经理 / 教练 等）
- 「资讯」类信息发布
- 赛事报名流程（**删除**）
- 用户自定义状态图模板（降级为 Follow-up）
- 隐身浏览（「谁看过我」的反向屏蔽）
- 申请制加入球队（V3 仅邀请制）
- 职位推荐 / 匹配算法（平台不介入撮合）
- 独立「简历」entity（完整简历 = 档案链接）
- 职位端数据看板（球队侧的投递漏斗分析）

---

## § 7. 成功指标

| 目标 | 指标 | 阈值 |
|---|---|---|
| 职位发布被采纳 | 上线 30 天内发布职位数 | ≥ 20 |
| 投递漏斗通畅 | 职位详情 → 投递转化率 | ≥ 10% |
| 首回复门槛不劝退 | 首条消息 → 对方回复率 | ≥ 40% |
| 多球队归属真实 | 多球队球员占比 | ≥ 5% |
| 谁看过我有吸引力 | 页面访问 DAU / 注册用户 | ≥ 15% |
| 广告位有效 | 顶部 banner CTR | ≥ 3% |
| 引导注册不激进 | 游客 → 注册转化率 | ≥ 30% |

> **指标口径说明**：V2 PRD 的「打开小程序 → 完成注册 ≥ 60%」涵盖所有首次访问用户。V3 启用游客浏览后，该口径不再适用；本表「游客 → 注册转化率」指**游客触发了需登录动作后**完成注册的比例，分母更窄，30% 属正常水位。

---

## 实施进度

- **P1（职位发布）** — Implemented 2026-04-22 on `feat/p1-job-posting`. Plan: [`docs/superpowers/plans/2026-04-21-job-posting.md`](../superpowers/plans/2026-04-21-job-posting.md). Decisions: [`docs/superpowers/plans/2026-04-21-job-posting-decisions.md`](../superpowers/plans/2026-04-21-job-posting-decisions.md).
- **P2（一键投简历 + 首回复门槛）** — Implemented 2026-04-22 on `feat/v3-p2-p6-all`. Plan: [`docs/superpowers/plans/archive/2026-04-22-p2-applications-and-reply-gate.md`](../superpowers/plans/archive/2026-04-22-p2-applications-and-reply-gate.md).
- **P3（多球队归属 + 常驻地）** — Implemented 2026-04-22 on `feat/v3-p2-p6-all`. Plan: [`docs/superpowers/plans/2026-04-22-p3-multi-team-membership.md`](../superpowers/plans/2026-04-22-p3-multi-team-membership.md).
- **P4（谁看过我）** — Implemented 2026-04-22 on `feat/v3-p2-p6-all`. Plan: [`docs/superpowers/plans/2026-04-22-p4-profile-views.md`](../superpowers/plans/2026-04-22-p4-profile-views.md).
- **P5（首页广告位 + CMS）** — Implemented 2026-04-22 on `feat/v3-p2-p6-all`. Plan: [`docs/superpowers/plans/2026-04-22-p5-ad-banner.md`](../superpowers/plans/2026-04-22-p5-ad-banner.md).
- **P6（球队参赛三状态标签）** — Implemented 2026-04-22 on `feat/v3-p2-p6-all`. Plan: [`docs/superpowers/plans/2026-04-22-p6-team-match-status.md`](../superpowers/plans/2026-04-22-p6-team-match-status.md).

---

## § 8. 遗留议题（Follow-ups）

- 球队内部角色权限分化（YUDONG × 高老板 会后讨论）
- 自定义状态图模板（管大星 设计；会议纪要 §3/§4）
- 「一键投简历」信息项勾选 UI（与状态图定制化复用）
- 申请制加入球队（对立于邀请制，V4 可能引入）
- 投递数据看板（球队侧的漏斗分析）
- 「谁看过我」的隐身浏览与清空记录
- V1 UI / bug 修复清单 → 独立文档 [`../bugs/2026-04-21-bugfix-list.md`](../bugs/2026-04-21-bugfix-list.md)

---

## 附录 A：待会议后确认的字段

- **3.1 职位发布字段最终清单**：由 21 会后整理发给 YUDONG（会议纪要 §1 / §2 / §3 共同待办）。以上 §3.1 字段清单为工程侧的初版建议，最终以 21 的交付为准。

## 附录 B：术语表（V3 新增）

| 术语 | 说明 |
|------|------|
| 职位发布（Job） | 球队在平台主动发布的招募需求，V3 取代 V2 的赛事概念成为主干内容 |
| 投递（Application） | 球员通过聊天的「一键投简历」发送状态图或完整档案链接，并形成一条投递记录 |
| 首回复门槛 | 发起方在陌生会话中发送第一条消息后，对方回复前不可再发第二条的反骚扰机制 |
| 完整简历 | 指向球员档案页的链接（不是独立 entity） |
| 三状态赛事 | 球队主页上的参赛信息按 进行中 / 准备中 / 已完结 分组展示 |
| 多角色用户 | 一个手机号可同时持有 player / team / admin 角色，见 multi-role spec |
| 多球队归属 | 一个球员可隶属多支球队的 N:M 关系 |
