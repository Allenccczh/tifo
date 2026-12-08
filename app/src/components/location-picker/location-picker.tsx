import { useState, type ReactNode } from 'react'
import { View } from '@tarojs/components'
import { Cascader } from '@nutui/nutui-react-taro'
import { provinces, citiesByProvince } from '@/data/regions'
import NativeRegionPicker from './native-region-picker'

type Props = {
  province?: string
  city?: string
  title?: string
  clearable?: boolean
  onConfirm: (province: string, city: string) => void
  children: ReactNode
}

const emptyRegionValue = '__empty_region__'
const cascadingOptions = provinces.map((p) => ({
  text: p,
  value: p,
  children: citiesByProvince[p]?.map((c) => ({ text: c, value: c })),
}))

export default function LocationPicker({
  province,
  city,
  title = '所在地',
  clearable = false,
  onConfirm,
  children,
}: Props) {
  const [visible, setVisible] = useState(false)

  if (process.env.TARO_ENV === 'weapp') {
    return (
      <NativeRegionPicker province={province} city={city} customItem={clearable ? '暂不选择' : undefined} onConfirm={onConfirm}>
        {children}
      </NativeRegionPicker>
    )
  }

  return (
    <>
      <View onClick={() => setVisible(true)}>{children}</View>
      <Cascader
        visible={visible}
        title={title}
        closeable
        value={province ? [province, ...(city ? [city] : [])] : []}
        options={clearable
          ? [{ text: '暂不选择', value: emptyRegionValue }, ...cascadingOptions]
          : cascadingOptions}
        onChange={(values) => {
          const p = String(values[0] ?? '')
          onConfirm(p === emptyRegionValue ? '' : p, String(values[1] ?? ''))
        }}
        onClose={() => setVisible(false)}
      />
    </>
  )
}
