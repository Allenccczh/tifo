import { useState, useCallback } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import { Form, Popup, Checkbox } from '@nutui/nutui-react-taro'
import './multi-picker.scss'

type Option = { id: number | string; name: string; group?: string }

type MultiPickerProps = {
  options: Option[]
  value: (number | string)[]
  max?: number
  label?: string
  onChange: (ids: (number | string)[]) => void
}

function MultiPicker({ options, value, max, label, onChange }: MultiPickerProps) {
  const [visible, setVisible] = useState(false)
  const [selected, setSelected] = useState<(number | string)[]>(value)

  const handleOpen = useCallback(() => {
    setSelected(value)
    setVisible(true)
  }, [value])

  const handleToggle = useCallback((id: number | string, checked: boolean) => {
    setSelected((prev) => {
      if (checked) {
        if (max && prev.length >= max) return prev
        return [...prev, id]
      }
      return prev.filter((v) => String(v) !== String(id))
    })
  }, [max])

  const handleConfirm = useCallback(() => {
    onChange(selected)
    setVisible(false)
  }, [selected, onChange])

  const groups = new Map<string, Option[]>()
  for (const opt of options) {
    const g = opt.group || ''
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g)!.push(opt)
  }

  const selectedNames = options
    .filter((o) => value.some((v) => String(v) === String(o.id)))
    .map((o) => o.name)

  const title = label ? `${label}${max ? ` (最多${max}项)` : ''}` : ''

  return (
    <>
      <Form.Item label={label} onClick={handleOpen}>
        <View>{selectedNames.length > 0 ? selectedNames.join(', ') : '请选择'}</View>
      </Form.Item>
      <Popup visible={visible} position="bottom" round onClose={() => setVisible(false)}>
        <View className="multi-picker">
          <View className="multi-picker__toolbar">
            <Text className="multi-picker__cancel" onClick={() => setVisible(false)}>取消</Text>
            <Text className="multi-picker__title">{title}</Text>
            <Text className="multi-picker__confirm" onClick={handleConfirm}>确定</Text>
          </View>
          <ScrollView scrollY className="multi-picker__body">
            {Array.from(groups.entries()).map(([groupName, opts]) => (
              <View key={groupName}>
                {groupName && <Text className="multi-picker__group">{groupName}</Text>}
                {opts.map((opt) => {
                  const isChecked = selected.some((v) => String(v) === String(opt.id))
                  return (
                    <Checkbox
                      key={String(opt.id)}
                      label={opt.name}
                      checked={isChecked}
                      onChange={(checked) => handleToggle(opt.id, checked)}
                    />
                  )
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </Popup>
    </>
  )
}

export default MultiPicker
