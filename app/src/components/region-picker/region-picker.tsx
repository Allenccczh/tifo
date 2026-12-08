import { useState, useCallback } from 'react'
import { View } from '@tarojs/components'
import { Form, Picker } from '@nutui/nutui-react-taro'
import { provinces, citiesByProvince } from '@/data/regions'

type RegionValue = { province: string; city?: string }

type RegionPickerProps = {
  value: RegionValue | null
  label: string
  onChange: (val: RegionValue) => void
}

function RegionPicker({ value, label, onChange }: RegionPickerProps) {
  const [visible, setVisible] = useState(false)

  const provinceOptions = provinces.map((p) => ({ value: p, text: p }))

  const selectedProvince = value?.province || provinces[0]
  const cities = citiesByProvince[selectedProvince] ?? []
  const cityOptions = cities.map((c) => ({ value: c, text: c }))

  const columns = cityOptions.length > 0
    ? [provinceOptions, cityOptions]
    : [provinceOptions]

  const defaultValue = value
    ? cityOptions.length > 0
      ? [value.province, value.city ?? cities[0]]
      : [value.province]
    : undefined

  const handleConfirm = useCallback((_options: any[], values: any[]) => {
    const [province, city] = values
    onChange({ province, city: city || undefined })
    setVisible(false)
  }, [onChange])

  const displayText = value
    ? [value.province, value.city].filter(Boolean).join(' ')
    : '请选择'

  return (
    <>
      <Form.Item label={label} onClick={() => setVisible(true)}>
        <View>{displayText}</View>
      </Form.Item>
      <Picker
        visible={visible}
        options={columns}
        defaultValue={defaultValue}
        onConfirm={handleConfirm}
        onClose={() => setVisible(false)}
      />
    </>
  )
}

export default RegionPicker
