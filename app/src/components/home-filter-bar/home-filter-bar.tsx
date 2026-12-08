import { View, Text } from '@tarojs/components'
import { Input } from '@nutui/nutui-react-taro'
import './home-filter-bar.scss'

type HomeFilterBarProps = {
  searchValue: string
  searchPlaceholder: string
  onSearchChange: (val: string) => void
  onSearchSubmit: () => void
  filterCount: number
  onFilterClick: () => void
}

function HomeFilterBar({
  searchValue, searchPlaceholder, onSearchChange, onSearchSubmit,
  filterCount, onFilterClick,
}: HomeFilterBarProps) {
  return (
    <View className="home-toolbar">
      <View className="home-toolbar__search">
        <Input
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={onSearchChange}
          onConfirm={onSearchSubmit}
          clearable
        />
      </View>
      <View className="home-toolbar__action" onClick={onFilterClick}>
        <Text>{filterCount > 0 ? `筛选(${filterCount})` : '筛选'}</Text>
      </View>
    </View>
  )
}

export default HomeFilterBar
