import { useState } from 'react'
import { ScrollView, View, Text } from '@tarojs/components'
import { Checkbox, Radio } from '@nutui/nutui-react-taro'
import { provinces } from '@/data/regions'
import { filterCitiesByProvince } from '@/data/filter-regions'
import { isMunicipality } from '@/components/location-picker/native-region-picker'
import type { PlayerRegionFilter } from '@/types/player'
import './player-region-filter.scss'

type Props = {
  value: PlayerRegionFilter[]
  onChange: (regions: PlayerRegionFilter[]) => void
  single?: boolean
}

export function togglePlayerRegion(value: PlayerRegionFilter[], region: PlayerRegionFilter) {
  const selected = value.some(item => item.province === region.province && item.city === region.city)
  if (selected) return value.filter(item => item.province !== region.province || item.city !== region.city)
  return [...value.filter(item => item.province !== region.province || (region.city && item.city)), region]
}

export default function PlayerRegionFilter({ value, onChange, single = false }: Props) {
  const [province, setProvince] = useState(value[0]?.province ?? '')
  const municipality = isMunicipality(province)
  const wholeProvince = !!province && value.some(item => item.province === province && !item.city)
  const cities = province && !municipality ? (filterCitiesByProvince[province] ?? []) : []

  const select = (region: PlayerRegionFilter) => {
    if (single) onChange([region])
    else onChange(region.province ? togglePlayerRegion(value, region) : [])
  }

  return (
    <View className="player-region-filter">
      <ScrollView scrollY className="player-region-filter__provinces">
        {['', ...provinces].map(item => (
          <View key={item} className={`player-region-filter__province${province === item ? ' player-region-filter__province--active' : ''}`} onClick={() => { setProvince(item); if (!item) select({ province: item }) }}>
            <Text>{item || '全国'}</Text>
          </View>
        ))}
      </ScrollView>
      <ScrollView scrollY className="player-region-filter__cities" key={province}>
        {[undefined, ...cities].map(city => {
          const label = city ?? (province ? (municipality ? '全市' : '全省') : '全国')
          const selected = value.some(item => item.province === province && item.city === city)
          const disabled = !!city && wholeProvince
          const onSelect = () => select({ province, ...(city && { city }) })
          return (
            <View key={label} className="player-region-filter__option">
              {single ? <Radio checked={selected} onChange={onSelect}>{label}</Radio> : (
                <Checkbox checked={selected || disabled || (!province && value.length === 0)} disabled={disabled} label={label} onChange={onSelect} />
              )}
            </View>
          )
        })}
        {!single && wholeProvince && !municipality && <Text className="player-region-filter__hint">已选全省，取消后可按城市选择</Text>}
      </ScrollView>
    </View>
  )
}
