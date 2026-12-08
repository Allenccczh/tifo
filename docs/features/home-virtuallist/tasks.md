# Home Page VirtualList Optimization — Tasks

> Generated from [design.md](design.md) on 2026-03-15

## Tasks

### Phase 1: CSS & Page Config

**Status**: Complete
**Progress**: 4/4 tasks complete (100%)
**Phase Started**: 2026-03-15 00:00:00 UTC+8
**Phase Completed**: 2026-03-15 00:01:00 UTC+8

- [x] 1.0 Update layout styles and page config for VirtualList scroll ownership
  - **Relevant Documentation:**
    - `docs/features/home-virtuallist/design.md` — FR-4 (CSS flex layout), §7.2 (page scroll disabled)
    - `docs/features/home-redesign/design.md` — Original home redesign decisions, BOSS-style card layout
    - `docs/engineering/design-system.md` — Design width (375px), pxtransform settings
    - `AGENTS.md` — Project overview, NutUI conventions, build commands

  - **Parallel Group A** (no dependencies between these two files):
    - [x] 1.1 Update `src/pages/home/home.scss` — flex full-height layout
      - Open `src/pages/home/home.scss`
      - In the `.page` rule:
        - Change `min-height: 100vh` to `height: 100vh`
        - Add `overflow: hidden` (prevents native page scroll — VirtualList handles its own scroll)
        - Keep `display: flex; flex-direction: column; box-sizing: border-box; background: #f5f5f5`
        - Remove `padding-bottom: 120px` (AppTabbar is position-fixed, and `flex: 1` on the list container will naturally stop above it)
      - Add a new `.list-container` rule:
        ```scss
        .list-container {
          flex: 1;
          overflow: hidden;
        }
        ```
      - Leave all other rules (`.card`, `.grid-icon`, `.sub-tabs`, etc.) unchanged
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD

    - [x] 1.2 Update `src/pages/home/home.config.ts` — disable native scroll features
      - Open `src/pages/home/home.config.ts`
      - Remove `enablePullDownRefresh: true` (PullToRefresh component replaces this)
      - Add `disableScroll: true` to prevent native page scrolling (VirtualList owns scrolling)
      - Final config should look like:
        ```ts
        export default definePageConfig({
          navigationBarTitleText: '发现',
          disableScroll: true,
        })
        ```
      - **Started**: TBD
      - **Completed**: TBD
      - **Duration**: TBD

  - [x] 1.3 Build check — verify SCSS and config changes compile
    - Run `pnpm run build:weapp` from `app/` directory
    - Verify exit code 0, no new errors
    - The page will look broken at this point (scroll disabled but VirtualList not yet added) — this is expected
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  - [x] 1.4 Create phase completion summary
    - Create `docs/tasks/TASK-1.0-HOME-VIRTUALLIST-CSS-CONFIG-COMPLETION-SUMMARY.md`
    - Include: files changed, SCSS rules added/modified, config changes
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

### Phase 2: VirtualList + PullToRefresh Integration

**Status**: Complete
**Progress**: 6/6 tasks complete (100%)
**Phase Started**: 2026-03-15 00:02:00 UTC+8
**Phase Completed**: 2026-03-15 00:05:00 UTC+8

> **Depends on**: Phase 1 complete (CSS layout and page config must be in place)

