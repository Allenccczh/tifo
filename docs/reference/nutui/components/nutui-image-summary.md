# Image 图片

> 官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/image
> 源码：https://github.com/jdf2e/nutui-react/tree/next/src/packages/image

增强版的 img 标签，提供多种图片填充模式，支持图片加载中提示、加载失败提示。

## 引入

```tsx
import { Image } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

借助 Taro Image 标签实现，可以透传使用 Taro Image 的属性。

```tsx
import React from 'react'
import { Image } from '@nutui/nutui-react-taro'

const Demo = () => {
  const src = 'https://storage.360buyimg.com/imgtools/e067cd5b69-07c864c0-dd02-11ed-8b2c-d7f58b17086a.png'
  return <Image src={src} height={200} />
}
```

### 圆形图片

通过 `radius` 属性可以设置图片变圆。注意当图片宽高不相等且 fit 为 contain 或 scale-down 时，将无法填充一个完整的圆形。

```tsx
<Image src={src} width={100} height={100} radius="50%" />
```

### 加载中提示

`Image` 组件提供了默认的加载中提示，支持通过 `loading` 自定义内容。

```tsx
<Image src={src} loading={<span>加载中...</span>} />
```

### 加载失败

`Image` 组件提供了默认的加载失败提示，支持通过 `error` 自定义内容。

```tsx
<Image src="invalid-url" error={<span>加载失败</span>} />
```

也可以用 NutUI 图标自定义失败图标：

```tsx
import { Failure } from '@nutui/icons-react-taro'

<Image src="https://x" width={80} height={80} error={<Failure />} />
```

### Image + text 模式

`Image` 组件和文本组合。

```tsx
<Cell>
  <Image
    src="http://m.360buyimg.com/babel/s181x181_jfs/t1/210178/19/10205/31538/619bbcd9E5071aed5/8e1b7eb632aeed49.png"
    width={30}
    height={30}
  />
  <View style={{ width: pxTransform(200), marginLeft: pxTransform(10) }}>
    雪纺衫女2021年春季新款洋气轻熟上衣
  </View>
</Cell>
```

### 填充模式

通过 Taro Image 的 `mode` 属性设置图片填充模式：

| mode 值 | 说明 |
| --- | --- |
| `scaleToFill` | 不保持纵横比缩放图片，使图片的宽高完全拉伸至填满元素 |
| `aspectFit` | 保持纵横比缩放图片，使图片的长边能完全显示出来 |
| `aspectFill` | 保持纵横比缩放图片，只保证图片的短边能完全显示出来 |
| `widthFix` | 宽度不变，高度自动变化，保持原图宽高比不变 |
| `heightFix` | 高度不变，宽度自动变化，保持原图宽高比不变 |

```tsx
<Image src={src} mode="aspectFit" width={80} height={80} />
<Image src={src} mode="aspectFill" width={80} height={80} />
```

### 图片懒加载

通过 Taro Image 的 `lazyLoad` 属性设置，需在 `ScrollView` 中使用：

```tsx
import { ScrollView } from '@tarojs/components'

<ScrollView style={{ height: '350px' }} scrollY>
  <Image src={src} lazyLoad width="100%" height="150" />
</ScrollView>
```

## Image

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| src | 图片链接 | `string` | `-` |
| width | 宽度，默认单位 `px` | `string` | `-` |
| height | 高度，默认单位 `px` | `string` | `-` |
| radius | 圆角大小 | `string` \| `number` | `-` |
| error | 是否展示图片加载失败 | `boolean \| ReactNode` | `true` |
| loading | 是否展示加载中图片 | `boolean \| ReactNode` | `true` |
| onLoad | 图片加载完后触发 | `() => void` | `-` |
| onError | 图片加载失败后触发 | `() => void` | `-` |

### 直接使用 Taro 现有 Image 组件开发

[参考文档](https://taro-docs.jd.com/docs/components/media/image)

## 项目落地提醒

- NutUI Image 底层包装了 Taro Image 组件，可以透传 Taro Image 的属性
- 适合需要 loading/error 状态的场景
- 简单场景也可以直接用 Taro 的 `<Image>` 组件
