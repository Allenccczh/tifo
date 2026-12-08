# Switch 开关

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/switch
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/switch

用来打开或关闭选项。

## 引入

```tsx
import { Switch } from '@nutui/nutui-react-taro'
```

## 示例代码

### 非受控

```tsx
<Switch defaultChecked />
```

### 受控

```tsx
import React, { useState } from 'react'
import { Switch } from '@nutui/nutui-react-taro'
import Taro from '@tarojs/taro'

const Demo = () => {
  const [checked, setChecked] = useState(true)

  const onChange = (value: boolean, event: any) => {
    Taro.showToast({ title: `2秒后异步触发 ${value}` })
    setTimeout(() => {
      setChecked(value)
    }, 2000)
  }

  return (
    <Switch
      checked={checked}
      onChange={(value, event) => onChange(value, event)}
    />
  )
}
```

### 禁用状态

```tsx
<Switch defaultChecked disabled />
```

### onChange 事件

```tsx
<Switch onChange={(value) => console.log('switch changed:', value)} />
```

### 自定义颜色

通过 CSS 变量设置。

### 支持文字

```tsx
<Switch activeText="开" inactiveText="关" />
```

## Switch

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultChecked | 开关状态，非受控 | `boolean` | `false` |
| checked | 开关状态，受控 | `boolean` | `false` |
| disabled | 禁用状态 | `boolean` | `false` |
| activeText | 打开时文字描述 | `string` | `-` |
| inactiveText | 关闭时文字描述 | `string` | `-` |
| onChange | 切换开关时触发 | `(value: boolean, event: Event) => void` | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-switch-close-background-color` | 开关关闭状态背景颜色 | `$color-text-disabled` |
| `--nutui-switch-open-background-color` | 开关打开状态背景颜色 | `$color-primary` |
| `--nutui-switch-close-disabled-background-color` | 开关关闭时的禁用时的背景颜色 | `rgba(0, 0, 0, 0.06)` |
| `--nutui-switch-open-disabled-background-color` | 开关打开时的禁用时的背景颜色 | `$color-primary-disabled` |
| `--nutui-switch-width` | 开关宽度 | `36px` |
| `--nutui-switch-height` | 开关高度 | `21px` |
| `--nutui-switch-line-height` | 开关行高 | `21px` |
| `--nutui-switch-border-radius` | 开关圆角大小 | `21px` |
| `--nutui-switch-inside-width` | 开关内部按钮宽度 | `13px` |
| `--nutui-switch-inside-height` | 开关内部按钮高度 | `13px` |
| `--nutui-switch-inside-open-transform` | 开关打开状态内部按钮位置 | `translateX(146%)` |
| `--nutui-switch-inside-close-transform` | 开关关闭状态内部按钮位置 | `translateX(30%)` |
| `--nutui-switch-close-line-bg-color` | 开关关闭状态内部按钮线条颜色 | `#f0f0f0` |

## 项目落地提醒

- 支持受控（`checked`）和非受控（`defaultChecked`）两种模式
- 在 Form 中使用时需设置 `valuePropName="checked"`
- `onChange` 回调的第一个参数是新的 boolean 值
- `activeText` / `inactiveText` 在开关上显示文字