- [x] 2.0 Replace `.map()` rendering with VirtualList + PullToRefresh in `home.tsx`
  - **Relevant Documentation:**
    - `docs/features/home-virtuallist/design.md` — FR-1 through FR-6, §7.1 (scrollTop tracking), §7.3 (variable heights)
    - `docs/features/home-redesign/design.md` — Original home page card layout, tab structure, filter panel
    - `docs/engineering/architecture.md` — App-wide architecture patterns
    - `AGENTS.md` — NutUI conventions, component import patterns, Taro lifecycle hooks

  - [x] 2.1 Update imports and remove old scroll hooks
    - Open `src/pages/home/home.tsx`
    - **Add imports:**
      ```tsx
      import { VirtualList, PullToRefresh } from '@nutui/nutui-react-taro'
      ```
      (Add `VirtualList` and `PullToRefresh` to the existing NutUI import line that already has `Tabs, SearchBar, Grid, GridItem`)
    - **Add `useRef, useEffect`** to the React import (currently only `useState, useCallback`):
      ```tsx
      import { useState, useCallback, useRef, useEffect } from 'react'
      ```
    - **Remove `useReachBottom` and `usePullDownRefresh`** from the Taro import:
      ```tsx
      // Before:
      import Taro, { useLoad, useReachBottom, usePullDownRefresh } from '@tarojs/taro'
      // After:
      import Taro, { useLoad } from '@tarojs/taro'
      ```
    - **Delete** the entire `useReachBottom(() => { ... })` block (~8 lines)
    - **Delete** the entire `usePullDownRefresh(async () => { ... })` block (~10 lines, including `Taro.stopPullDownRefresh()`)
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  - [x] 2.2 Add isLoading ref, scrollTop state, and scrollTop tracking effect
    - **Add an `isLoading` ref** near the existing state declarations to debounce infinite-scroll fetches:
      ```tsx
      const isLoading = useRef(false)
      ```
    - **Add `scrollTop` state** for PullToRefresh integration:
      ```tsx
      const [scrollTop, setScrollTop] = useState(0)
      const listRef = useRef<any>(null)
      ```
    - **Add a `useEffect`** that attaches a scroll listener to VirtualList's internal scroll container, keyed on `tab` so it re-attaches when the tab changes:
      ```tsx
      useEffect(() => {
        const el = listRef.current?.querySelector('.nut-virtuallist-box')
        if (!el) return
        const handler = () => setScrollTop(el.scrollTop)
        el.addEventListener('scroll', handler, { passive: true })
        return () => el.removeEventListener('scroll', handler)
      }, [tab])
      ```
    - **Update each `load*` function** to set `isLoading.current = true` at the start and `isLoading.current = false` in the `finally` block. Currently they only use the `loading` state — the ref is needed because VirtualList's `onScroll` fires synchronously and state updates are batched. Example for `loadMatches`:
      ```tsx
      const loadMatches = useCallback(async (page: number, type: string, reset = false) => {
        if (isLoading.current) return   // ← guard added
        isLoading.current = true        // ← added
        setLoading(true)
        try {
          const res = await getMatches({ page, pageSize: 20, competitionType: type || undefined, ...filters })
          setMatches((prev) => reset ? res.items : [...prev, ...res.items])
          setMatchTotal(res.total)
          setMatchPage(page)
        } finally {
          setLoading(false)
          isLoading.current = false     // ← added
        }
      }, [filters])
      ```
      Apply the same pattern to `loadPlayers` and `loadTeams`.
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  - [x] 2.3 Create `itemRender` callbacks and `onScroll` / `onRefresh` handlers
    - **Add three `itemRender` callbacks** (one per tab). Each receives `(data, dataIndex, index)` and returns the corresponding card component. Handle the empty-state sentinel (`_empty` property) per FR-5:
      ```tsx
      const renderMatchItem = useCallback((data: any) => {
        if (data._empty) return <EmptyState title="暂无赛事" subtitle="请调整筛选条件" />
        return (
          <MatchCard
            match={data}
            onClick={() => Taro.navigateTo({ url: `/pages/match/detail/detail?id=${data.id}` })}
          />
        )
      }, [])

      const renderTeamItem = useCallback((data: any) => {
        if (data._empty) return <EmptyState title="暂无球队" subtitle="请调整筛选条件" />
        return (
          <TeamCard
            team={data}
            onClick={() => Taro.navigateTo({ url: `/pages/home/team-detail/detail?id=${data.id}` })}
          />
        )
      }, [])

      const renderPlayerItem = useCallback((data: any) => {
        if (data._empty) return <EmptyState title="暂无球员" subtitle="请调整筛选条件" />
        return (
          <PlayerCard
            player={data}
            onClick={() => Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${data.id}` })}
          />
        )
      }, [])
      ```
    - **Add three `onScroll` handlers** for infinite loading. These fire when VirtualList scrolls to the bottom:
      ```tsx
      const handleMatchScroll = useCallback(() => {
        if (isLoading.current || matches.length >= matchTotal) return
        loadMatches(matchPage + 1, compType)
      }, [matches.length, matchTotal, matchPage, compType, loadMatches])

      const handleTeamScroll = useCallback(() => {
        if (isLoading.current || teams.length >= teamTotal) return
        loadTeams(teamPage + 1)
      }, [teams.length, teamTotal, teamPage, loadTeams])

      const handlePlayerScroll = useCallback(() => {
        if (isLoading.current || players.length >= playerTotal) return
        loadPlayers(playerPage + 1)
      }, [players.length, playerTotal, playerPage, loadPlayers])
      ```
    - **Add three `onRefresh` handlers** that return a Promise (required by PullToRefresh):
      ```tsx
      const handleMatchRefresh = useCallback(() => {
        return loadMatches(1, compType, true) as Promise<any>
      }, [compType, loadMatches])

      const handleTeamRefresh = useCallback(() => {
        return loadTeams(1, true) as Promise<any>
      }, [loadTeams])

      const handlePlayerRefresh = useCallback(() => {
        return loadPlayers(1, true) as Promise<any>
      }, [loadPlayers])
      ```
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  - [x] 2.4 Replace the JSX list rendering block with VirtualList + PullToRefresh
    - **Locate the existing conditional list rendering** in the JSX return (the `{tab === 'match' ? ( ... ) : tab === 'team' ? ( ... ) : ( ... )}` ternary block, roughly 25 lines).
    - **Replace it entirely** with the following structure, wrapped in a `list-container` div with the ref:
      ```tsx
      <View className="list-container" ref={listRef}>
        {tab === 'match' ? (
          <PullToRefresh scrollTop={scrollTop} onRefresh={handleMatchRefresh}>
            <VirtualList
              list={matchList}
              itemHeight={160}
              itemEqual={false}
              overscan={5}
              itemRender={renderMatchItem}
              onScroll={handleMatchScroll}
            />
          </PullToRefresh>
        ) : tab === 'team' ? (
          <PullToRefresh scrollTop={scrollTop} onRefresh={handleTeamRefresh}>
            <VirtualList
              list={teamList}
              itemHeight={160}
              itemEqual={false}
              overscan={5}
              itemRender={renderTeamItem}
              onScroll={handleTeamScroll}
            />
          </PullToRefresh>
        ) : (
          <PullToRefresh scrollTop={scrollTop} onRefresh={handlePlayerRefresh}>
            <VirtualList
              list={playerList}
              itemHeight={160}
              itemEqual={false}
              overscan={5}
              itemRender={renderPlayerItem}
              onScroll={handlePlayerScroll}
            />
          </PullToRefresh>
        )}
      </View>
      ```
    - **Compute sentinel lists** above the return statement for empty-state support (FR-5). Add these three derived values before the `return`:
      ```tsx
      const matchList = matches.length === 0 && !loading ? [{ _empty: true }] : matches
      const teamList = teams.length === 0 && !loading ? [{ _empty: true }] : teams
      const playerList = players.length === 0 && !loading ? [{ _empty: true }] : players
      ```
    - The `<AppTabbar current="home" />` remains after the `list-container` div, unchanged.
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  - [x] 2.5 Build verification and smoke test
    - Run `pnpm run build:weapp` from `app/` directory
    - Verify exit code 0, no TypeScript or build errors
    - Check that `VirtualList` and `PullToRefresh` are included in the output bundle (search the dist output for `nut-virtuallist` class name)
    - If possible, open the WeChat DevTools and verify:
      - Match tab renders cards in a scrollable VirtualList
      - Switching to Team and Player tabs shows the correct cards
      - Scrolling to the bottom loads the next page
      - Pulling down at the top triggers a refresh
      - Empty state displays when no results match filters
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

  - [x] 2.6 Create phase completion summary
    - Create `docs/tasks/TASK-2.0-HOME-VIRTUALLIST-INTEGRATION-COMPLETION-SUMMARY.md`
    - Include: what was implemented, all files changed, VirtualList configuration chosen, PullToRefresh scrollTop tracking approach, any deviations from the design, testing done
    - **Started**: TBD
    - **Completed**: TBD
    - **Duration**: TBD

---

## Dependency Graph

```
Phase 1 (CSS + Config)
  ├── 1.1 home.scss ──┐
  │                    ├── 1.3 Build check → 1.4 Summary
  └── 1.2 home.config ─┘
         ↓
Phase 2 (VirtualList Integration)
  2.1 Update imports ──→ 2.2 Add refs/state/effects ──→ 2.3 Add callbacks ──→ 2.4 Replace JSX ──→ 2.5 Build verify → 2.6 Summary
```

**Parallelization note:** Sub-tasks 1.1 and 1.2 are the only parallelizable pair (different files, no shared state). All Phase 2 sub-tasks are sequential because they edit the same file (`home.tsx`) and each builds on the output of the prior step. Running them in parallel would cause merge conflicts.

## Files Changed (complete list)

| File | Action | Phase |
|------|--------|-------|
| `src/pages/home/home.scss` | Edit | 1 |
| `src/pages/home/home.config.ts` | Edit | 1 |
| `src/pages/home/home.tsx` | Edit | 2 |
