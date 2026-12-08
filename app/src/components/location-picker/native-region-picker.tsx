import type { ReactNode } from 'react'
import { Picker } from '@tarojs/components'

type Props = {
  province?: string
  city?: string
  customItem?: string
  onConfirm: (province: string, city: string) => void
  children: ReactNode
}

export const isMunicipality = (province?: string) => ['北京市', '天津市', '上海市', '重庆市'].includes(province ?? '')

export default function NativeRegionPicker({ province, city, customItem, onConfirm, children }: Props) {
  const selectedCity = isMunicipality(province) && city && city !== customItem ? province : city

  return (
    <Picker
      mode="region"
      level="city"
      value={[province || customItem || '', selectedCity || customItem || '']}
      customItem={customItem}
      onChange={({ detail: { value } }) => {
        const [p, c] = value
        onConfirm(p === customItem ? '' : p, p === customItem || c === customItem ? '' : c)
      }}
    >
      {children}
    </Picker>
  )
}
