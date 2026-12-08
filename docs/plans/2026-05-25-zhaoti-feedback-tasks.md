# 找踢讨论 2.0 — 任务拆解

> 反馈来源：[2026-05-25_找踢讨论2.0.md](../meeting/2026-05-25_找踢讨论2.0.md)
> 日期：2026-05-25

按优先级和影响范围分组。每项标注：**类型**、**文件位置**、**估算复杂度**（S=简单 / M=中等 / L=复杂）。

## 进度

| 任务 | 状态 | 提交 |
| --- | --- | --- |
| T1 球队保存按钮 | ✅ | `d3e05bb` |
| T2 生涯履历连续添加 | ✅ | `08b8fe7` |
| T3 全国下滑 | ✅ | `676d077` |
| T4 投递入口重复 | ✅ | 验证 |
| T5 球队状态图模板 | ✅ | `cb1b81d` + `343519f` |
| T6 谁看过我文案 | ✅ | 验证 |
| T7 球队搜索不稳定 | ✅ | `6f22a0b` |
| T8 现役/前职业/业余 | ✅ | `db36dd3` |
| T9 赛事置顶 | ✅ | `a15434b` |
| T10 发现页阴影/精简 | ✅ | `2afab28` |
| T11 全国合并进筛选 | ✅ | `73a52d4` |
| T12 赛事二级 + 自定义 | ✅ | 875c4fe |
| T13 可参与类型卡片展示 | ✅ | `aa19d90` |
| T14 球员认证长页 | 待办 | — |
| T15 球队参赛联赛二级 | ✅ | 875c4fe |

---


## P0 — Bug 修复（阻塞性，必须先做）

### T1. 球队编辑页缺少「保存」按钮 — 信息丢失 [L]
- **类型**：Bug，数据丢失
- **文件**：[app/src/pages/profile/team/form/form.tsx](../../app/src/pages/profile/team/form/form.tsx)
- **任务**：
  - 在页面底部添加 `Sticky Footer` + 「保存」按钮，调用现有提交逻辑
  - 拦截 `useDidHide` / 返回事件：若有未保存改动，弹 `Dialog` 确认
  - 修复"返回后信息丢失"——确认保存逻辑是否正确把所有字段写入

### T2. 球员「生涯履历」无法连续添加多段 [M]
- **类型**：Bug，交互
- **文件**：[app/src/components/career-editor/career-editor.tsx](../../app/src/components/career-editor/career-editor.tsx)、[app/src/pages/profile/player/edit/career/career.tsx](../../app/src/pages/profile/player/edit/career/career.tsx)
- **任务**：
  - 排查为何添加一段后不能继续追加；可能是 state reset / form key 复用问题
  - 改成「列表 + + 号按钮」模式：用户在同一页连续添加多段，无需返回重进
  - 三个 tab（职业 / 业余 / 校园）共用同一交互

### T3. 区域选择「全国」按键无法下滑（普遍性） [M]
- **类型**：Bug，控件
- **文件**：搜索 `RegionFilterPopup` / 全国选择组件
- **任务**：
  - 排查 Popup 内 ScrollView 是否 `scrollY` 缺失或高度未设定
  - 修复后回归所有用到该控件的入口（首页发现、筛选、球员录入、球队录入）

### T4. 「我的投递」入口重复 [S]
- **类型**：Bug，UI
- **文件**：[app/src/pages/profile/profile-grid-config.ts](../../app/src/pages/profile/profile-grid-config.ts) + profile 主页
- **任务**：定位重复入口，删除下面那个

### T5. 球队「我的状态图」错用球员模板 [S]
- **类型**：Bug，角色分支
- **文件**：[app/src/pages/profile/profile-grid-config.ts](../../app/src/pages/profile/profile-grid-config.ts:33)、`/pages/common/card/select/select`
- **任务**：球队角色进入「我的状态图」时加载球队卡片模板，而非球员模板

### T6. 「谁看过我」空状态文案错误 [S]
- **类型**：Bug，文案
- **文件**：[app/src/pages/profile/views/views.tsx](../../app/src/pages/profile/views/views.tsx)
- **任务**：根据当前角色切换："球队"角色 → "暂无球员访问"；"球员"角色 → "暂无球队访问"

### T7. 球队搜索结果不稳定 [M]
- **类型**：Bug，后端 / 接口
- **文件**：`server/src/modules/team/*`、`app/src/services/team.ts`
- **任务**：
  - 复现关键字搜不出的场景，加日志定位
  - 检查模糊匹配字段、字符 trim、大小写

---

## P1 — 文案修改 / 字段命名（成本低、价值高）

