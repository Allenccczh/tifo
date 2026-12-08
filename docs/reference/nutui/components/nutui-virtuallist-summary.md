# NutUI VirtualList (Taro)

官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/virtuallist

虚拟列表组件，只渲染可视区域内的 DOM 节点，适合长列表/无限滚动场景。

## 导入

```typescript
import { VirtualList } from '@nutui/nutui-react-taro'
```

## Props

| Prop | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `list` | `any[]` | — | 数据源数组（实际必传） |
| `itemRender` | `(data: any, dataIndex: number, index: number) => ReactNode` | — | 每项渲染函数（实际必传） |
| `itemHeight` | `number` | `66` | 项高度(px)。变高时设为首屏最大/平均高度估值 |
| `itemEqual` | `boolean` | `true` | 是否等高。变高列表**必须**设 `false` |
| `containerHeight` | `number` | 自动取 `offsetHeight` | 容器高度。不传时需通过 CSS 给容器设高度 |
| `overscan` | `number` | `2` | 视口外额外渲染的缓冲项数，越大越平滑但 DOM 越多 |
| `direction` | `'horizontal' \| 'vertical'` | `'vertical'` | 滚动方向 |
| `key` | `string` | — | 指定 list 中用作唯一 key 的字段名 |
| `margin` | `number` | — | (Taro 专属) 项的 margin 值，用于滚动位置计算 |

## Events

| 回调 | 类型 | 说明 |
|------|------|------|
| `onScroll` | `() => void` | **滚到底部**时触发（不是每次滚动），用于无限加载翻页 |

## 关键注意点

1. **`onScroll` 是触底回调**，不是滚动事件。适合在回调里执行 `loadMore`，需加 loading 守卫防重复请求。
2. **变高列表必须 `itemEqual={false}`**，否则虚拟滚动计算会错位。此时 `itemHeight` 作为初始估算值。
3. **容器高度**：不传 `containerHeight` 时，组件取 `offsetHeight`，所以 CSS 必须给容器设高度（如 `flex: 1; overflow: hidden`）。
4. **`overscan`** 建议 3~5，默认 2 偏保守，可能出现白屏闪烁。

## 当前项目用法

```tsx
// home.tsx — 赛事列表
<VirtualList
  list={matchHook.displayItems}
  itemHeight={160}
  itemEqual={false}
  overscan={5}
  itemRender={renderMatchItem}
  onScroll={handleMatchScroll}  // 触底加载下一页
/>
```

搭配 `PullToRefresh` 使用实现下拉刷新 + 上拉加载：

```tsx
<PullToRefresh onRefresh={handleRefresh}>
  <VirtualList
    list={items}
    itemHeight={160}
    itemEqual={false}
    overscan={5}
    itemRender={renderItem}
    onScroll={handleScroll}
  />
</PullToRefresh>
```

## CSS 类名（用于样式覆盖）

| 类名 | 说明 |
|------|------|
| `.nut-virtualList-box` | 最外层容器 |
| `.nut-virtuallist` | ScrollView 滚动容器 |
| `.nut-virtuallist-container` | 绝对定位的内容容器，通过 `transform` 偏移 |
| `.nut-virtuallist-item` | 每个列表项的包裹层 |
