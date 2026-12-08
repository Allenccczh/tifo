# Tabbar 标签栏

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/tabbar
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/tabbar

底部导航常用场景。

## 引入

```tsx
import { Tabbar } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React from 'react'
import { Tabbar } from '@nutui/nutui-react-taro'
import { Cart, Category, Find, Home, User } from '@nutui/icons-react-taro'

const Demo = () => (
  <Tabbar onSwitch={(value) => console.log(value)}>
    <Tabbar.Item title="首页" icon={<Home size={18} />} value={9} />
    <Tabbar.Item title="分类" icon={<Category size={18} />} />
    <Tabbar.Item title="发现" icon={<Find size={18} />} />
    <Tabbar.Item title="购物车" icon={<Cart size={18} />} />
    <Tabbar.Item title="我的" icon={<User size={18} />} />
  </Tabbar>
)
```

### 自定义选中

通过 `value` / `defaultValue` 控制选中项。

```tsx
<Tabbar defaultValue={2}>
  <Tabbar.Item title="首页" icon={<Home size={18} />} />
  <Tabbar.Item title="分类" icon={<Category size={18} />} />
  <Tabbar.Item title="发现" icon={<Find size={18} />} />
</Tabbar>
```

### 只配图标

不传 `title` 即为纯图标模式。

### 无图标

不传 `icon` 即为纯文字模式。

### 徽标提示

通过 `value` 属性给标签添加徽标。

```tsx
<Tabbar.Item title="首页" icon={<Home size={18} />} value={9} />
<Tabbar.Item title="分类" icon={<Category size={18} />} value="NEW" />
```

### 红点

通过 `dot` 属性展示红点。

```tsx
<Tabbar.Item title="首页" icon={<Home size={18} />} dot />
```

### 自定义颜色

通过 `activeColor` 和 `inactiveColor` 设置激活/未激活颜色。

```tsx
<Tabbar activeColor="#1989fa" inactiveColor="#7d7e80">
  ...
</Tabbar>
```

### 固定底部

```tsx
<Tabbar fixed safeArea>
  ...
</Tabbar>
```

## Tabbar

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultValue | 默认选中的标签的索引值 | `number` | `0` |
| value | 选中的标签的索引值 | `number` | `-` |
| fixed | 是否固定在页面底部，为 true 时默认开启 safeArea | `boolean` | `false` |
| activeColor | icon 激活的颜色 | `string` | `#1989fa` |
| inactiveColor | icon 未激活的颜色 | `string` | `#7d7e80` |
| safeArea | 是否开启 iPhone 系列全面屏底部安全区适配 | `boolean` | `false` |
| onSwitch | 切换页签时触发事件 | `(value) => void` | `-` |

## Tabbar.Item

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| title | 标签页的标题 | `ReactNode` | `-` |
| icon | 自定义图标 | `ReactNode` | `-` |
| value | 徽标中显示的内容，支持数字、字符和自定义内容 | `ReactNode` | `-` |
| max | value 为数值时，最大值 | `number` | `99` |
| dot | 徽标是否为小点 | `boolean` | `false` |
| top | 徽标的上下偏移量，支持单位设置 | `number` | `0` |
| right | 徽标的左右偏移量，支持单位设置 | `number` | `0` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-tabbar-height` | 高度 | `50px` |
| `--nutui-tabbar-active-color` | 选中颜色 | `$color-primary` |
| `--nutui-tabbar-inactive-color` | 未选中颜色 | `$color-title` |
| `--nutui-tabbar-border-top` | 上边框 | `1px solid #eee` |
| `--nutui-tabbar-border-bottom` | 下边框 | `1px solid #eee` |
| `--nutui-tabbar-box-shadow` | 阴影 | `none` |
| `--nutui-tabbar-text-font-size` | 标题字体大小 | `$font-size-xs` |
| `--nutui-tabbar-text-large-font-size` | 无图标时标题字体大小 | `$font-size-large` |
| `--nutui-tabbar-text-large-font-weight` | 无图标时标题字体粗细 | `$font-weight` |
| `--nutui-tabbar-text-line-height` | 字体行高 | `initial` |
| `--nutui-tabbar-text-margin-top` | 标题上外边距 | `3px` |

## 项目落地提醒

- 当前项目自定义了 app-tabbar 组件，可能未直接使用 NutUI Tabbar
- 图标需从 `@nutui/icons-react-taro` 单独引入
- `fixed` 为 true 时会自动开启 `safeArea`
- 徽标用 `value` 属性，红点用 `dot` 属性
