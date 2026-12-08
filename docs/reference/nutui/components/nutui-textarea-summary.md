# TextArea 多行输入框

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/textarea

## 引入

```tsx
import { TextArea } from '@nutui/nutui-react-taro'
```

## 示例代码

### 非受控（defaultValue）

```tsx
<TextArea
  plain
  defaultValue="初始内容"
  onChange={(value) => console.log(value)}
/>
```

### 受控（value + onChange）

```tsx
const [text, setText] = useState('')

<TextArea
  plain
  value={text}
  placeholder="输入消息"
  onChange={(value) => setText(value)}
/>
```

### 字数统计 + 限制

```tsx
<TextArea
  maxLength={200}
  showCount
  placeholder="最多200字"
  onChange={(value) => console.log(value)}
/>
```

### 自动高度

```tsx
<TextArea
  autoSize
  placeholder="输入内容自动扩展"
  onChange={(value) => console.log(value)}
/>
```

## Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `value` | 受控值 | `string` | `-` |
| `defaultValue` | 非受控初始值 | `string` | `-` |
| `placeholder` | 占位文字 | `string` | `请输入内容` |
| `maxLength` | 最大字符数 | `number` | `140` |
| `rows` | 行数（H5 only） | `number` | `2` |
| `showCount` | 显示字数统计 | `boolean` | `false` |
| `autoSize` | 自动扩展高度（小程序用这个，不用 rows） | `boolean` | `false` |
| `plain` | 纯文本样式（无边框/背景，适合自定义样式） | `boolean` | `false` |
| `disabled` | 禁用 | `boolean` | `false` |
| `readOnly` | 只读 | `boolean` | `false` |
| `onChange` | 内容变化回调，**直接返回 string**，不是 event | `(value: string) => void` | `-` |
| `onBlur` | 失焦回调 | `(event: Event) => void` | `-` |
| `onFocus` | 聚焦回调 | `(event: Event) => void` | `-` |

## 与 Taro 原生 Textarea 的区别

| 特性 | NutUI `TextArea` | Taro `Textarea` |
|------|-----------------|-----------------|
| onChange | `(value: string)` | `onInput={(e) => e.detail.value}` |
| 自动高度 | `autoSize` | `autoHeight` |
| 最大长度 | `maxLength` | `maxlength` |
| 无边框样式 | `plain` prop | 需自定义 CSS |

## 项目落地提醒

- 小程序端自动高度用 `autoSize`，不用 `rows`
- `plain={true}` 去掉组件自带边框和背景，方便用 className 完全控制外观
- 受控模式下 `onChange` 直接给 string，无需 `e.detail.value`
