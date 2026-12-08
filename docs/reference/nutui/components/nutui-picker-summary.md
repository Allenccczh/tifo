# Picker 选择器

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/picker
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/picker

提供多个选项集合供用户选择其中一项。

## 引入

```tsx
import { Picker } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React, { useState } from 'react'
import { Picker, Cell } from '@nutui/nutui-react-taro'

interface PickerOption {
  text: string | number
  value: string | number
  disabled?: boolean
  children?: PickerOption[]
  className?: string | number
}

const Demo = () => {
  const [visible, setVisible] = useState(false)
  const [baseDesc, setBaseDesc] = useState('')
  const listData = [
    [
      { value: 1, text: '南京市' },
      { value: 2, text: '无锡市' },
      { value: 3, text: '海北藏族自治区' },
      { value: 4, text: '北京市' },
      { value: 5, text: '连云港市' },
      { value: 8, text: '大庆市' },
      { value: 9, text: '绥化市' },
      { value: 10, text: '潍坊市' },
      { value: 12, text: '乌鲁木齐市' },
    ],
  ]

  const confirmPicker = (options: PickerOption[], values: (string | number)[]) => {
    let description = ''
    options.forEach((option: any) => {
      description += ` ${option.text}`
    })
    setBaseDesc(description)
  }

  return (
    <>
      <Cell
        title="请选择城市"
        description={baseDesc}
        onClick={() => setVisible(!visible)}
      />
      <Picker
        title="请选择城市"
        visible={visible}
        options={listData}
        onConfirm={(list, values) => confirmPicker(list, values)}
        onClose={() => setVisible(false)}
        onChange={(list, option, columnIndex) => console.log(columnIndex, option)}
      />
    </>
  )
}
```

### 默认选中项

通过 `defaultValue` 设置初始选中。

```tsx
<Picker defaultValue={[4]} options={listData} ... />
```

### 受控

```tsx
const [value, setValue] = useState([1])

<Picker
  value={value}
  options={listData}
  onConfirm={(list, values) => setValue(values)}
  ...
/>
```

### 多列样式

`options` 传入多个数组即可实现多列。

```tsx
const multiData = [
  [{ value: 1, text: '周一' }, { value: 2, text: '周二' }],
  [{ value: 'am', text: '上午' }, { value: 'pm', text: '下午' }],
]

<Picker options={multiData} ... />
```

### 平铺展示

通过设置 `threeDimensional={false}` 取消 3D 展示效果，并且通过设置 `duration` 可以控制快速滚动的时长。

```tsx
<Picker threeDimensional={false} duration={500} options={listData} ... />
```

### 多级联动

```tsx
const cascadeData = [
  {
    value: 1,
    text: '北京',
    children: [
      { value: 1, text: '朝阳区' },
      { value: 2, text: '海淀区' },
      { value: 3, text: '大兴区' },
      { value: 4, text: '东城区' },
      { value: 5, text: '西城区' },
      { value: 6, text: '丰台区' },
    ],
  },
  {
    value: 2,
    text: '上海',
    children: [
      { value: 1, text: '黄埔区' },
      { value: 2, text: '长宁区' },
      { value: 3, text: '普陀区' },
      { value: 4, text: '杨浦区' },
      { value: 5, text: '浦东新区' },
    ],
  },
]

<Picker options={cascadeData} ... />
```

### 异步获取

通过 `onChange` 动态更新 options 实现异步加载。

## Picker

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| visible | 是否可见 | `boolean` | `false` |
| title | 设置标题 | `string` | `-` |
| options | 列表数据 | `Array` | `[]` |
| value | 选中值，受控 | `Array` | `[]` |
| defaultValue | 默认选中 | `Array` | `[]` |
| threeDimensional | 是否开启 3D 效果 | `boolean` | `true` |
| duration | 快速滑动时惯性滚动的时长，单位 ms | `string` \| `number` | `1000` |
| popupProps | 透传 popup 属性 | `object` | `-` |
| closeOnOverlayClick | 是否点击遮罩关闭 | `boolean` | `true` |
| onConfirm | 点击确认按钮时候回调 | `(options, value) => void` | `-` |
| onChange | 每一列值变更时调用 | `(options, value) => void` | `-` |
| onCancel | 点击取消按钮时触发 | `() => void` | `-` |
| onClose | 确定和取消时，都触发 | `(options, value) => void` | `-` |
| afterClose | 联动时，关闭时回调 | `(options, value) => void` | `-` |

### options 数据结构

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| text | 选项的文字内容 | `string` \| `number` | `-` |
| value | 选项对应的值，且唯一 | `string` \| `number` | `-` |
| children | 用于级联选项 | `Array` | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-picker-title-cancel-color` | 取消文案的色值 | `$text-color` |
| `--nutui-picker-title-cancel-font-size` | 取消字号 | `14px` |
| `--nutui-picker-title-ok-color` | 确认文案的色值 | `$color-primary` |
| `--nutui-picker-title-ok-font-size` | 确认字号 | `14px` |
| `--nutui-picker-list-height` | 面板高度 | `252px` |
| `--nutui-picker-item-height` | 面板每一条数据高度 | `36px` |
| `--nutui-picker-item-text-color` | 面板每一条数据的字色 | `$color-title` |
| `--nutui-picker-item-text-font-size` | 面板每条数据字号 | `14px` |
| `--nutui-picker-item-active-line-border` | 面板当前选中的 border 值 | `1px solid #d8d8d8` |

## 项目落地提醒

- `options` 是数组的数组（单列：`[[...]]`，多列：`[[...], [...]]`），级联用 `children`
- `value` 和 `defaultValue` 是值的数组，对应每一列的选中值
- `onConfirm` 的第一个参数是选中的 options 数组，第二个是 values 数组
- `threeDimensional={false}` 取消 3D 效果可以优化性能
- 级联数据通过 `children` 嵌套定义
