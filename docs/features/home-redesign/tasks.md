# 首页重设计 — Implementation Tasks

> **Feature**: home-redesign  
> **Design**: [design.md](design.md)  
> **Created**: 2026-03-15

---

## Tasks

### Phase 1: Shared SCSS & Card Base Styles

**Status**: Completed  
**Progress**: 5/5 tasks complete (100%)  
**Phase Started**: TBD  
**Phase Completed**: TBD

- [ ] 1.0 Create shared card SCSS and update page background styles
  - **Relevant Documentation:**
    - `docs/features/home-redesign/design.md` — Feature requirements, card visual specs, NutUI component plan
    - `docs/engineering/design-system.md` — Project design system and visual conventions
    - `AGENTS.md` — Project architecture, NutUI conventions, styling rules
  - [ ] 1.1 Update `app/src/pages/home/home.scss` — page-level styles
    - Add `.page` background `#f5f5f5` (gray background to contrast white cards)
    - Add `.card` shared class: `background: #fff`, `border-radius: 24px` (12px design), `padding: 24px 32px` (12px 16px design), `margin: 0 24px 24px`, `box-shadow: 0 2px 8px rgba(0,0,0,0.04)`
    - Add `.card__header` row: flex, justify-content space-between, align-items center
    - Add `.card__title`: `font-size: 32px`, `font-weight: 600`, `color: #111827`
    - Add `.card__desc`: `font-size: 24px`, `color: #6b7280`, `margin-top: 8px`
    - Add `.card__footer` row: flex, justify-content space-between, align-items center, `margin-top: 16px`
    - Add `.card__location`: `font-size: 22px`, `color: #9ca3af`, text-align right
    - Target: ≤30 lines of SCSS total for card styles
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.2 Add `.grid-icon` styles for quick-action icons
    - Add `.grid-icon`: `width: 80px`, `height: 80px`, `border-radius: 50%`, `background: var(--tifo-color-primary-light-pressed, #e0f5ea)`, flex center
    - Icon color uses `var(--tifo-color-primary-icon, #00a85c)`
    - Add to `home.scss` (~4 lines)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.3 Add `.sub-tabs` style override for secondary Tabs (赛事内嵌)
    - Use NutUI CSS variable `--nutui-tabs-titles-font-size: 24px` scoped to `.sub-tabs` wrapper class
    - Keep minimal — just font size differentiation from primary tabs
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.4 Verify `pnpm run build:weapp` compiles with no SCSS errors
    - Run `pnpm run build:weapp` from `app/`
    - Confirm no compilation errors
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 1.5 Create phase completion summary
    - Create `docs/tasks/TASK-1.0-SHARED-SCSS-CARD-STYLES-COMPLETION-SUMMARY.md`
    - Include: SCSS classes added, line count, build verification result
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 2: Rich Card Components (PlayerCard, TeamCard, MatchCard)

**Status**: Completed  
**Progress**: 6/6 tasks complete (100%)  
**Phase Started**: TBD  
**Phase Completed**: TBD

