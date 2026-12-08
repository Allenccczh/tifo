# Layout 布局

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/layout
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/layout

用于快速进行布局。基于 24 栅格系统。

## 引入

```tsx
import { Row, Col } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础布局

```tsx
import React from 'react'
import { Row, Col } from '@nutui/nutui-react-taro'

const Demo = () => {
  return (
    <>
      <Row>
        <Col span="24">
          <div className="layout-flex-content">span:24</div>
        </Col>
      </Row>
      <Row>
        <Col span="12">
          <div className="layout-flex-content">span:12</div>
        </Col>
        <Col span="12">
          <div className="layout-flex-content layout-flex-content-light">span:12</div>
        </Col>
      </Row>
      <Row>
        <Col span="8">
          <div className="layout-flex-content">span:8</div>
        </Col>
        <Col span="8">
          <div className="layout-flex-content layout-flex-content-light">span:8</div>
        </Col>
        <Col span="8">
          <div className="layout-flex-content">span:8</div>
        </Col>
      </Row>
      <Row>
        <Col span="6">
          <div className="layout-flex-content">span:6</div>
        </Col>
        <Col span="6">
          <div className="layout-flex-content layout-flex-content-light">span:6</div>
        </Col>
        <Col span="6">
          <div className="layout-flex-content">span:6</div>
        </Col>
        <Col span="6">
          <div className="layout-flex-content layout-flex-content-light">span:6</div>
        </Col>
      </Row>
    </>
  )
}
```

### 分栏间隔

通过 `gutter` 属性设置列元素之间的间距，默认间距为 0。

```tsx
<Row gutter="10">
  <Col span="8">
    <div className="layout-flex-content">span:8</div>
  </Col>
  <Col span="8">
    <div className="layout-flex-content layout-flex-content-light">span:8</div>
  </Col>
  <Col span="8">
    <div className="layout-flex-content">span:8</div>
  </Col>
</Row>
```

### Flex 布局

通过 `type="flex"` 启用 flex 布局，配合 `justify` 控制主轴对齐方式。

```tsx
{/* 不换行 */}
<Row type="flex" wrap="nowrap">
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
</Row>

{/* 居中对齐 */}
<Row type="flex" justify="center">
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
</Row>

{/* 右对齐 */}
<Row type="flex" justify="end">
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
</Row>

{/* 两端对齐 */}
<Row type="flex" justify="space-between">
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
</Row>

{/* 等间距 */}
<Row type="flex" justify="space-around">
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
  <Col span="6"><div>span:6</div></Col>
</Row>
```

## Row

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| type | 布局方式，可选值为 `flex` | `string` | `-` |
| gutter | 列元素之间的间距（单位为px） | `string` \| `number` | `0` |
| justify | Flex 主轴对齐方式，可选值为 `start` `end` `center` `space-around` `space-between` | `string` | `start` |
| align | Flex 交叉轴对齐方式，可选值为 `flex-start` `center` `flex-end` | `string` | `flex-start` |
| wrap | Flex 是否换行，可选值为 `nowrap` `wrap` `reverse` | `string` | `nowrap` |
| onClick | 点击时触发 | `(event: MouseEvent, type: 'row' \| 'col') => void` | `-` |

## Col

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| span | 列元素宽度（共分为24份，例如设置一行3个，那么 span 值为 8） | `string` \| `number` | `24` |
| offset | 列元素偏移距离 | `string` \| `number` | `0` |
| onClick | 点击时触发 | `(event: MouseEvent, type: 'row' \| 'col') => void` | `-` |

## 主题定制

### 样式变量

组件提供了下列 CSS 变量，可用于自定义样式，使用方法请参考 ConfigProvider 组件。

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| `--nutui-col-default-margin-bottom` | col 组件的下边距 | `15px` |

## 项目落地提醒

- 24 栅格系统，与 Bootstrap 类似
- `gutter` 只接受 px 值，不会被 pxtransform 转换
- Flex 布局需要显式设置 `type="flex"`
- 页面级区块排版优先用 `Row + Col`，细粒度微布局用 `Space` 或直接写 flex
