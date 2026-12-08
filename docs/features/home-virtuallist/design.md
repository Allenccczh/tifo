# Home Page VirtualList Optimization

> **Last Updated:** 2026-03-15

## 1. Introduction / Overview

The home page (`src/pages/home/home.tsx`) renders three browsable lists — matches, teams, and players — using standard `.map()` rendering. All fetched items are kept in the DOM simultaneously. As the dataset grows (via infinite scroll pagination), this can degrade rendering performance on low-end WeChat Mini Program devices.

This feature replaces the `.map()` list rendering with NutUI's `VirtualList` component, which only renders items visible in the viewport plus a small overscan buffer. The change also replaces Taro's native `usePullDownRefresh()` + `useReachBottom()` with NutUI's `PullToRefresh` component and VirtualList's `onScroll` callback, respectively.

**Component docs:**
- VirtualList: https://nutui.jd.com/taro/react/3x/#/zh-CN/component/VirtualList
- PullToRefresh: https://nutui.jd.com/taro/react/3x/#/zh-CN/component/pulltorefresh

## 2. Goals

1. **Virtualized rendering** — Only render visible items + overscan buffer for all 3 tabs (matches, teams, players).
2. **Retain pull-to-refresh** — Replace native `usePullDownRefresh()` with NutUI `PullToRefresh` wrapping VirtualList.
3. **Retain infinite scroll** — Replace `useReachBottom()` with VirtualList's `onScroll` callback for loading the next page.
4. **Minimal visual change** — Card components, styles, and page layout remain identical. Users should not notice any UI difference.
5. **CSS flex container height** — VirtualList container fills remaining viewport space via CSS `flex: 1`, avoiding hardcoded pixel math.

## 3. User Stories

1. **As a user**, I want the home page lists to scroll smoothly even after loading many pages of data, so that the app feels responsive.
2. **As a user**, I want to pull down on any tab's list to refresh the data, so that I see the latest matches/teams/players.
3. **As a user**, I want to scroll to the bottom of the list to automatically load more items, so I don't need to tap a "load more" button.
4. **As a user**, I want to see an empty state message when no results match my filters, so I know to adjust my search.

## 4. Functional Requirements

### FR-1: VirtualList replaces `.map()` rendering

Replace the current conditional `.map()` block in `home.tsx` (the section rendering MatchCard, TeamCard, and PlayerCard lists) with three `VirtualList` instances — one per tab. Only the active tab's VirtualList is rendered (conditional rendering, same as today).

**VirtualList configuration per tab:**

| Prop | Match | Team | Player |
|------|-------|------|--------|
| `list` | `matches` | `teams` | `players` |
| `itemHeight` | 160 | 160 | 160 |
| `itemEqual` | `false` | `false` | `false` |
| `overscan` | 5 | 5 | 5 |
| `key` | `'id'` | `'id'` | `'id'` |

- `itemHeight` is an estimated max first-screen item height (in px at 375 design width). All card types have variable height due to optional tags/fields, so `itemEqual={false}`.
- `overscan` is set to 5 (vs default 2) to reduce flicker on fast scrolling.
- `key` is `'id'` — all three data types have a numeric `id` field.

**`itemRender` callback** — Each tab has its own render function that returns the corresponding card component:
  - Match tab → `<MatchCard match={data} onClick={...} />`
  - Team tab → `<TeamCard team={data} onClick={...} />`
  - Player tab → `<PlayerCard player={data} onClick={...} />`

### FR-2: Infinite scroll via `onScroll`

Remove `useReachBottom()`. Each VirtualList receives an `onScroll` callback:
- Check `isLoading` ref to debounce concurrent requests.
- Check if `items.length < total` before requesting the next page.
- Call the existing `loadMatches` / `loadTeams` / `loadPlayers` functions with `page + 1`.

An `isLoading` ref (per tab or shared) prevents duplicate fetches, matching the pattern in VirtualList's official examples.

### FR-3: Pull-to-refresh via `PullToRefresh`

Remove `usePullDownRefresh()`. Wrap each VirtualList in a `PullToRefresh` component:

```tsx
<PullToRefresh onRefresh={handleRefresh}>
  <VirtualList ... />
</PullToRefresh>
```

- `onRefresh` returns a `Promise` that resolves when data loading completes.
- Remove `enablePullDownRefresh: true` from `home.config.ts` — native pull-down is no longer used.

**Important:** PullToRefresh needs the parent scroll container's `scrollTop` to avoid triggering during mid-scroll. Since VirtualList manages its own scroll, we track `scrollTop` via a scroll event listener on the VirtualList container DOM node (accessed via `useRef`), then pass it to `PullToRefresh`'s `scrollTop` prop.

### FR-4: CSS flex-based container height

The page layout becomes a full-height flex column. The VirtualList container (`<View className="list-container">`) uses `flex: 1` to fill remaining viewport space. VirtualList reads the resolved `offsetHeight` from its container element automatically when `containerHeight` is not explicitly set.

**Page structure:**

```
<View className="page page-container">          ← height: 100vh; flex-column
  <SearchBar />                                  ← auto height
  <Grid />                                       ← auto height
  <Tabs />                                       ← auto height
  {tab === 'match' && <SubTabs />}               ← auto height (conditional)
  <FilterPanel />                                 ← auto height (collapsible)
  <View className="list-container">              ← flex: 1; overflow: hidden
    <PullToRefresh>
      <VirtualList />
    </PullToRefresh>
  </View>
  <AppTabbar />                                   ← fixed at bottom
</View>
```

**CSS changes in `home.scss`:**
```scss
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;          // prevent page-level scroll
  // remove min-height: 100vh
}

.list-container {
  flex: 1;
  overflow: hidden;
}
```

### FR-5: Empty state inside VirtualList

When a tab's data list is empty and not loading, render `EmptyState` as the VirtualList's `itemRender` content by passing a single-element sentinel list:

```tsx
const effectiveList = items.length === 0 && !loading ? [{ _empty: true }] : items

<VirtualList
  list={effectiveList}
  itemRender={(data) =>
    data._empty
      ? <EmptyState title="暂无赛事" subtitle="请调整筛选条件" />
      : <MatchCard match={data} onClick={...} />
  }
/>
```

This keeps the EmptyState inside the VirtualList scroll area as the user selected.

### FR-6: Tab switching resets scroll position

When switching tabs via the `Tabs` component, the new tab's VirtualList should start scrolled to the top. Since each VirtualList is conditionally rendered (unmounted when not active), it will naturally mount at scroll position 0.

## 5. Non-Goals (Out of Scope)

1. **Skeleton loading** — No skeleton or shimmer loading states while data fetches. Out of scope for this change.
2. **Horizontal VirtualList** — Only vertical lists are used.
3. **Card component changes** — MatchCard, TeamCard, PlayerCard internals are not modified.
4. **Service layer changes** — API calls, pagination logic, and data types remain unchanged.
5. **Other pages** — Only `home.tsx` is affected. Player detail, team detail, match detail pages are untouched.

## 6. Design Considerations

### NutUI Component Mapping

| Need | Component | Source |
|------|-----------|--------|
| Virtualized list rendering | `VirtualList` | `@nutui/nutui-react-taro` |
| Pull-to-refresh gesture | `PullToRefresh` | `@nutui/nutui-react-taro` |
| Card layouts | `MatchCard`, `TeamCard`, `PlayerCard` | Existing custom components (unchanged) |
| Empty state | `EmptyState` | Existing custom component (unchanged) |

### Visual Impact

Zero visual change expected. The same card components render at the same sizes. The only perceptible difference may be slightly delayed rendering of items that scroll into view rapidly, mitigated by `overscan={5}`.

## 7. Technical Considerations

### 7.1 VirtualList + PullToRefresh Integration

PullToRefresh internally uses the `scrollTop` prop to determine if the user is at the top of the scroll area (and thus should trigger the pull-down gesture vs normal scrolling). Since VirtualList manages its own scroll container, we need to:

1. Place a `ref` on the VirtualList wrapper `<View>`.
2. After mount, find the scrollable child element inside VirtualList's DOM.
3. Attach a `scroll` event listener to track `scrollTop`.
4. Pass the tracked value to `<PullToRefresh scrollTop={scrollTop}>`.

```tsx
const listRef = useRef<HTMLDivElement>(null)
const [scrollTop, setScrollTop] = useState(0)

useEffect(() => {
  const el = listRef.current?.querySelector('.nut-virtuallist-box')
  if (!el) return
  const handler = (e) => setScrollTop(el.scrollTop)
  el.addEventListener('scroll', handler, { passive: true })
  return () => el.removeEventListener('scroll', handler)
}, [tab])
```

> **Risk:** The internal class name `.nut-virtuallist-box` or DOM structure may change across NutUI versions. If this integration proves fragile, fallback to dynamic height calculation via `Taro.getSystemInfoSync()` and passing explicit `containerHeight`.

### 7.2 Page Scroll Disabled

With VirtualList owning the scroll, native page scroll must be disabled:
- Remove `enablePullDownRefresh: true` from `home.config.ts`.
- Remove `useReachBottom()` and `usePullDownRefresh()` hooks from `home.tsx`.
- Add `overflow: hidden` to the page container to prevent dual scrolling.
- The page config should set `disableScroll: true` or rely on `overflow: hidden` CSS.

### 7.3 Variable Card Heights

All three card types have variable heights:
- **MatchCard**: 4 lines always → relatively stable, ~140–160px.
- **PlayerCard**: Optional `matchTags` row + optional `careerStatus` tag → ~140–180px.
- **TeamCard**: Variable number of `registrationTypes` tags + optional `hasBusinessEntity` → ~140–200px.

Set `itemEqual={false}` and `itemHeight` to the largest expected single-item height (160px at 375 design width). VirtualList will measure actual heights after first render.

### 7.4 Dependency Versions

| Package | Installed | Required |
|---------|-----------|----------|
| `@nutui/nutui-react-taro` | `^3.0.19` | VirtualList available since v2.x, onScroll fix in v2.6.4 ✅ |
| `PullToRefresh` | same package | Android stuttering fix in v2.3.5, disabled fix in v2.6.17 ✅ |

No new dependencies needed. Both components are already bundled with the installed NutUI version.

### 7.5 Files to Change

| File | Change |
|------|--------|
| `src/pages/home/home.tsx` | Replace `.map()` with VirtualList + PullToRefresh, remove `useReachBottom`/`usePullDownRefresh`, add refs/state for scrollTop tracking |
| `src/pages/home/home.scss` | Update `.page` to `height: 100vh; overflow: hidden`, add `.list-container { flex: 1; overflow: hidden }` |
| `src/pages/home/home.config.ts` | Remove `enablePullDownRefresh: true` |

**No other files change.** Card components, services, types, and stores remain untouched.

## 8. Success Metrics

1. **DOM node count** — After scrolling through 100+ items, the DOM contains ≤ 30 card elements (visible + overscan) instead of 100+.
2. **No visual regression** — Cards look identical before and after.
3. **Pull-to-refresh works** — Pulling down at the top of each tab refreshes data.
4. **Infinite scroll works** — Scrolling to the bottom loads the next page.
5. **Build passes** — `pnpm run build:weapp` exits 0 with no new errors.
6. **Tab switching** — Switching tabs shows the correct list, scrolled to the top.

## 9. Open Questions

1. **VirtualList internal DOM selector** — The `PullToRefresh` + `scrollTop` integration depends on finding VirtualList's internal scroll element. If the selector `.nut-virtuallist-box` is wrong or changes, this needs a fallback. Worth verifying in the installed version before implementation.
2. **`itemHeight` tuning** — The estimated 160px per card is a rough value. May need adjustment after visual testing to avoid excessive whitespace or clipping during fast scrolls.
3. **Mini Program `100vh` behavior** — WeChat Mini Program may compute `100vh` differently than H5 (e.g., excluding/including navigation bar). If CSS flex fill doesn't resolve heights correctly, fallback to `Taro.getSystemInfoSync().windowHeight` minus measured header height.