- [ ] 2.0 Upgrade PlayerCard, TeamCard, and create MatchCard with BOSS-style rich layout
  - **Relevant Documentation:**
    - `docs/features/home-redesign/design.md` — Section 4.7 card layouts, NutUI component mapping
    - `AGENTS.md` — NutUI conventions (prefer component props, Space for tag groups, Row+Col for proportional layout)
  - [ ] 2.1 Upgrade `app/src/components/player-card/player-card.tsx`
    - Replace `Cell`-based layout with rich card structure using `.card` wrapper class
    - **Line 1** (header): `Row`+`Col` — left: `player.realName` (bold 32px), right: `Tag type="primary"` with `careerStatus`
    - **Line 2** (desc): text showing `positions | hukouProvince | height·weight`
    - **Line 3** (tags): `Space` wrapping up to 3 `Tag` components from `matchTypes` array (parse with `parseJsonArray` if string)
    - **Line 4** (footer): `Row`+`Col` — left: `Avatar size="small"` + user name/latestTeam, right: city text (`.card__location`)
    - Import `Row`, `Col`, `Tag`, `Avatar`, `Space` from `@nutui/nutui-react-taro`
    - Keep existing `PlayerCardProps` interface and `onClick` prop
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.2 Upgrade `app/src/components/team-card/team-card.tsx`
    - Replace `Cell`-based layout with rich card structure using `.card` wrapper class
    - **Line 1** (header): `Row`+`Col` — left: `teamName (teamShortName)`, right: `Tag` with first `registrationType`
    - **Line 2** (desc): `locationProvince | first competition`
    - **Line 3** (tags): `Space` wrapping `Tag` components from `registrationTypes`, optionally `hasBusinessEntity` tag
    - **Line 4** (footer): `Row`+`Col` — left: `Avatar` (logoUrl or initial), right: `locationCity` (`.card__location`)
    - Keep existing `TeamCardProps` interface and `onClick` prop
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.3 Create `app/src/components/match-card/match-card.tsx` (NEW)
    - Create new component file
    - Props: `{ match: Match; onClick?: () => void }`
    - **Line 1** (header): `Row`+`Col` — left: `homeTeamShort vs awayTeamShort` (or score if available), right: `Tag` with `status` (色: 未开始=default, 进行中=primary, 已结束=gray)
    - **Line 2** (desc): `competition` + optional ` · 第${round}轮`
    - **Line 3** (info): `matchDate matchTime venue`
    - **Line 4** (footer): `Row`+`Col` — left: `Tag` with `competitionType`, right: `city` (`.card__location`)
    - Import `Match` type from `@/types`
    - Use `.card` wrapper class from `home.scss` (import via relative path or shared style)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  > **Parallel Group A** (tasks 2.1, 2.2, 2.3 are independent — each modifies a separate component file):
  > - 2.1 PlayerCard upgrade
  > - 2.2 TeamCard upgrade
  > - 2.3 MatchCard creation

  - [ ] 2.4 Verify all three card components compile — run `pnpm run build:weapp`
    - Confirm no TypeScript or SCSS errors
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 2.5 Create phase completion summary
    - Create `docs/tasks/TASK-2.0-RICH-CARD-COMPONENTS-COMPLETION-SUMMARY.md`
    - Include: components modified/created, NutUI components used, design compliance
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 3: AppTabbar & FilterPanel Updates

**Status**: Completed  
**Progress**: 5/5 tasks complete (100%)  
**Phase Started**: TBD  
**Phase Completed**: TBD

- [ ] 3.0 Update AppTabbar (remove 赛事, rename Sample) and extend FilterPanel for match type
  - **Relevant Documentation:**
    - `docs/features/home-redesign/design.md` — Section 4.6 FilterPanel, Section 4.9 AppTabbar
    - `AGENTS.md` — NutUI Tabbar conventions, component patterns
  - **Parallel Group A** (tasks 3.1 and 3.2 modify separate component files):
    - [ ] 3.1 Update `app/src/components/app-tabbar/app-tabbar.tsx`
      - Remove the `match` entry from the `tabs` array (key: `'match'`, title: `'赛事'`, url: `/pages/match/match`)
      - Rename `sample` tab title from `'Sample'` to `'发布动态'`
      - Update `TabKey` type: remove `'match'`
      - Keep icon assignments: 发现=Home, 消息=Comment, 我的=User, 发布动态=Fabulous
      - Result: 4 tabs — `home`, `chat`, `profile`, `sample`
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
    - [ ] 3.2 Update `app/src/components/filter-panel/filter-panel.tsx`
      - Extend `FilterPanelProps.type` to `'player' | 'team' | 'match'`
      - Add `type === 'match'` filter section:
        - `Cell title="状态"` with `Radio.Group`: 全部 / 未开始 / 进行中 / 已结束
        - Use `set('status', v)` to store in local filter state
      - Keep existing player/team filter sections unchanged
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD
  - [ ] 3.3 Verify build — run `pnpm run build:weapp`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 3.4 Create phase completion summary
    - Create `docs/tasks/TASK-3.0-TABBAR-FILTERPANEL-UPDATES-COMPLETION-SUMMARY.md`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 4: Home Page Integration

**Status**: Completed  
**Progress**: 6/6 tasks complete (100%)  
**Phase Started**: TBD  
**Phase Completed**: TBD

