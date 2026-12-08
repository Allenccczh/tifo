# Rate 评分

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/rate
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/rate

用于快速的评级操作，或对评价进行展示。

## 引入

```tsx
import { Rate } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

```tsx
import React from 'react'
import { Rate } from '@nutui/nutui-react-taro'

const Demo = () => {
  return <Rate defaultValue={3} />
}
```

### 受控方式

```tsx
const [value, setValue] = useState(3)

<Rate value={value} onChange={(val) => setValue(val)} />
```

### 半星

```tsx
<Rate defaultValue={3.5} allowHalf />
```

### 自定义 icon

```tsx
import { HeartFill } from '@nutui/icons-react-taro'

<Rate
  defaultValue={3}
  checkedIcon={<HeartFill />}
  uncheckedIcon={<HeartFill />}
/>
```

### 自定义数量

```tsx
<Rate defaultValue={3} count={10} />
```

### 最少选中数量（支持半星）

```tsx
<Rate defaultValue={2} min={1} allowHalf />
```

### 自定义颜色

通过 CSS 变量设置。

### 禁用状态

```tsx
<Rate defaultValue={3} disabled />
```

### 只读状态

```tsx
<Rate defaultValue={3} readOnly />
```

### 滑动选择

```tsx
<Rate defaultValue={3} touchable />
```

### 滑动事件

```tsx
<Rate
  defaultValue={3}
  touchable
  onTouchEnd={(event, value) => console.log('滑动结束', value)}
/>
```

## Rate

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| defaultValue | 非受控的 star 默认值 | `number` | `0` |
| value | 受控的 star 数值 | `number` | `0` |
| count | star 总数 | `number` | `5` |
| min | 最少选中 star 数量 | `number` | `0` |
| uncheckedIcon | 使用图标（未选中） | `ReactNode` | `star-n` |
| checkedIcon | 使用图标（选中） | `ReactNode` | `star-n` |
| allowHalf | 是否半星 | `boolean` | `false` |
| readOnly | 是否只读 | `boolean` | `false` |
| disabled | 是否禁用 | `boolean` | `false` |
| touchable | 是否允许滑动选择 | `boolean` | `false` |
| onChange | 当前 star 数修改时触发 | `(value: number) => void` | `-` |
| onTouchEnd | touch 滑动结束时触发 | `(event: TouchEvent, value: number) => void` | `-` |

## 主题定制

### 样式变量

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-rate-item-margin` | 间距 | `14px` |
| `--nutui-rate-icon-color` | icon 激活颜色 | `$color-primary` |
| `--nutui-rate-icon-inactive-color` | icon 未激活颜色 | `$color-text-disabled` |

## 项目落地提醒

- 支持受控和非受控两种模式
- `allowHalf` 开启半星模式
- `touchable` 需要显式开启才能滑动选择
- `min` 可以设置最少选择数量
- 自定义图标从 `@nutui/icons-react-taro` 引入
