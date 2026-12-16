import type { ReactNode } from 'react'
import { Picker } from '@tarojs/components'
import { isMunicipality } from '@/utils/region'

type Props = {
  province?: string
  city?: string
  customItem?: string
  onConfirm: (province: string, city: string) => void
  children: ReactNode
}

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