### T8. 「在役」→「现役/前职业/业余」三态 [M]
- **类型**：数据模型 + UI
- **影响**：Prisma schema、球员录入表单、名片卡、筛选
- **任务**：
  - **后端**：`PlayerProfile.careerStatus` 枚举改为 `current` / `former_pro` / `amateur`（迁移 + 历史数据转换）
  - **前端**：录入页选项调整 [app/src/pages/profile/player/edit/basic/basic.tsx](../../app/src/pages/profile/player/edit/basic/basic.tsx)
  - **名片卡**：[app/src/components/player-card/player-card.tsx](../../app/src/components/player-card/player-card.tsx) badge 文案与配色
  - **筛选**：home-filtering 的 `careerStatus` 选项同步

### T9. 「参赛信息」→「赛事」并置顶 [S]
- **文件**：[app/src/pages/home/home-filtering.ts](../../app/src/pages/home/home-filtering.ts)、[app/src/pages/home/home.tsx](../../app/src/pages/home/home.tsx:69)
- **任务**：
  - 重命名 section label（`competitions` 字段保留）
  - 调整 `buildFilterSections()` 顺序：赛事置于第一项

---

## P2 — 信息架构 / 功能增强

### T10. 「发现」页阴影 + 三按键精简 [S]
- **文件**：[app/src/pages/home/home.tsx](../../app/src/pages/home/home.tsx)、对应 scss
- **任务**：
  - 去除阴影 / 装饰背景
  - 精简顶部 Tab 区域，腾出垂直空间展示更多列表项

### T11. 「全国」合并进筛选 [M]
- **文件**：[app/src/pages/home/home.tsx](../../app/src/pages/home/home.tsx)、`FilterPanel`、`RegionFilterPopup`
- **任务**：
  - 区域选择从顶部独立按钮 → 移入筛选面板首项
  - 顶部腾出空间给更多筛选标签（或与 T10 联动）

### T12. 「赛事」二级层级 + 自定义比赛名称 [L]
- **类型**：数据模型 + 字典 + UI
- **影响**：
  - **后端**：`Competition` 字典增加 `parentId` 自关联 → 树形结构；`server/src/modules/dict/*` 接口返回树
  - **前端**：球队筛选 `FilterPanel`、球队录入 [app/src/pages/profile/team/form/form.tsx](../../app/src/pages/profile/team/form/form.tsx) 改成级联选择（如 NutUI `Cascader`）
  - **录入**：新增"自定义比赛名称"输入框，提交后写入 `TeamProfile.customCompetition`（新字段）
  - 数据：导入"省级足球联赛 → 苏超"等示例数据

### T13. 球员「可参与类型」多选 + 名片卡展示 [M]
- **文件**：录入页基础信息表单 + 名片卡
- **任务**：
  - 球员录入：`availabilityTypes` 改为多选（全职 / 周末 / 短期），写入 DB
  - 名片卡 [app/src/components/player-card/player-card.tsx](../../app/src/components/player-card/player-card.tsx) 增加 tag 区展示
  - 后端 schema 字段为数组（JSON 或字符串）— 确认 Prisma 现有结构

### T14. 球员「我的」整合「球员认证」长页面 [L]
- **类型**：信息架构重构
- **影响**：导航 + 5 个子页面合并
- **任务**：
  - 新建页面 `/pages/profile/player/edit/onboarding/onboarding.tsx`，按板块（基础信息 / 比赛位置 / 职业经历 / 高光与求职 / 教育与地区）分 section 渲染
  - 内部共享一个 form state；分 section 折叠 / 锚点导航
  - 基础信息 section 标必填
  - [app/src/pages/profile/profile-grid-config.ts](../../app/src/pages/profile/profile-grid-config.ts) 的 `PLAYER_MAIN_GRID` 改为单一「球员认证」入口
  - 保留旧子页面作为深链接（兼容老入口）或直接删除（需确认）

### T15. 球队「参赛联赛」二级选项 + 自定义 [M]
- 与 T12 共用数据源；同时改造球队录入表单
- **文件**：[app/src/pages/profile/team/form/form.tsx](../../app/src/pages/profile/team/form/form.tsx)

---

## 实施顺序建议

1. **第一轮（P0 Bug）**：T1, T2, T3, T4, T5, T6 — 用户体验阻塞项
2. **第二轮（轻量改动）**：T6, T9, T10 — 快速见效
3. **第三轮（数据模型）**：T8, T12（含 T15 数据部分）— Prisma 迁移 + 字典准备
4. **第四轮（架构重构）**：T11, T13, T14, T15 — UI 大改

---

## 依赖关系

```
T12 (赛事树) ──► T15 (球队录入二级)
T12          ──► T9 重排筛选时一起验证
T8 (现役迁移) ──► T13 (可参与类型) 一起在录入页验收
T14 (整合长页) ──► T1 (保存按钮模式可复用)
T3 (全国下滑) ──► T11 (合并进筛选) 前必须修
```

## 验收 / 测试

- 每项完成后跑 [app smoke](../../app/smoke/h5-smoke.spec.ts)
- 涉及 schema 的（T8, T12, T13）补充 server 单测
- T14 完成后做完整录入闭环回归
