# ConfigProvider 全局配置

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/configprovider
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/configprovider

用于全局配置 NutUI-React 组件，提供主题定制，国际化支持。

## 引入

```tsx
import { ConfigProvider } from '@nutui/nutui-react-taro'
```

## 示例代码

### 通过 CSS 覆盖主题

你可以直接在代码中覆盖这些 CSS 变量，Button 组件的样式会随之发生改变：

> 小程序不存在 `:root` 元素，只能在 `page` 根元素里覆盖 CSS 变量。

```css
/* 添加这段样式后，Primary Button 会变成绿色 */
:root {
  --nutui-color-primary: green;
  --nutui-color-primary-stop1: green;
  --nutui-color-primary-stop2: green;
}
```

> @nutui/nutui-react 中带了两个主题文件：
> - 默认主题：`@nutui/nutui-react/dist/styles/theme-default.scss`
> - 暗黑主题：`@nutui/nutui-react/dist/styles/theme-dark.scss`

### 通过 ConfigProvider 覆盖

ConfigProvider 组件提供了覆盖 CSS 变量的能力，你需要在根节点包裹一个 ConfigProvider 组件，并通过 `theme` 属性来配置一些主题变量。

> ConfigProvider 组件不是一个虚拟组件，它会生成一个 View 标签。

```tsx
import React from 'react'
import { ConfigProvider, Cell, Rate, Button } from '@nutui/nutui-react-taro'

const Demo = () => {
  return (
    <ConfigProvider
      theme={{
        '--nutui-color-primary': '#478EF2',
        '--nutui-color-primary-stop1': '#496AF2',
        '--nutui-color-primary-stop2': '#478EF2',
      }}
    >
      <Cell.Group>
        <Cell>
          <Rate defaultValue={3} />
        </Cell>
        <Cell>
          <Button type="primary" block>提交</Button>
        </Cell>
      </Cell.Group>
    </ConfigProvider>
  )
}
```

### 国际化

NutUI-React 提供了 ConfigProvider 组件用于全局配置国际化文案。目前支持以下语言:

- 简体中文 | zh-CN
- 繁体中文（中国台湾） | zh-TW
- 维吾尔语 | zh-UG
- 英语（美式） | en-US
- 印尼语 | id-ID

```tsx
import { ConfigProvider } from '@nutui/nutui-react-taro'
import enUS from '@nutui/nutui-react-taro/dist/locales/en-US'

const App = () => {
  return (
    <ConfigProvider locale={enUS}>
      {/* 你的应用 */}
    </ConfigProvider>
  )
}
```

### RTL

ConfigProvider 也支持 RTL 布局。

### 增加语言包

如果你找不到你需要的语言包，可以在英文语言包的基础上创建新语言包，提交 Pull Request。

## CSS 变量参考

NutUI-React 支持的全局 CSS 变量如下：

```css
:root,
page {
  --nutui-color-primary: #fa2c19;
  /* 主要内容用色，常用于常规标题内容、细文浏览、常规按钮文字以及图表引导 */
  --nutui-gray-7: #1a1a1a;
  /* 次要文字色，用于次级标题、属性标示、非主要信息引导等 */
  --nutui-black-10: #757575;
  /* 不可操作内容色，用于预置内容、无效内容、特殊不可点击按钮、组件边框线等 */
  --nutui-gray-6: #bfbfbf;
  /* 页面基底色，用于卡片式页面的兜底，永远置于页面最底层 */
  --nutui-gray-5: #f4f4f4;
  /* 卡片内嵌背景色，用于卡片内部的信息包裹，感知较弱 */
  --nutui-gray-4: #f8f8f8;
  /* 卡片背景色 */
  --nutui-black-3: #ffffff;
  /* 页面全局蒙层，用于弹出层、弹窗、新功能引导出现的整页遮罩 */
  --nutui-gray-3: rgba(0, 0, 0, 0.7);
  /* 局部蒙层，用于非整页遮罩 */
  --nutui-gray-2: rgba(0, 0, 0, 0.4);
  /* 间隔线/容错线，用于结构或信息分割 */
  --nutui-black-2: rgba(0, 0, 0, 0.08);
  /* 图片容错蒙层 */
  --nutui-gray-1: rgba(0, 0, 0, 0.02);
}
```

## ConfigProvider

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| locale | 设置多语言包 | `BaseLang` | `zhCN` |
| theme | 设置主题 | `Record<string, string>` | `-` |

## 项目落地提醒

- 小程序中覆盖 CSS 变量只能在 `page` 元素上，不能用 `:root`
- `ConfigProvider` 不是虚拟组件，会实际生成一个 `View` 标签
- 暗黑主题需要额外引入 `theme-dark.scss`
- 国际化通过 `locale` prop 传入语言包
- 当前项目如有全局主题需求，在 `app.ts` 或根组件外层包裹 `ConfigProvider`
- **3.x `theme` prop 格式变更**：官方 3.x 示例中 `theme` 的 key 使用 **camelCase**（如 `nutuiColorPrimary`），而非 CSS 变量写法（`--nutui-color-primary`）。当前项目实际版本 ~2.7.x 仍使用 CSS 变量写法，以本地运行行为为准
