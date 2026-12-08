# DatePicker 日期选择器

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/datepicker
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/datepicker

时间选择器，支持日期、年月、时分等维度，通常与弹出层组件配合使用。

## 引入

```tsx
import { DatePicker } from '@nutui/nutui-react-taro'
```

## 示例代码

### 选择日期

```tsx
import React, { useState } from 'react'
import { DatePicker, Cell, type PickerOption } from '@nutui/nutui-react-taro'

const Demo = () => {
  const defaultValue = new Date()
  const defaultDescription = `${defaultValue.getFullYear()}-${defaultValue.getMonth() + 1}-${defaultValue.getDate()}`
  const [show, setShow] = useState(false)
  const [desc, setDesc] = useState(defaultDescription)

  const confirm = (values: (string | number)[], options: PickerOption[]) => {
    setDesc(options.map((option) => option.text).join(' '))
  }

  return (
    <>
      <Cell
        title="显示中文"
        description={desc}
        onClick={() => setShow(true)}
      />
      <DatePicker
        title="日期选择"
        visible={show}
        defaultValue={new Date(defaultDescription)}
        showChinese
        onCancel={() => setShow(false)}
        onConfirm={(options, values) => {
          setShow(false)
          confirm(values, options)
        }}
      />
    </>
  )
}
```

### 受控模式

```tsx
const [value, setValue] = useState('2023/01/01')
const [show, setShow] = useState(false)

<DatePicker
  title="日期选择"
  visible={show}
  value={new Date(value)}
  showChinese
  onClose={() => setShow(false)}
  threeDimensional={false}
  onChange={(options, values) => {
    const v = values.join('/')
    setValue(v)
  }}
/>
```

### 选择月日

DatePicker 通过 `type` 属性来定义需要选择的时间类型。设置为 `year-month` 即可选择年份和月份，设置为 `month-day` 即可选择月份和日期。

```tsx
<DatePicker type="year-month" ... />
<DatePicker type="month-day" ... />
```

### 选择年月日时分

将 `type` 设置为 `datetime` 即可选择完整的时间。

```tsx
<DatePicker type="datetime" ... />
```

### 选择时分秒

```tsx
<DatePicker type="time" ... />
```

### 选择时分

```tsx
<DatePicker type="hour-minutes" ... />
```

### 格式化选项

通过传入 `formatter` 函数，可以对选项文字进行格式化处理。`showChinese` 属性同样为选项后面添加文案，但 `formatter` 函数的优先级高于 `showChinese` 属性。

```tsx
<DatePicker
  formatter={(type, option) => {
    if (type === 'year') option.text += '年'
    if (type === 'month') option.text += '月'
    if (type === 'day') option.text += '日'
    return option
  }}
/>
```

### 分钟数递增步长设置

```tsx
<DatePicker type="time" minuteStep={5} ... />
```

### 过滤选项

通过 `filter` 函数可以对选项数组进行过滤，实现自定义时间间隔。

```tsx
<DatePicker
  type="time"
  filter={(type, options) => {
    if (type === 'minute') {
      return options.filter((option) => Number(option.value) % 5 === 0)
    }
    return options
  }}
/>
```

## DatePicker

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultValue | 初始值 | `Date` | `null` |
| value | 受控 | `Date` | `null` |
| visible | 是否可见 | `boolean` | `false` |
| type | 类时间类型，可选值 `date` `time` `year-month` `month-day` `datehour` `datetime` `hour-minutes` | `string` | `date` |
| minuteStep | 分钟步进值 | `number` | `1` |
| showChinese | 每列是否展示中文 | `boolean` | `false` |
| title | 设置标题 | `string` | `null` |
| startDate | 开始日期 | `Date` | `十年前` |
| endDate | 结束日期 | `Date` | `十年后` |
| formatter | 选项格式化函数 | `(type: string, option: PickerOption) => PickerOption` | `-` |
| pickerProps | 透传 picker 属性 | `object` | `-` |
| filter | 选项过滤函数 | `(type: string, option: PickerOption) => PickerOption[]` | `-` |
| threeDimensional | 是否开启 3D 效果 | `boolean` | `true` |
| onConfirm | 点击确定按钮时候回调 | `(options, value) => void` | `-` |
| onCancel | 点击取消按钮时触发 | `() => void` | `-` |
| onClose | 确定和取消时，都触发 | `(options, value) => void` | `-` |
| onChange | 选项改变时触发 | `(options, value, index) => void` | `-` |

## 项目落地提醒

- `type` 决定了时间选择的维度，常用的有 `date`（年月日）、`datetime`（年月日时分）、`time`（时分秒）
- `defaultValue` 和 `value` 都接受 `Date` 对象
- `formatter` 可以自定义每个选项的文本，优先级高于 `showChinese`
- `filter` 可以过滤选项，实现自定义间隔（如每 5 分钟）
- `threeDimensional={false}` 可以取消 3D 滚动效果
- `pickerProps` 可以透传给底层 Picker 组件，如设置 `popupProps`
