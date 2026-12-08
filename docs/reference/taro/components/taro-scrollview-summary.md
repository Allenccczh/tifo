# ScrollView — Taro Component Reference

**Source:** https://docs.taro.zone/en/docs/components/viewContainer/scroll-view/
**Targets:** WeChat Mini Program (weapp), H5, React Native
Scrollable container. Supports vertical and horizontal scroll, pull-to-refresh, and scroll-into-view by element ID.

---

## Key Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `scrollY` | `boolean` | `false` | Enable vertical scrolling. **Requires a fixed height on the component.** |
| `scrollX` | `boolean` | `false` | Enable horizontal scrolling. Children need `white-space: nowrap` + `display: inline-block`. |
| `scrollTop` | `number` | — | Set vertical scroll position (px). Changing the value programmatically scrolls to that position. |
| `scrollLeft` | `number` | — | Set horizontal scroll position (px). |
| `scrollIntoView` | `string` | — | ID (without `#`) of a child element to scroll into view. Changes trigger a scroll. |
| `scrollWithAnimation` | `boolean` | `false` | Animate the scroll when `scrollTop`/`scrollLeft`/`scrollIntoView` changes. |
| `upperThreshold` | `number` | `50` | Distance from top/left (px) at which `onScrollToUpper` fires. |
| `lowerThreshold` | `number` | `50` | Distance from bottom/right (px) at which `onScrollToLower` fires. |
| `enableFlex` | `boolean` | `false` | Enable flexbox layout inside the scroll container (weapp). |
| `scrollAnchoring` | `boolean` | `false` | Prevent content-change scroll jitter (weapp iOS). |
| `enableBackToTop` | `boolean` | `false` | Tapping the iOS/Android status bar scrolls back to top. |
| `enhanced` | `boolean` | `false` | Enable enhanced mode for additional weapp scroll APIs (weapp only). |
| `bounces` | `boolean` | `true` | iOS rubber-band bounce effect. Only effective when `enhanced: true`. |
| `showScrollbar` | `boolean` | `true` | Show/hide scrollbar. Only effective when `enhanced: true`. |
| `fastDeceleration` | `boolean` | `false` | Faster scroll deceleration after finger lift. Only effective when `enhanced: true`. |
| `pagingEnabled` | `boolean` | `false` | Snap scroll to page-size increments. Only effective when `enhanced: true`. |
| `refresherEnabled` | `boolean` | `false` | Enable custom pull-to-refresh. |
| `refresherThreshold` | `number` | `45` | Pull distance (px) to trigger refresh. |
| `refresherDefaultStyle` | `string` | `'black'` | Built-in spinner style: `'black'` \| `'white'` \| `'none'`. |
| `refresherBackground` | `string` | `'#FFF'` | Background color of the pull-to-refresh area. |
| `refresherTriggered` | `boolean` | `false` | Controlled refresh state. Set `true` when loading, `false` when done. |

---

## Events

| Event | Payload `e.detail` | Description |
|-------|--------------------|-------------|
| `onScroll` | `{ scrollLeft, scrollTop, scrollHeight, scrollWidth, deltaX, deltaY }` | Fires continuously while scrolling. |
| `onScrollToUpper` | — | Fires when scroll reaches the top or left edge (within `upperThreshold`). |
| `onScrollToLower` | — | Fires when scroll reaches the bottom or right edge (within `lowerThreshold`). |
| `onRefresherPulling` | — | User started pulling down (refresher). |
| `onRefresherRefresh` | — | Pull-to-refresh threshold crossed — start your data fetch here. |
| `onRefresherRestore` | — | Refresher returned to closed state. |
| `onRefresherAbort` | — | Pull-to-refresh cancelled before threshold. |

---

## Usage Examples

### Basic Vertical Scroll List

```tsx
// Fixed height is mandatory for scrollY
<ScrollView
  scrollY
  style={{ height: '100vh' }}
>
  {items.map(item => <View key={item.id}>{item.name}</View>)}
</ScrollView>
```

### Scroll to Element by ID (`scrollIntoView`)

```tsx
const [targetId, setTargetId] = useState('')

<Button onClick={() => setTargetId('item-42')}>Jump to #42</Button>

<ScrollView scrollY style={{ height: '600px' }} scrollIntoView={targetId} scrollWithAnimation>
  {items.map(item => (
    // id must match exactly — no '#' prefix
    <View key={item.id} id={`item-${item.id}`}>{item.name}</View>
  ))}
</ScrollView>
```

> Note: `scrollIntoView` only triggers a scroll when the value **changes**. Setting the same ID twice won't re-scroll. Reset to `''` between navigations if needed.

### Pull-to-Load-More (`onScrollToLower` / `onScrollToUpper`)

```tsx
const [items, setItems] = useState(initialItems)
const [loading, setLoading] = useState(false)

const handleScrollToLower = async () => {
  if (loading) return
  setLoading(true)
  const more = await fetchNextPage()
  setItems(prev => [...prev, ...more])
  setLoading(false)
}

<ScrollView
  scrollY
  style={{ height: '100vh' }}
  lowerThreshold={100}          // trigger 100px before the bottom
  onScrollToLower={handleScrollToLower}
>
  {items.map(item => <View key={item.id}>{item.name}</View>)}
  {loading && <View>Loading…</View>}
</ScrollView>
```

### Getting Scroll Position (`onScroll`)

```tsx
const [scrollTop, setScrollTop] = useState(0)

const handleScroll = (e: any) => {
  const { scrollTop, scrollLeft, scrollHeight, scrollWidth, deltaX, deltaY } = e.detail
  setScrollTop(scrollTop)
}

<ScrollView scrollY style={{ height: '100vh' }} onScroll={handleScroll}>
  {/* content */}
</ScrollView>
```

> Throttle `onScroll` if doing expensive work — it fires on every scroll frame.

---

## WeChat Mini Program Notes & Gotchas

- **Fixed height required:** `scrollY` will not work without an explicit height (CSS or inline style). Using `height: 100%` only works if all ancestors also have explicit heights.
- **Horizontal scroll:** Wrap children in a container with `white-space: nowrap` and set each child to `display: inline-block` (or use `enableFlex: true` with a flex row).
- **`scrollIntoView` ID format:** Pass just the ID string, no `#` — e.g., `scrollIntoView="section-3"`, and the target element must have `id="section-3"`.
- **`scrollTop` + `scrollIntoView` conflict:** Don't set both simultaneously; `scrollIntoView` takes precedence.
- **`enhanced` props:** `bounces`, `showScrollbar`, `fastDeceleration`, `pagingEnabled` are **only effective when `enhanced={true}`** and only on weapp. No effect on H5 or RN.
- **`scrollAnchoring`:** Prevents the view from jumping when content is prepended (e.g., chat history). iOS-specific weapp behavior.
- **H5 dual scrollbar:** On H5, if the page body also scrolls, you may get nested scrollbars. Give the `ScrollView` a fixed height and set `overflow: hidden` on its parent if needed.
- **Pull-to-refresh:** `refresherTriggered` must be set back to `false` (after data loads) to dismiss the spinner — it's controlled state. Pair `onRefresherRefresh` to set it `true`, and reset it in your data callback.
- **`enableBackToTop`:** Only works on iOS and some Android WeChat versions; has no effect on H5.
