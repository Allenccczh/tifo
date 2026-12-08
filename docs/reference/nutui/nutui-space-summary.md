# Space 间距

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/space
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/space

元素排列中保持相同的宽度。

## 引入

```tsx
import { Space } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React from 'react'
import { Space, Button } from '@nutui/nutui-react-taro'

const Demo = () => {
  return (
    <Space>
      <Button>按钮1</Button>
      <Button>按钮2</Button>
      <Button>按钮3</Button>
    </Space>
  )
}
```

### 换行

```tsx
<Space wrap>
  <Button>按钮1</Button>
  <Button>按钮2</Button>
  <Button>按钮3</Button>
  <Button>按钮4</Button>
  <Button>按钮5</Button>
  <Button>按钮6</Button>
</Space>
```

### 垂直

```tsx
<Space direction="vertical">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
  <Button>按钮3</Button>
</Space>
```

### 间距大小

```tsx
<Space gap="20">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
</Space>
```

### 主轴对齐方式

```tsx
<Space justify="center">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
</Space>

<Space justify="end">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
</Space>

<Space justify="between">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
</Space>
```

### 交叉轴对齐方式

```tsx
<Space align="start">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
</Space>

<Space align="center">
  <Button>按钮1</Button>
  <Button>按钮2</Button>
</Space>
```

## Space

### Props

| 属性 | 描述 | 类型 | 默认值 |
| --- | --- | --- | --- |
| direction | 间距方向 | `'vertical' \| 'horizontal'` | `'horizontal'` |
| align | 交叉轴对齐方式 | `'start' \| 'end' \| 'center' \| 'baseline'` | `-` |
| justify | 主轴对齐方式 | `'start' \| 'end' \| 'center' \| 'between' \| 'around' \| 'evenly' \| 'stretch'` | `-` |
| wrap | 是否自动换行，仅在 horizontal 时有效 | `boolean` | `false` |

## 主题定制

### 样式变量

组件提供了下列 CSS 变量，可用于自定义样式，使用方法请参考 ConfigProvider 组件。

| 名称 | 默认值 | 描述 |
| --- | --- | --- |
| `--nutui-space-gap` | `8px` | 间距大小 |

## 项目落地提醒

- 适用于同一行/列多个元素间需要统一间距的场景
- 比手写 `margin` 更语义化，更易维护
- `wrap` 配合 `direction="horizontal"` 实现自动换行标签列表
