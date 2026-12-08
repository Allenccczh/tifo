# Input 输入框

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/input
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/input

用户可以在文本框里输入内容。

## 引入

```tsx
import { Input } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React from 'react'
import { Input } from '@nutui/nutui-react-taro'

const Demo = () => {
  return (
    <Input
      placeholder="请输入文本"
      onChange={(v) => console.log('onChange', v)}
    />
  )
}
```

### 非受控

```tsx
<Input defaultValue="初始值" placeholder="请输入" />
```

### 受控

```tsx
const [value, setValue] = useState('')

<Input
  value={value}
  placeholder="请输入"
  onChange={(v) => setValue(v)}
/>
```

### 自定义类型

```tsx
<Input type="text" placeholder="文本" />
<Input type="password" placeholder="密码" />
<Input type="number" placeholder="数字" />
<Input type="digit" placeholder="整数" />
```

### 禁用和只读

```tsx
<Input disabled placeholder="禁用" />
<Input readOnly value="只读内容" />
```

### 显示清除图标

```tsx
<Input clearable placeholder="可清除" />
```

### 受控下的清除

```tsx
const [value, setValue] = useState('可清除内容')

<Input
  clearable
  value={value}
  onChange={(v) => setValue(v)}
  onClear={() => setValue('')}
/>
```

### 字数统计

通过 `maxLength` 限制输入。

### 带密码可见

```tsx
<Input type="password" placeholder="密码" />
```

### 格式化输入内容

```tsx
<Input
  formatter={(val) => val.replace(/\D/g, '')}
  formatTrigger="onChange"
  placeholder="只允许数字"
/>
```

### 对齐方式

```tsx
<Input align="left" placeholder="左对齐（默认）" />
<Input align="center" placeholder="居中对齐" />
<Input align="right" placeholder="右对齐" />
```

## Input

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultValue | 初始默认值 | `string` | `-` |
| value | 当前值 | `string` | `-` |
| type | 输入框类型，支持原生 input 标签的所有 type 属性，另外还支持 `number` `digit` | `string` | `text` |
| name | 组件名字，用于表单提交获取数据 | `string` | `-` |
| placeholder | 输入框为空时占位符 | `string` | `-` |
| align | 输入框内容对齐方式，可选值 `left`、`center`、`right` | `string` | `left` |
| disabled | 是否禁用 | `boolean` | `false` |
| readOnly | 是否只读 | `boolean` | `false` |
| autoFocus | 是否自动获得焦点，iOS 系统不支持该属性 | `boolean` | `false` |
| maxLength | 限制最长输入字符 | `string` \| `number` | `-` |
| clearable | 展示清除 Icon | `boolean` | `false` |
| clearIcon | 清除图标 Icon | `ReactNode` | `MaskClose` |
| confirmType | 键盘右下角按钮的文字，仅在 `type='text'` 时生效，可选值 `send` `search` `next` `go` `done` | `string` | `done` |
| formatter | 输入内容格式化函数 | `(val: string) => string` | `-` |
| formatTrigger | 格式化函数触发的时机，可选值为 `onChange`、`onBlur` | `string` | `-` |
| onChange | 输入框内容变化时触发 | `(value: string) => void` | `-` |
| onBlur | 失去焦点后触发 | `(value: string) => void` | `-` |
| onFocus | 获得焦点后触发 | `(value: string) => void` | `-` |
| onClear | 点击清空按钮时触发 | `(value: string) => void` | `-` |
| onClick | 点击 input 容器触发 | `(event: MouseEvent<HTMLDivElement>) => void` | `-` |

此外还支持 Taro 中的 [Input 属性](https://docs.taro.zone/docs/components/forms/input/)。

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-input-border-bottom` | 边框颜色 | `#eaf0fb` |
| `--nutui-input-border-bottom-width` | 边框宽度 | `0px` |
| `--nutui-input-color` | 文本颜色 | `$color-title` |
| `--nutui-input-disabled-color` | 禁用的文本颜色 | `#c8c9cc` |
| `--nutui-input-background-color` | 输入框背景颜色 | `$color-background-overlay` |
| `--nutui-input-border-radius` | 输入框圆角 | `0` |
| `--nutui-input-font-size` | 文本字号 | `$font-size-base` |
| `--nutui-input-padding` | 输入框容器的内边距 | `10px 25px` |

## 项目落地提醒

- 支持受控（`value`）和非受控（`defaultValue`）两种模式
- `type="digit"` 只允许数字，`type="number"` 允许小数点
- `clearable` 显示清除按钮，受控模式下需配合 `onClear` 手动重置 value
- `formatter` 可以格式化输入内容，如只允许数字、限制格式等
- `confirmType` 控制小程序键盘右下角按钮文字
- 也支持 Taro Input 组件的原生属性透传
