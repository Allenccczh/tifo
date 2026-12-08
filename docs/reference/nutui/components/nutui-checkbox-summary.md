# Checkbox 复选按钮

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/checkbox
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/checkbox

多选按钮用于选择。

## 引入

```tsx
import { Checkbox } from '@nutui/nutui-react-taro'
```

## 示例代码

### 非受控

```tsx
import React, { useState } from 'react'
import { Checkbox, Cell } from '@nutui/nutui-react-taro'

const Demo = () => {
  return (
    <Cell>
      <Checkbox label="复选框" defaultChecked={false} />
    </Cell>
  )
}
```

### 受控

```tsx
const [checked, setChecked] = useState(true)

<Checkbox
  checked={checked}
  onChange={(val) => setChecked(val)}
  label="受控复选框"
/>
```

### shape 为 button

```tsx
<Checkbox shape="button" label="复选框" defaultChecked={false} />
```

### 半选状态

通过 `indeterminate` 属性设置半选状态。

### 禁用状态

```tsx
<Checkbox disabled label="禁用" />
```

### 自定义尺寸

### 自定义图标

建议同时设置 `icon` 和 `activeIcon` 属性。

```tsx
import { Checklist } from '@nutui/icons-react-taro'

<Checkbox
  activeIcon={<Checklist />}
  label="自定义图标"
/>
```

### Checkbox.Group 使用

```tsx
import React, { useState } from 'react'
import { Checkbox, Cell } from '@nutui/nutui-react-taro'

const Demo = () => {
  const [checkboxgroup1, setCheckboxgroup1] = useState(['1'])

  return (
    <Cell>
      <Checkbox.Group
        defaultValue={checkboxgroup1}
        direction="horizontal"
        onChange={(value) => setCheckboxgroup1(value)}
      >
        <Checkbox value="1">选项1</Checkbox>
        <Checkbox value="2">选项2</Checkbox>
        <Checkbox value="3">选项3</Checkbox>
        <Checkbox value="4">选项4</Checkbox>
      </Checkbox.Group>
    </Cell>
  )
}
```

### Checkbox.Group 禁用

```tsx
<Checkbox.Group disabled defaultValue={['1']}>
  <Checkbox value="1">选项1</Checkbox>
  <Checkbox value="2">选项2</Checkbox>
</Checkbox.Group>
```

### Checkbox.Group 全选/取消

通过 ref 调用 `toggle` 方法。

```tsx
const checkboxGroupRef = useRef(null)

<Checkbox.Group ref={checkboxGroupRef} defaultValue={['1']}>
  <Checkbox value="1">选项1</Checkbox>
  <Checkbox value="2">选项2</Checkbox>
</Checkbox.Group>

<Button onClick={() => checkboxGroupRef.current?.toggle(true)}>全选</Button>
<Button onClick={() => checkboxGroupRef.current?.toggle(false)}>取消全选</Button>
<Button onClick={() => checkboxGroupRef.current?.reverse()}>反选</Button>
```

### 限制最大可选数 / 至少选择数

```tsx
<Checkbox.Group max={3} min={1}>
  ...
</Checkbox.Group>
```

### 配置 options 渲染复选按钮

```tsx
<Checkbox.Group
  options={[
    { label: '选项A', value: 'a' },
    { label: '选项B', value: 'b' },
    { label: '选项C', value: 'c', disabled: true },
  ]}
/>
```

### 列表模式

```tsx
<Checkbox.Group list>
  <Checkbox value="1">选项1</Checkbox>
  <Checkbox value="2">选项2</Checkbox>
</Checkbox.Group>
```

## Checkbox

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| checked | 是否选中 | `boolean` | `false` |
| defaultChecked | 初始是否选中 | `boolean` | `false` |
| disabled | 是否禁用选择 | `boolean` | `false` |
| labelPosition | 文本所在的位置 | `'left' \| 'right'` | `right` |
| icon | 选中前 | `ReactNode` | `'CheckNormal'` |
| activeIcon | 选中后 | `ReactNode` | `'Checked'` |
| indeterminateIcon | 半选状态 | `ReactNode` | `'CheckDisabled'` |
| label | 复选框的文本内容 | `string` | `-` |
| value | 标识值，用于 Group 模式 | `string` \| `number` | `-` |
| shape | 形状 | `'button' \| 'round'` | `round` |
| onChange | 值变化时触发 | `(value: boolean) => void` | `-` |

## Checkbox.Group

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| value | 当前选中项的标识符 | `string[]` \| `number[]` | `-` |
| defaultValue | 初始选中项的标识符 | `string[]` \| `number[]` | `-` |
| disabled | 是否禁用选择，将用于其下的全部复选框 | `boolean` | `false` |
| max | 限制最大可选数 | `number` | `-` |
| min | 限制至少选择数 | `number` | `-` |
| labelPosition | 文本所在的位置 | `'left' \| 'right'` | `right` |
| direction | 使用横纵方向，可选值 `horizontal`、`vertical` | `string` | `vertical` |
| options | 配置 options 渲染复选按钮 | `Array<{ label: string, value: string, disabled?: boolean }>` | `-` |
| list | 列表模式 | `boolean` | `false` |
| onChange | 值变化时触发 | `(value: string[]) => void` | `-` |

### Ref

| 方法名 | 说明 | 参数 |
| --- | --- | --- |
| toggle | 全选/取消 | 传 `true` 表示全选，传 `false` 表示取消全选 |
| reverse | 反选 | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-checkbox-label-color` | label 的文本颜色 | `$color-title` |
| `--nutui-checkbox-label-margin-left` | label 的左边距 | `15px` |
| `--nutui-checkbox-label-font-size` | label 的字号 | `14px` |
| `--nutui-checkbox-button-font-size` | shape 为 button 的字号 | `12px` |
| `--nutui-checkbox-button-color` | 字体颜色 | `$color-text` |
| `--nutui-checkbox-button-background` | shape 为 button 的背景色 | `$color-background` |
| `--nutui-checkbox-label-button-border-color` | shape 为 button 的边框颜色 | `$color-primary` |
| `--nutui-checkbox-button-active-border` | shape 为 button 选中态的边框 | `1px solid $color-primary` |
| `--nutui-checkbox-button-padding` | shape 为 button 的内边距 | `5px 18px` |
| `--nutui-checkbox-button-border-radius` | shape 为 button 的圆角 | `15px` |

## 项目落地提醒

- 支持受控和非受控两种模式
- `Checkbox.Group` 的 `value` 是数组类型
- `shape="button"` 可以渲染按钮样式的复选框
- `options` 方式可以简化渲染，不需要手写每个 Checkbox
- `max` 和 `min` 可以限制选择数量
- 通过 ref 的 `toggle` 和 `reverse` 方法实现全选/反选
