# 首页统一筛选模式重设计

> **Feature**: home-filter-redesign  
> **Last Updated**: 2026-03-15  
> **Status**: Draft

---

## 1. Introduction / Overview

当前首页 [app/src/pages/home/home.tsx](app/src/pages/home/home.tsx) 已经合并了赛事、球队、球员三个 Tab，并具备搜索、快捷入口、筛选、虚拟列表等基础能力。但当前筛选交互仍然是页内展开式的简易面板，和目标参考图的使用方式存在明显差距：

- 顶部没有“地区摘要 + 搜索 + 快捷筛选入口”的统一条件栏
- 区域选择不是独立弹层，无法快速切换省市区
- 筛选面板没有左侧分类导航，无法承载更多维度
- 三类 Tab 的筛选交互外壳不统一，只是字段略有差异

本次设计的目标，是将首页三类 Tab 的筛选交互统一升级为接近 BOSS 直聘的模式：

- 三类 Tab 共享同一套筛选交互壳
- 三类 Tab 都支持地区入口
- 地区入口与完整筛选入口分离
- 筛选项按当前 Tab 切换，但面板结构保持一致
- 同时把需要的后端筛选参数扩展纳入设计，不把问题留给实现阶段临时判断

该设计是在既有首页卡片布局和 VirtualList 性能优化基础上继续演进，不重新拆分 home 页，不改动底部导航结构，不改变详情页跳转关系。

---

## 2. Goals

1. 将首页三类 Tab 的筛选交互统一为同一种顶部条件栏 + 双弹层模式。
2. 让用户可以更快地完成地区筛选、维度筛选和关键词搜索，而不是展开长表单逐项输入。
3. 保持现有首页的三 Tab 合并架构、卡片列表样式、VirtualList 滚动性能方案不变。
4. 明确前端新增状态、组件边界和后端筛选参数扩展，避免实现阶段反复返工。
5. 最大化复用 NutUI 和现有基础组件能力，减少无必要的自定义 UI 基建。

---

## 3. User Stories

- 作为首页用户，我希望在赛事、球队、球员三个 Tab 里看到相同结构的筛选入口，这样我不需要重新学习不同页面的交互。
- 作为首页用户，我希望点开“区域位置”后直接按省、市、区快速切换，而不是手动输入地区。
- 作为首页用户，我希望点开“筛选”后通过左侧分类快速定位到学历、薪资、位置、赛事状态等维度，而不是在一个长面板里上下找。
- 作为首页用户，我希望顶部条件栏能直接显示当前地区和筛选摘要，这样我能快速确认当前结果为什么被过滤。
- 作为产品和开发协作方，我希望前端筛选交互和后端接口能力一次对齐，这样实现时不会出现 UI 做了但接口不支持的空壳状态。

---

## 4. Functional Requirements

### FR-1: 首页三类 Tab 统一筛选壳

系统必须在首页的赛事、球队、球员三个 Tab 中使用统一的筛选交互结构。统一的是交互壳和视觉结构，不是筛选字段集合。

统一结构如下：

1. 顶部搜索区域保留。
2. 搜索区域下方新增“条件操作栏”。
3. 条件操作栏固定包含三个入口：地区摘要、区域位置、筛选。
4. 点击“区域位置”打开独立地区弹层。
5. 点击“筛选”打开独立多维筛选弹层。
6. 两个弹层都必须有底部固定操作区：清除、确定。

### FR-2: 顶部条件操作栏

系统必须把当前简单的 FilterPanel 入口替换为更接近参考图的条件栏。

条件栏结构要求：

1. 左侧展示当前地区摘要。
2. 中间保留关键词搜索能力。
3. 右侧展示两个轻量按钮：`区域位置`、`筛选`。
4. 条件栏必须位于 Tabs 下方、列表上方，且不进入 VirtualList 的滚动区域。
5. 条件栏在三类 Tab 中视觉和布局保持一致。

地区摘要展示规则：

1. 未选择时显示 `全国`。
2. 选择省后显示省名。
3. 选择到市后显示 `省 / 市` 或简化后的城市名，具体表现可在实现阶段按空间决定。
4. 选择到区后显示最细粒度摘要。

### FR-3: 区域位置弹层

系统必须为三类 Tab 提供统一的地区选择弹层，弹层交互参考用户提供截图。

地区弹层要求：

1. 以弹层形式出现，不使用页内展开。
2. 支持至少三级结构：省、市、区。
3. 三类 Tab 都提供地区入口。
4. 默认选项为“全国”。
5. 面板底部固定显示 `清除` 和 `确定` 按钮。
6. 点击 `清除` 后恢复到全国。
7. 点击 `确定` 后才真正提交筛选并刷新列表。
8. 弹层关闭后，顶部地区摘要同步更新。

