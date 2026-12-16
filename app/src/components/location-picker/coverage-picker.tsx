import { useState } from 'react'
import { View } from '@tarojs/components'
import { Button, Cell, Form, Popup } from '@nutui/nutui-react-taro'
import PlayerRegionFilter from '@/components/player-region-filter/player-region-filter'
import type { PlayerRegionFilter as Region } from '@/types/player'
import { formatRegion, NATIONWIDE, type RegionLocation } from '@/utils/region'
import './coverage-picker.scss'

type Props = {
  label: '所在地' | '区域'
  value: RegionLocation
  cell?: boolean
  onConfirm: (province: string, city: string) => void
}

export default function CoveragePicker({ label, value, cell, onConfirm }: Props) {
  const [draft, setDraft] = useState<Region[] | null>(null)
  const display = formatRegion(value, label === '所在地') || '请选择'
  const open = () => {
    const { locationProvince, locationCity } = value
    setDraft(locationProvince ? [{
      province: locationProvince === NATIONWIDE ? '' : locationProvince,
      city: locationCity || undefined,
    }] : [])
  }
  const close = () => setDraft(null)
  const confirm = () => {
    const selected = draft?.[0]
    if (selected) onConfirm(selected.province || NATIONWIDE, selected.city ?? '')
    close()
  }

  return (
    <>
      {cell ? <Cell title={label} extra={display} onClick={open} /> : (
        <Form.Item label={label} onClick={open}><View>{display}</View></Form.Item>
      )}
      <Popup visible={draft !== null} position="bottom" round onClose={close}>
        {draft && (
          <View className="coverage-picker">
            <PlayerRegionFilter single value={draft} onChange={setDraft} />
            <View className="coverage-picker__actions">
              <Button onClick={close}>取消</Button>
              <Button type="primary" onClick={confirm}>确定</Button>
            </View>
          </View>
        )}
      </Popup>
    </>
  )
}
