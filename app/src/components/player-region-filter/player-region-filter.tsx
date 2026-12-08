import { useState } from 'react'
import { ScrollView, View, Text } from '@tarojs/components'
import { Checkbox } from '@nutui/nutui-react-taro'
import { provinces } from '@/data/regions'
import { filterCitiesByProvince } from '@/data/filter-regions'
import { isMunicipality } from '@/components/location-picker/native-region-picker'
import type { PlayerRegionFilter } from '@/types/player'
import './player-region-filter.scss'

type Props = {
  value: PlayerRegionFilter[]
  onChange: (regions: PlayerRegionFilter[]) => void
}

export function togglePlayerRegion(value: PlayerRegionFilter[], region: PlayerRegionFilter) {
  const selected = value.some(item => item.province === region.province && item.city === region.city)
  if (selected) return value.filter(item => item.province !== region.province || item.city !== region.city)
  return [...value.filter(item => item.province !== region.province || (region.city && item.city)), region]
}

export default function PlayerRegionFilter({ value, onChange }: Props) {
  const [province, setProvince] = useState(value[0]?.province ?? '')
  const wholeProvince = value.some(item => item.province === province && !item.city)
  return (
    <View className="player-region-filter">
      <ScrollView scrollY className="player-region-filter__provinces">
        {['', ...provinces].map(item => (
          <View key={item} className={`player-region-filter__province${province === item ? ' player-region-filter__province--active' : ''}`} onClick={() => { setProvince(item); if (!item) onChange([]) }}>
            <Text>{item || '全国'}</Text>
          </View>
        ))}
      </ScrollView>
      <ScrollView scrollY className="player-region-filter__cities" key={province}>
        <View className="player-region-filter__option">
          <Checkbox checked={province ? wholeProvince : value.length === 0} label={province ? (isMunicipality(province) ? '全市' : '全省') : '全国'}
            onChange={() => onChange(province ? togglePlayerRegion(value, { province }) : [])} />
        </View>
        {province && !isMunicipality(province) && (filterCitiesByProvince[province] ?? []).map(city => (
          <View key={city} className="player-region-filter__option">
            <Checkbox checked={wholeProvince || value.some(item => item.province === province && item.city === city)} disabled={wholeProvince}
              label={city} onChange={() => onChange(togglePlayerRegion(value, { province, city }))} />
          </View>
        ))}
        {wholeProvince && !isMunicipality(province) && <Text className="player-region-filter__hint">已选全省，取消后可按城市选择</Text>}
      </ScrollView>
    </View>
  )
}