交互兼容要求：

1. 如果当前项目已有 [app/src/components/region-picker/region-picker.tsx](app/src/components/region-picker/region-picker.tsx) 可复用能力，应优先扩展而不是新造一套完全独立逻辑。
2. 若现有地区数据仅支持省市，则设计允许先以省市落地，区县作为后续可扩展层级，但 UI 结构必须预留三级位。

### FR-4: 筛选弹层

系统必须将当前页内 FilterPanel 改造为独立筛选弹层，并采用左侧分类导航 + 右侧选项区的结构。

筛选弹层要求：

1. 以弹层形式展示，不占用列表垂直空间。
2. 左侧显示筛选分类导航。
3. 右侧显示当前分类下的选项块。
4. 选项优先使用可点击的块状按钮或标签，不使用大量输入框。
5. 底部固定显示 `清除` 和 `确定` 按钮。
6. 点击 `清除` 仅清除当前 Tab 的筛选条件，不影响其他 Tab。
7. 点击 `确定` 后提交筛选并刷新当前 Tab 第 1 页。

### FR-5: 各 Tab 的筛选分类

系统必须统一弹层结构，但允许不同 Tab 使用不同筛选分类集合。

#### FR-5.1 赛事 Tab

赛事 Tab 的筛选分类至少包括：

1. 区域位置
2. 赛事类型
3. 赛事状态
4. 时间范围或日期维度

说明：

1. 当前代码中已有二级赛事类型 Tabs。设计允许保留二级 Tabs，但筛选弹层中的“赛事类型”必须与二级 Tabs 的状态保持一致，不能出现两个互相打架的来源。
2. 如果实现阶段决定保留二级 Tabs，则应把弹层中的同字段视为同一状态源的另一种入口。

#### FR-5.2 球队 Tab

球队 Tab 的筛选分类至少包括：

1. 区域位置
2. 注册主体
3. 是否有工商主体
4. 当前参赛信息
5. 可选扩展项：成立时间、球队规模、活跃状态

说明：

