# Menu 菜单

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/menu
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/menu

向下弹出的菜单列表。

## 引入

```tsx
import { Menu } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React, { useState } from 'react'
import { Menu } from '@nutui/nutui-react-taro'

const options1 = [
  { text: '全部商品', value: 0 },
  { text: '新款商品', value: 1 },
  { text: '活动商品', value: 2 },
]

const options2 = [
  { text: '默认排序', value: 'a' },
  { text: '好评排序', value: 'b' },
  { text: '销量排序', value: 'c' },
]

const Demo = () => {
  return (
    <Menu>
      <Menu.Item options={options1} defaultValue={0} />
      <Menu.Item options={options2} defaultValue="a" />
    </Menu>
  )
}
```

### 受控

```tsx
const [value, setValue] = useState(0)

<Menu>
  <Menu.Item
    options={options1}
    value={value}
    onChange={(val) => setValue(val)}
  />
</Menu>
```

### 自定义菜单内容

使用实例上的 `toggle` 方法可以手动关闭弹框。

```tsx
const itemRef = useRef(null)

<Menu>
  <Menu.Item ref={itemRef} title="筛选">
    {/* 自定义内容 */}
    <Button onClick={() => itemRef.current?.toggle(false)}>确定</Button>
  </Menu.Item>
</Menu>
```

### 一行两列

```tsx
<Menu.Item options={options1} columns={2} />
```

### 自定义选中态颜色

```tsx
<Menu activeColor="#f00">
  ...
</Menu>
```

### 自定义图标

```tsx
<Menu icon={<ArrowDown />}>
  <Menu.Item icon={<Check />} ... />
</Menu>
```

### 向上展开

```tsx
<Menu.Item direction="up" ... />
```

### 禁用菜单

```tsx
<Menu.Item disabled ... />
```

## Menu

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| activeColor | 选项的选中态图标颜色 | `string` | `#F2270C` |
| closeOnOverlayClick | 是否在点击遮罩层后关闭菜单 | `boolean` | `true` |
| lockScroll | 背景是否锁定 | `boolean` | `true` |
| scrollFixed | 滚动后是否固定，可设置固定位置 | `boolean` \| `string` \| `number` | `true` |
| icon | 自定义标题图标 | `React.ReactNode` | `-` |
| onOpen | menu 展开触发 | `(index: number, from: 'NORMAL' \| 'REF') => void` | `-` |
| onClose | menu 关闭触发 | `(index: number, from: 'NORMAL' \| 'REF') => void` | `-` |

## Menu.Item

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| title | 菜单项标题 | `string` | `当前选中项文字` |
| titleIcon | 菜单项 icon | `React.ReactNode` | `ArrowUp/ArrowDown` |
| options | 选项数组 | `array` | `-` |
| disabled | 是否禁用菜单 | `boolean` | `false` |
| columns | 可以设置一行展示多少列 options | `number` | `1` |
| closeOnClickAway | 点击空白处关闭菜单 | `boolean` | `true` |
| icon | 自定义选项图标 | `React.ReactNode` | `Check` |
| direction | 菜单展开方向，可选值为 `up` | `string` | `down` |
| onChange | 选择 option 之后触发 | `(event: any) => void` | `-` |

### Ref

| 事件名 | 说明 | 回调参数 |
| --- | --- | --- |
| toggle | 切换菜单展示状态，传 `true` 为显示，`false` 为隐藏，不传参为取反 | `show?: boolean` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-menu-scroll-fixed-top` | fix 状态的顶部距离 | `0` |
| `--nutui-menu-scroll-fixed-z-index` | fix 状态的 z-index | `$mask-z-index` |
| `--nutui-menu-bar-line-height` | menu 标题栏的行高 | `48px` |
| `--nutui-menu-bar-opened-z-index` | 打开状态的 z-index | `2001` |
| `--nutui-menu-bar-box-shadow` | 菜单标题栏的阴影 | `0 2px 12px rgba(89, 89, 89, 0.12)` |
| `--nutui-menu-title-padding` | 标题的内边距 | `8px` |
| `--nutui-menu-title-font-size` | 标题的字号 | `$font-size-base` |
| `--nutui-menu-title-color` | 标题的颜色 | `$color-title` |
| `--nutui-menu-container-z-index` | 菜单选项容器的 z-index | `1000` |
| `--nutui-menu-content-padding` | 菜单选项容器的内边距 | `12px 24px` |
| `--nutui-menu-content-max-height` | 菜单选项容器的最大高度 | `214px` |
| `--nutui-menu-content-background-color` | 菜单选项容器的背景色 | `$white` |
| `--nutui-menu-item-active-color` | 打开状态的颜色 | `$color-primary` |
| `--nutui-menu-item-active-font-weight` | 选中状态的字重 | `$font-weight-bold` |
| `--nutui-menu-item-disabled-color` | 禁用状态的颜色 | `$color-text-disabled` |
| `--nutui-menu-item-padding` | 菜单选项的内边距 | `12px 0` |
| `--nutui-menu-item-icon-margin` | 菜单选项文本与 icon 的距离 | `8px` |

## 项目落地提醒

- 通过 ref 的 `toggle` 方法手动控制菜单显隐，适合自定义内容场景
- `columns` 属性可以实现多列选项展示
- `direction="up"` 向上展开
- `scrollFixed` 滚动后自动固定
- 适合用于列表页的筛选条件栏
