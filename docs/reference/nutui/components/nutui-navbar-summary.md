# Navbar 头部导航

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/navbar
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/navbar

提供导航功能。

## 引入

```tsx
import { NavBar } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React from 'react'
import { NavBar } from '@nutui/nutui-react-taro'
import { Share, More, Cart, ArrowLeft, Close } from '@nutui/icons-react-taro'
import Taro from '@tarojs/taro'

const Demo = () => {
  return (
    <>
      {/* 带返回和右侧图标 */}
      <NavBar
        back={
          <>
            <ArrowLeft size={14} />
            返回
          </>
        }
        right={
          <span onClick={(e) => Taro.showToast({ title: 'icon' })}>
            <Share size={14} />
          </span>
        }
        onBackClick={(e) => Taro.showToast({ title: '返回' })}
      >
        <span onClick={(e) => Taro.showToast({ title: '标题' })}>订单详情</span>
      </NavBar>

      {/* 带副标题 */}
      <NavBar
        right={<span>清空</span>}
        left={<Close size={14} />}
        back={<ArrowLeft size={14} />}
        onBackClick={(e) => Taro.showToast({ title: '返回' })}
      >
        <div className="title">
          <span>浏览记录</span>
          <span className="desc">浏览记录</span>
        </div>
      </NavBar>

      {/* 右侧多元素 */}
      <NavBar
        back={<ArrowLeft size={14} />}
        right={
          <>
            <span style={{ marginRight: '5px' }}>编辑</span>
            <More size={20} />
          </>
        }
        onBackClick={(e) => Taro.showToast({ title: '返回' })}
      >
        <span>购物车</span>
        <i style={{ marginLeft: '5px' }}>
          <Cart size={14} />
        </i>
      </NavBar>
    </>
  )
}
```

### 标题位置

通过 `titleAlign` 属性设置标题位置，可选 `center`（默认）、`left`。

```tsx
<NavBar titleAlign="left" back={<ArrowLeft size={14} />}>
  左对齐标题
</NavBar>
```

### 多 tab 切换导航

children 区域可以放置自定义切换内容。

## Navbar

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| right | 右侧内容 | `ReactNode` | `-` |
| left | 左侧内容，渲染在返回区域的右侧 | `ReactNode` | `-` |
| back | 返回区域的文字 | `ReactNode` | `-` |
| titleAlign | 标题位置，可选值 `center` `left` | `string` | `center` |
| fixed | 是否固定 | `boolean` | `false` |
| safeAreaInsetTop | 是否适配安全区 | `boolean` | `false` |
| placeholder | 固定在顶部时，是否在标签位置生成一个等高的占位元素 | `boolean` | `false` |
| zIndex | 导航栏层级 | `number` \| `string` | `10` |
| onBackClick | 点击返回区域后的回调 | `(event: Event) => void` | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-navbar-width` | 头部导航的宽度 | `100%` |
| `--nutui-navbar-height` | 头部导航的高度 | `44px` |
| `--nutui-navbar-margin-bottom` | 头部导航的下边距 | `20px` |
| `--nutui-navbar-background` | 头部导航的背景颜色 | `$white` |
| `--nutui-navbar-box-shadow` | 头部导航的阴影 | `0px 1px 7px 0px rgba(237, 238, 241, 1)` |
| `--nutui-navbar-color` | 头部导航的字体颜色 | `$color-text` |
| `--nutui-navbar-font-size` | 头部导航的字体大小 | `$font-size-base` |
| `--nutui-navbar-title-font-size` | 头部导航标题的字体大小 | `$font-size-base` |
| `--nutui-navbar-title-font-weight` | 头部导航标题的字体粗细 | `0` |
| `--nutui-navbar-title-font-color` | 头部导航标题的字体颜色 | `$color-title` |

## 项目落地提醒

- `back` 属性可以传任意 ReactNode，不限于文字
- 小程序中自定义导航栏需要配合页面 config 中 `navigationStyle: 'custom'`
- `fixed` 时建议同时开启 `placeholder`，避免内容被遮挡
- `safeAreaInsetTop` 用于适配刘海屏顶部安全区
- 图标从 `@nutui/icons-react-taro` 引入