1. 前四项与产品文档 [docs/product/prd.md](docs/product/prd.md#L196) 的基础筛选方向一致。
2. 若后端暂不支持扩展项，可先只设计前四项为必做，扩展项标记为后续能力。

#### FR-5.3 球员 Tab

球员 Tab 的筛选分类至少包括：

1. 区域位置
2. 场上位置
3. 比赛类型
4. 职业状态
5. 可参与类型
6. 可选扩展项：年龄段、身高段、教育背景

说明：

1. 前五项与产品文档 [docs/product/prd.md](docs/product/prd.md#L196) 的基础筛选方向一致。
2. 扩展项如果纳入实现，必须同步扩展接口；如果不纳入首期实现，必须在任务阶段明确降级。

### FR-6: Tab 间状态隔离

系统必须保证三类 Tab 的筛选状态彼此隔离。

具体要求：

1. 球队筛选条件不能污染球员或赛事。
2. 每个 Tab 都有自己的地区状态、筛选状态、分页状态。
3. 切换 Tab 时应恢复该 Tab 上次使用的筛选条件，而不是统一清空。
4. 每个 Tab 首次进入时加载默认条件下的第 1 页数据。
5. 用户在某个 Tab 里确认筛选后，返回该 Tab 时应看到一致的条件摘要和结果列表。

### FR-7: 搜索与筛选联动

系统必须定义搜索、地区和筛选项之间的联动规则。

联动规则如下：

1. 关键词搜索、地区选择、筛选弹层选项共同组成当前查询条件。
2. 点击搜索、点击地区确定、点击筛选确定，都应触发当前 Tab 重新加载第 1 页。
3. 地区弹层和筛选弹层的临时值在点击确定前不应污染已生效状态。
4. 点击清除后，当前弹层对应维度恢复默认值，并在确认后刷新列表。

### FR-8: 条件摘要展示

系统必须在首页显式展示当前生效条件，避免用户不知道为什么没有结果。

摘要要求：

1. 地区摘要始终在条件栏左侧展示。
2. 如空间允许，`筛选` 入口旁可以展示已选项数量，例如 `筛选(3)`。
3. 如当前 Tab 没有生效筛选项，显示默认文案，不显示数量。
4. 空状态组件继续使用现有模式，但文案应与筛选行为一致，例如 `请调整筛选条件`。

### FR-9: 与 VirtualList 和固定布局兼容

系统必须兼容已有首页的 VirtualList 架构。

具体要求：

1. 顶部条件栏、Tabs、弹层触发区必须位于列表滚动容器之外。
2. 弹层打开时不得破坏 VirtualList 的容器高度计算。
3. 弹层关闭后列表滚动位置保持不变，除非用户明确触发了重新搜索或重新筛选。
4. 不得把筛选内容重新改回页内展开式长面板。

### FR-10: 后端接口参数扩展纳入设计

系统必须把后端筛选能力扩展纳入本次设计，而不是仅做前端空壳。

#### FR-10.1 赛事接口

当前 [app/src/types/match.ts](app/src/types/match.ts#L21) 仅支持 `competitionType` 和 `status`。本次设计建议扩展 `GET /matches` 查询参数：

1. `province?: string`
2. `city?: string`
3. `district?: string`
4. `dateFrom?: string`
5. `dateTo?: string`
6. `keyword?: string`

#### FR-10.2 球队接口

当前 [app/src/types/team.ts](app/src/types/team.ts#L50) 支持 `province`、`city`、`registrationType`、`hasBusinessEntity`、`competition`、`keyword`。本次设计建议扩展：

1. `district?: string`
2. `registrationTypes?: string[]` 或后端兼容多值
3. `competitions?: string[]` 或后端兼容多值
4. `teamSize?: string`
5. `activeStatus?: string`

说明：

1. 如果后端不支持数组查询，可采用重复 query 参数或逗号拼接字符串，由任务阶段明确。
2. `teamSize`、`activeStatus` 属于扩展字段，若数据库没有对应字段，可在首期任务中下调优先级。

#### FR-10.3 球员接口

当前 [app/src/types/player.ts](app/src/types/player.ts#L97) 支持 `province`、`city`、`positionId`、`matchType`、`careerStatus`、`availabilityType`、`keyword`。本次设计建议扩展：

1. `district?: string`
2. `positionIds?: number[]` 或多值兼容
3. `matchTypes?: string[]` 或多值兼容
4. `availabilityTypes?: string[]` 或多值兼容
5. `ageMin?: number`
6. `ageMax?: number`
7. `heightMin?: number`
8. `heightMax?: number`
9. `educationStatus?: string`

说明：

1. 年龄段和身高段为扩展字段，属于增强筛选，不要求首期必须全部实现。
2. 多选筛选字段不应被简化为单选，除非任务阶段明确做了产品降级。

---

## 5. Non-Goals (Out of Scope)

1. 不重做首页卡片样式，不推翻现有 BOSS 风格卡片布局。
2. 不重构首页为三个独立页面。
3. 不改动球员详情、球队详情、赛事详情的主体信息架构。
4. 不引入推荐算法、排序权重、个性化召回。
5. 不实现地图页或附近定位地图模式。
6. 不在本次设计中要求改造底部 Tabbar。

---

## 6. Design Considerations

### 6.1 组件复用策略

优先复用现有组件和 NutUI 能力：

1. 复用 [app/src/components/region-picker/region-picker.tsx](app/src/components/region-picker/region-picker.tsx) 的地区数据与选择逻辑。
2. 复用 [app/src/components/multi-picker/multi-picker.tsx](app/src/components/multi-picker/multi-picker.tsx) 的多选模式，用于筛选项的多选分类。
3. 复用 [app/src/components/filter-panel/filter-panel.tsx](app/src/components/filter-panel/filter-panel.tsx) 的职责边界，但组件形态需要改造为弹层式筛选容器。
4. 继续优先使用 NutUI `Popup`、`Tabs`、`Cell`、`Button`、`Tag`、`Picker` 等组件。

### 6.2 建议的前端组件拆分

建议新增或重构为以下组件：

1. `HomeFilterBar`：顶部条件栏，负责地区摘要、区域位置入口、筛选入口。
2. `RegionFilterPopup`：地区弹层，负责省市区选择和确认。
3. `FilterPanel`：从页内展开块重构为统一筛选弹层容器。
4. `FilterSection`：弹层右侧的分类选项块，可复用于多种筛选分类。

### 6.3 视觉方向

视觉上应继续沿用当前首页的 BOSS 风格方向：

1. 操作栏轻量、扁平、留白充足。
2. 选项按钮使用浅灰底和选中高亮，不走表单输入风格。
3. 弹层底部操作区固定，避免长列表时按钮滚出可视区。
4. 左侧分类导航突出当前项，避免全量标签直接堆叠。

---

## 7. Technical Considerations

### 7.1 建议的状态结构

首页不应继续使用单一 `filters: Record<string, any>` 共享三类 Tab。建议改为按 Tab 拆分：

```ts
type HomeTab = 'match' | 'team' | 'player'

type RegionFilter = {
  province?: string
  city?: string
  district?: string
}

type HomeTabState = {
  keyword: string
  region: RegionFilter
  filters: Record<string, any>
}
```

建议状态形态：

```ts
const [tabState, setTabState] = useState<Record<HomeTab, HomeTabState>>({
  match: { keyword: '', region: {}, filters: {} },
  team: { keyword: '', region: {}, filters: {} },
  player: { keyword: '', region: {}, filters: {} },
})
```

### 7.2 类型定义更新

实现前需要同步更新：

1. [app/src/types/match.ts](app/src/types/match.ts)
2. [app/src/types/team.ts](app/src/types/team.ts)
3. [app/src/types/player.ts](app/src/types/player.ts)

前端服务层参数类型必须先扩展，再进行 UI 接入，避免出现组件状态和 service 参数不一致。

### 7.3 与现有赛事二级 Tabs 的关系

赛事二级 Tabs 当前已存在于 [app/src/pages/home/home.tsx](app/src/pages/home/home.tsx)。本次设计允许两种实现路线，但任务阶段必须二选一：

1. 保留二级 Tabs，把它们视为赛事类型的快捷入口。
2. 移除二级 Tabs，把赛事类型完全并入筛选弹层。

推荐优先方案：保留二级 Tabs，因为它是高频维度，适合做快捷切换；但需要和弹层里的同字段共享状态源。

### 7.4 后端改造范围

由于本次设计已明确纳入接口扩展，任务阶段必须覆盖：

1. 前端类型与 service 参数更新。
2. NestJS controller query DTO 更新。
3. service 查询条件构建更新。
4. Prisma 查询逻辑更新。
5. 必要时补充索引或查询兼容策略。

### 7.5 首层实现冻结结果

Last Updated: 2026-03-15

本次实际实现采用“首层真实闭环”策略，先完成有稳定数据来源和现有 schema 支撑的筛选能力，不把增强项提前做成空壳。

已实现的首层范围：

1. 首页三类 Tab 使用统一的顶部条件栏、地区弹层、筛选弹层。
2. 首页状态改为按 Tab 隔离，保留每个 Tab 的关键词、地区和筛选条件。
3. 球员支持 `district`、`positionIds`、`matchTypes`、`availabilityTypes`。
4. 球队支持 `district`、`registrationTypes`、`competitions`。
5. 赛事支持 `city`、`dateFrom`、`dateTo`、`keyword`。

本次明确降级的增强项：

1. 赛事的 `province` 和 `district` 未进入首层实现，因为当前 `match` schema 仅有 `city` 字段，没有稳定的省区数据来源。
2. 球员的年龄段、身高段、教育背景未进入首层实现，因为当前首页筛选场景缺少稳定且统一的查询契约。
3. 球队的规模、活跃状态未进入首层实现，因为当前 schema 没有对应字段。
4. 地区弹层视觉上保留了三级列结构，但当前仓库自带地区数据主要覆盖省/市，第三列暂作为结构预留。

### 7.6 兼容性与降级策略

如果某些扩展字段在当前数据库模型中没有稳定数据来源，本次设计允许分层交付：

1. 第一层：完成统一交互壳和当前已有字段的真实筛选闭环。
2. 第二层：补充多选字段的接口兼容。
3. 第三层：补充年龄、身高、教育等增强筛选。

但第一层交付时，UI 中不能出现点击后无效的假筛选项。

---

## 8. Success Metrics

1. 首页三类 Tab 都使用统一的地区入口和筛选弹层结构。
2. 用户可以在三个 Tab 中完成地区筛选、关键词搜索和多维筛选，并看到正确结果。
3. 切换 Tab 后，每个 Tab 的筛选状态独立保留。
4. 不破坏现有 VirtualList 的滚动性能和页面布局稳定性。
5. 设计产出的任务可以清晰拆分前端组件改造和后端接口扩展，不需要实现阶段重新澄清范围。

---

## 9. Open Questions

1. 赛事 Tab 是否保留现有二级 Tabs，还是完全并入新的筛选弹层，目前推荐保留，但尚未最终冻结。
2. 地区粒度首期是否真正落到区县，取决于现有地区数据源是否完整覆盖到三级。
3. 球员和球队的增强筛选项是否首期就做，还是在任务阶段分为 P1 / P2，需要结合后端数据可用性决定。