- [ ] 4.0 Rewrite `home.tsx` to integrate all components: 3-tab layout, Grid quick actions, match data, secondary tabs
  - **Relevant Documentation:**
    - `docs/features/home-redesign/design.md` — Sections 4.1–4.8 (full page structure, state management, data loading)
    - `AGENTS.md` — Taro lifecycle hooks, service layer patterns, state management
  - [ ] 4.1 Add match state and data loading to `home.tsx`
    - Change `TabType` to `'match' | 'team' | 'player'`
    - Change default tab to `'match'`
    - Add state: `matches: Match[]`, `matchPage: number`, `matchTotal: number`, `compType: string` (赛事二级筛选)
    - Add `loadMatches(page, type, reset)` function — calls `getMatches({ page, pageSize: 20, competitionType, keyword, ...filters })`
    - Import `getMatches` from `@/services/match.service`
    - Import `Match` type from `@/types`
    - Update `useLoad` to call `loadMatches(1, '', true)` (default tab is match)
    - Update `useReachBottom` to handle `tab === 'match'` case
    - Update `usePullDownRefresh` to handle `tab === 'match'` case
    - Update `handleTabChange` to handle 3 tabs (index 0=match, 1=team, 2=player), reset compType when switching away from match
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.2 Add SearchBar + Grid quick actions to JSX
    - Move `SearchBar` above Tabs (per design section 4.1 layout order: SearchBar → Grid → Tabs)
    - Update SearchBar placeholder: `搜索赛事` / `搜索球队` / `搜索球员` based on `tab`
    - Add NutUI `Grid` with `columns={3}` below SearchBar
    - 3 `GridItem` entries:
      - `附近球队`: icon `Location` from `@nutui/icons-react-taro`, wrapped in `.grid-icon` div, onClick → `setTab('team')` + set province filter
      - `今日赛事`: icon `Category`, onClick → `setTab('match')` + filter today's date
      - `热门球员`: icon `Star`, onClick → `setTab('player')`
    - Import `Grid`, `GridItem` from `@nutui/nutui-react-taro`
    - Import `Location`, `Category`, `Star` (or similar) from `@nutui/icons-react-taro`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.3 Update Tabs JSX for 3 tabs + match secondary tabs
    - Change `Tabs` to 3 `Tabs.TabPane`: 赛事 (index 0), 球队 (index 1), 球员 (index 2)
    - Update `onChange` handler to map indices: `0 → 'match'`, `1 → 'team'`, `2 → 'player'`
    - Inside match tab content area, add secondary `Tabs` wrapped in `.sub-tabs` class:
      - 4 `Tabs.TabPane`: 全部/职业/业余/校园
      - `onChange` → `setCompType(COMPETITION_TYPES[idx].value)` then `loadMatches(1, newType, true)`
      - `COMPETITION_TYPES` constant: `[{ label: '全部', value: '' }, { label: '职业', value: '职业' }, { label: '业余', value: '业余' }, { label: '校园', value: '校园' }]`
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.4 Update list rendering for all 3 tabs
    - **Match tab**: render `matches.map(m => <MatchCard key={m.id} match={m} onClick={() => navigateTo(detail url)} />)` or `EmptyState`
    - **Team tab**: render existing `teams.map(...)` with upgraded `TeamCard`
    - **Player tab**: render existing `players.map(...)` with upgraded `PlayerCard`
    - Import `MatchCard` from `@/components/match-card/match-card`
    - Add the outer page wrapper `<View className="page">` to apply background color
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.5 Final build verification and smoke test
    - Run `pnpm run build:weapp` — must succeed with 0 errors
    - Verify no TypeScript errors via IDE
    - Confirm all imports resolve correctly
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD
  - [ ] 4.6 Create phase completion summary
    - Create `docs/tasks/TASK-4.0-HOME-PAGE-INTEGRATION-COMPLETION-SUMMARY.md`
    - Include: final file change list, features integrated, build verification, any deviations from design
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

## Dependency Graph

```
Phase 1 (SCSS)
    ↓
Phase 2 (Card Components)  ←── depends on Phase 1 card classes
    ↓                           Parallel Group: 2.1 || 2.2 || 2.3
Phase 3 (Tabbar + Filter)  ←── independent of Phase 2, but logically sequential
    ↓                           Parallel Group: 3.1 || 3.2
Phase 4 (Home Integration) ←── depends on ALL above (uses all components)
```

**Phases 2 and 3 could run in parallel** since they modify independent component files. However, Phase 4 depends on both.

## Notes for Implementer

- **NutUI version**: `^3.0.19` — some components may have slightly different APIs than official 3.x docs. Verify locally.
- **pxtransform**: Design width is 375px. Use px values at 2x (e.g., `32px` in code = `16px` visual). NutUI `nut-*` selectors are excluded from transform.
- **Card SCSS reuse**: The `.card` class in `home.scss` is shared by PlayerCard, TeamCard, and MatchCard. Each card component imports `../../pages/home/home.scss` or use a shared card style file.
- **Grid icon names**: Verify icon names exist in `@nutui/icons-react-taro` — use `Location2`, `Category`, `StarN` etc. if exact names differ.
- **Match page retention**: `pages/match/match.tsx` is NOT deleted. It stays in `app.config.ts` for routing. Only the bottom tab shortcut is removed.
