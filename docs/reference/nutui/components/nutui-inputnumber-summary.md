# InputNumber 数字输入框

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/inputnumber
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/inputnumber

通过点击按钮控制数字增减。

## 引入

```tsx
import { InputNumber } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

初始化一个默认值。

```tsx
<InputNumber defaultValue={1} />
```

### 步长设置

设置步长 `step` 为 5。

```tsx
<InputNumber defaultValue={0} step={5} />
```

### 限制输入范围

`min` 和 `max` 属性分别表示最小值和最大值。

```tsx
<InputNumber defaultValue={10} min={1} max={20} />
```

### 禁用状态

`disabled` 禁用状态下无法点击按钮或修改输入框。

```tsx
<InputNumber defaultValue={0} disabled />
```

### 只读禁用输入框

`readOnly` 设置只读禁用输入框输入行为（但按钮仍可用）。

```tsx
<InputNumber defaultValue={0} readOnly />
```

### 设置按钮样式

可使用 `ConfigProvider` 组件来设置按钮样式。

### 支持小数点

设置步长 `step` 为 0.1，`digits` 小数保留 1 位。

```tsx
<InputNumber defaultValue={5.5} step={0.1} digits={1} />
```

### 支持异步修改

通过 `onChange` 事件和 `value` 进行异步修改。

```tsx
const [value, setValue] = useState(0)

<InputNumber
  value={value}
  async
  onChange={(val) => {
    setTimeout(() => setValue(val), 2000)
  }}
/>
```

### 支持 formatter

```tsx
<InputNumber
  defaultValue={1000}
  formatter={(val) => `$ ${val}`}
/>
```

## InputNumber

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| allowEmpty | 是否允许内容为空 | `boolean` | `false` |
| defaultValue | 默认值 | `string` \| `number` | `0` |
| value | 当前值，受控值 | `string` \| `number` | `-` |
| min | 最小值限制 | `string` \| `number` | `1` |
| max | 最大值限制 | `string` \| `number` | `9999` |
| type | input 的类型 | `'digit' \| 'number'` | `digit` |
| step | 步长 | `string` \| `number` | `1` |
| digits | 设置保留的小数位 | `string` \| `number` | `0` |
| disabled | 禁用所有功能 | `boolean` | `false` |
| readOnly | 只读状态禁用输入框操作行为 | `boolean` | `false` |
| async | 支持异步修改 | `boolean` | `false` |
| formatter | 指定输入框展示值的格式 | `(value: number \| string) => string` | `-` |
| onPlus | 点击增加按钮时触发 | `(e: MouseEvent) => void` | `-` |
| onMinus | 点击减少按钮时触发 | `(e: MouseEvent) => void` | `-` |
| onOverlimit | 点击不可用的按钮时触发 | `(e: MouseEvent) => void` | `-` |
| onChange | 值改变时触发 | `(param: string \| number, e: MouseEvent \| ChangeEvent<HTMLInputElement>) => void` | `-` |
| onFocus | 输入框获得焦点时触发 | `(e: FocusEvent<HTMLInputElement>) => void` | `-` |
| onBlur | 输入框失去焦点时触发 | `(e: ChangeEvent<HTMLInputElement>) => void` | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-inputnumber-input-width` | 数字输入框中 input 的宽度 | `40px` |
| `--nutui-inputnumber-input-height` | 数字输入框中 input 的高度 | `24px` |
| `--nutui-inputnumber-input-background-color` | 数字输入框中 input 的背景颜色 | `$color-background` |
| `--nutui-inputnumber-input-font-color` | 数字输入框中 input 的字号颜色 | `$color-title` |
| `--nutui-inputnumber-input-font-size` | 数字输入框中 input 的字号大小 | `14px` |
| `--nutui-inputnumber-input-border` | 数字输入框中 input 的 border 值 | `0` |
| `--nutui-inputnumber-input-border-radius` | 数字输入框中 input 的圆角 | `6px` |
| `--nutui-inputnumber-input-margin` | 数字输入框中 input 的 margin 值 | `0` |
| `--nutui-inputnumber-button-width` | 数字输入框左右按钮的宽度 | `14px` |
| `--nutui-inputnumber-button-height` | 数字输入框左右按钮的高度 | `16px` |
| `--nutui-inputnumber-button-border-radius` | 数字输入框左右按钮的圆角 | `30px` |
| `--nutui-inputnumber-button-background-color` | 数字输入框左右按钮的背景色 | `transparent` |
| `--nutui-inputnumber-icon-color` | 数字输入框中 icon 的颜色 | `$color-text` |
| `--nutui-inputnumber-icon-size` | 数字输入框中 icon 的大小 | `8px` |
| `--nutui-inputnumber-disabled-color` | 数字输入框禁用色 | `$color-text-disabled` |

## 项目落地提醒

- 在 Form 中使用时需要 `getValueFromEvent={(...args) => args[0]}`
- `min` 默认是 1，注意如果需要从 0 开始要显式设置
- `digits` 控制小数位数，`step` 支持小数
- `async` 模式下需要手动在回调中更新 value
- `formatter` 仅影响显示，不影响实际值
