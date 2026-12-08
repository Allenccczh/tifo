# Icon 图标

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/icon
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/icon

独立安装 `@nutui/icons-react-taro` 图标组件包。基于字体的图标集。

## 引入

```bash
npm i --save @nutui/icons-react-taro
```

> 在 Taro 项目中使用，需要将 prebundle 关闭。

## 方式一：Svg 按需使用

按需加载组件使用方式，可选项见 `@nutui/icons-react-taro/dist/types/index.d.ts`

```tsx
import React from 'react'
import { Home, Cart, User } from '@nutui/icons-react-taro'

const Demo = () => {
  return (
    <>
      <Home size={20} />
      <Cart size={20} color="red" />
      <User size={20} />
    </>
  )
}
```

## 方式二：IconFont 全量使用

```tsx
import { IconFont } from '@nutui/icons-react-taro'
```

### 基础用法

`Icon` 的 `name` 属性支持传入图标名称或图片链接。

```tsx
<IconFont name="dongdong" />
<IconFont name="JD" />
```

### 图片链接

```tsx
<IconFont
  name="https://img12.360buyimg.com/imagetools/jfs/t1/137646/13/7132/1648/5f4c748bE43da8ddd/a3f06d51dcae7b60.png"
  size="40"
/>
```

### 图标颜色

`Icon` 的 `color` 属性用来设置图标的颜色。

```tsx
<IconFont name="dongdong" color="#fa2c19" />
<IconFont name="dongdong" color="#64b578" />
```

### 图标大小

`Icon` 的 `size` 属性用来设置图标的尺寸大小，默认单位为 `px`。

```tsx
<IconFont name="dongdong" size="16" />
<IconFont name="dongdong" size="20" />
<IconFont name="dongdong" size="24" />
```

### 自定义图标

> 方案一：引入 [iconfont](https://www.iconfont.cn/)

```tsx
// 第一步：项目入口文件引入 iconfont.css
import './assets/font/iconfont.css'

// 第二步：使用
// fontClassName 指定类名为默认 iconfont
// classPrefix 指定默认 icon
// name 值根据 iconfont.css 中值对应填写
import { IconFont } from '@nutui/icons-react-taro'

const App = () => {
  return <IconFont fontClassName="iconfont" classPrefix="icon" name="close" />
}
```

> 方案二：第三方自定义字体库

```css
@font-face {
  font-family: 'my-icon';
  src: url('./my-icon.ttf') format('truetype');
}

.my-icon {
  font-family: 'my-icon';
}

.icon-extra::before {
  content: '\e626';
}
```

```tsx
import { IconFont } from '@nutui/icons-react-taro'

const App = () => {
  return <IconFont fontClassName="my-icon" classPrefix="icon" name="extra" />
}
```

## Icon (Svg)

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| name | 图标名称或图片链接 | `string` | `-` |
| color | 图标颜色 | `string` | `-` |
| width | 图标大小，如 `20px` `2em` `2rem` | `string` \| `object` | `-` |
| height | 图标大小，如 `20px` `2em` `2rem` | `string` \| `object` | `-` |
| onClick | 点击图标时触发 | `(event: Event) => void` | `-` |

## IconFont

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| name | 图标名称或图片链接 | `string` | `-` |
| color | 图标颜色 | `string` | `-` |
| size | 图标大小，如 `20px` `2em` `2rem` | `string` \| `number` | `-` |
| classPrefix | 类名前缀，用于使用自定义图标 | `string` | `nut-iconfont` |
| fontClassName | 自定义 icon 字体基础类名 | `string` | `nutui-iconfont` |
| tag | tsx 标签 | `string` | `i` |
| onClick | 点击图标时触发 | `(event: Event) => void` | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-icon-height` | iconfont 容器的高度 | `16px` |
| `--nutui-icon-width` | iconfont 容器的宽度 | `16px` |
| `--nutui-icon-line-height` | iconfont 的行高 | `16px` |

## 项目落地提醒

- Taro 项目推荐使用 Svg 按需方式（方式一），从 `@nutui/icons-react-taro` 直接 import
- 图标列表参见 icons 包的 d.ts 文件
- 小程序环境下注意关闭 prebundle
