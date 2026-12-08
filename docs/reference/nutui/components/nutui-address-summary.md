# Address 地址

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/address
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/address

地址选择，底层依赖 Cascader 组件。

## 引入

```tsx
import { Address } from '@nutui/nutui-react-taro'
```

## 示例代码

### 选择自定义地址

```tsx
import React, { useState } from 'react'
import { Address, Cell } from '@nutui/nutui-react-taro'

const Demo = () => {
  const [text, setText] = useState('请选择地址')
  const [visible, setVisible] = useState(false)
  const [options] = useState([
    {
      value: '浙江',
      text: '浙江',
      children: [
        {
          value: '杭州',
          text: '杭州',
          disabled: true,
          children: [
            { value: '西湖区', text: '西湖区', disabled: true },
            { value: '余杭区', text: '余杭区' },
          ],
        },
        {
          value: '温州',
          text: '温州',
          children: [
            { value: '鹿城区', text: '鹿城区' },
            { value: '瓯海区', text: '瓯海区' },
          ],
        },
      ],
    },
    {
      value: '福建',
      text: '福建',
      children: [
        {
          value: '福州',
          text: '福州',
          children: [
            { value: '鼓楼区', text: '鼓楼区' },
            { value: '台江区', text: '台江区' },
          ],
        },
      ],
    },
  ])

  return (
    <>
      <Cell
        title="选择地址"
        description={text}
        onClick={() => setVisible(true)}
      />
      <Address
        visible={visible}
        options={options}
        title="选择地址"
        onChange={(value, params) => {
          setText(value.join(''))
        }}
        onClose={() => setVisible(false)}
      />
    </>
  )
}
```

### 选中省市区

如果想选中某个省市区，同级联组件。通过 `defaultValue` 设置初始选中值。

### 选择已有地址

`type="exist"` 模式下，展示已有地址列表供用户选择。

```tsx
<Address
  visible={visible}
  type="exist"
  existList={existList}
  onExistSelect={(data) => console.log(data)}
  onClose={() => setVisible(false)}
/>
```

### 自定义图标

通过 `defaultIcon`、`selectIcon`、`closeIcon`、`backIcon` 自定义图标。

### 自定义地址与已有地址切换

设置 `custom` 可以在自定义选择和已有地址列表之间切换。

### 非受控模式

通过 `defaultVisible` 设置初始打开状态。

## Address

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| visible | 是否打开地址选择 | `boolean` | `-` |
| defaultVisible | 初始地址选择打开/关闭状态 | `boolean` | `-` |
| type | 地址选择类型 `exist` / `custom` | `string` | `custom` |
| existList | 已存在地址列表，每个地址对象必传值 provinceName、cityName、countyName、townName、addressDetail、selectedAddress | `Array` | `[]` |
| defaultIcon | 已有地址列表默认图标，`type='exist'` 时生效 | `ReactNode` | `-` |
| selectIcon | 已有地址列表选中图标，`type='exist'` 时生效 | `ReactNode` | `-` |
| closeIcon | 自定义关闭弹框按钮图标 | `ReactNode` | `-` |
| backIcon | 自定义地址与已有地址切换时，自定义返回的按钮图标 | `ReactNode` | `-` |
| custom | 是否可以切换自定义地址选择，`type='exist'` 时生效 | `boolean` \| `string` | `true` |
| onExistSelect | 选择已有地址列表时触发 | `(data: AddressList) => void` | `-` |
| onSwitch | 点击'选择其他地址'或自定义地址选择左上角返回按钮触发 | `(data: { type: string }) => void` | `-` |
| onClose | 关闭弹框时触发 | `() => void` | `-` |

### Ref

通过 ref 可以获取到 Address 实例并调用实例方法。

| 方法名 | 说明 | 参数 |
| --- | --- | --- |
| open | 打开地址选择 | `-` |
| close | 关闭地址选择 | `-` |

更多参数可参考 `Cascader` 组件。

## 项目落地提醒

- Address 底层依赖 `Cascader` 级联选择器
- `options` 数据结构需要有 `value`、`text`、`children` 字段
- 支持 `disabled` 禁用某些选项
- 当前项目有自定义 `region-picker` 组件，可能已封装过 Address
