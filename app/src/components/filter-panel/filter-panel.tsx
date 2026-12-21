import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, View, Text, Input } from '@tarojs/components'
import { Button, Popup } from '@nutui/nutui-react-taro'
import PlayerRegionFilter from '@/components/player-region-filter/player-region-filter'
import { TAB_LABELS, type FilterSection, type HomeTab, type HomeFilterValue } from '@/pages/home/home-filtering'
import type { PlayerRegionFilter as BrowseRegion } from '@/types/player'
import './filter-panel.scss'

type FilterPanelProps = {
  type: HomeTab
  value: HomeFilterValue
  visible: boolean
  sections: FilterSection[]
  onClose: () => void
  onChange: (filters: HomeFilterValue) => void
  onReset: () => void
}

const playerRegionSections = [
  { key: 'hukouRegions', label: '户籍地' },
  { key: 'residenceRegions', label: '常住地' },
] as const
const locationRegionSections = [{ key: 'regions', label: '区域' }] as const

function isSelected(value: unknown, optionValue: string | number) {
  if (Array.isArray(value)) {
    return value.some((item) => String(item) === String(optionValue))
  }

  return String(value ?? '') === String(optionValue)
}

function getSelectedCount(value: unknown) {
  if (Array.isArray(value)) return value.length
  return value ? 1 : 0
}

function FilterPanel({ type, value, visible, sections, onClose, onChange, onReset }: FilterPanelProps) {
  const regionSections = type === 'player' ? playerRegionSections : locationRegionSections
  const initialKey = sections[0]?.key ?? regionSections[0].key
  const [local, setLocal] = useState<HomeFilterValue>(value)
  const [activeKey, setActiveKey] = useState(initialKey)
  const activeRegion = regionSections.find(section => section.key === activeKey)
  const regions = local as Partial<Record<(typeof regionSections)[number]['key'], BrowseRegion[]>>

  useEffect(() => {
    if (visible) {
      setLocal(value)
      setActiveKey(initialKey)
    }
  }, [initialKey, sections, value, visible])

  const activeSection = useMemo(() => {
    return sections.find((section) => section.key === activeKey) ?? sections[0]
  }, [activeKey, sections])

  const set = useCallback((key: string, val: any) => {
    setLocal((prev) => ({ ...prev, [key]: val }))
  }, [])

  const toggleMulti = useCallback((key: string, itemValue: string | number) => {
    setLocal((prev) => {
      const current = Array.isArray((prev as Record<string, unknown>)[key])
        ? ([...(prev as Record<string, unknown>)[key] as (string | number)[]])
        : []
      const exists = current.some((item) => String(item) === String(itemValue))

      return {
        ...prev,
        [key]: exists
          ? current.filter((item) => String(item) !== String(itemValue))
          : [...current, itemValue],
      }
    })
  }, [])

  const handleApply = useCallback(() => {
    onChange(local)
    onClose()
  }, [local, onChange, onClose])

  const handleReset = useCallback(() => {
    setLocal({})
    onReset()
    onClose()
  }, [onClose, onReset])

  return (
    <Popup visible={visible} position="bottom" onClose={onClose}>
      <View className="filter-panel">
        <View className="filter-panel__header">{TAB_LABELS[type]}筛选</View>
        <View className="filter-panel__body">
          <View className="filter-panel__nav">
            {regionSections.map(({ key, label }) => {
              const count = getSelectedCount(regions[key])
              return (
                <View key={key} className={`filter-panel__nav-item${activeKey === key ? ' filter-panel__nav-item--active' : ''}`} onClick={() => setActiveKey(key)}>
                  <Text>{label}</Text>
                  {count > 0 && <Text className="filter-panel__count">{count}</Text>}
                </View>
              )
            })}
            {sections.map((section) => {
              const count = getSelectedCount((local as Record<string, unknown>)[section.key])
              return (
                <View
                  key={section.key}
                  className={`filter-panel__nav-item${!activeRegion && activeSection?.key === section.key ? ' filter-panel__nav-item--active' : ''}`}
                  onClick={() => setActiveKey(section.key)}
                >
                  <Text>{section.label}</Text>
                  {count > 0 && <Text className="filter-panel__count">{count}</Text>}
                </View>
              )
            })}
          </View>
          <View className="filter-panel__content">
            {activeRegion ? (
              <>
                <Text className="filter-panel__section-title">{activeRegion.label}</Text>
                <PlayerRegionFilter key={activeRegion.key} value={regions[activeRegion.key] ?? []}
                  onChange={selection => set(activeRegion.key, selection)} />
              </>
            ) : activeSection ? (
              <>
                <Text className="filter-panel__section-title">
                  {activeSection.label}
                  {getSelectedCount((local as Record<string, unknown>)[activeSection.key]) > 0
                    ? ` · 已选 ${getSelectedCount((local as Record<string, unknown>)[activeSection.key])} 项`
                    : ''}
                </Text>
                <ScrollView key={activeSection.key} scrollY className="filter-panel__options-scroll">
                  <View className="filter-panel__options">
                    {activeSection.options.map((option) => {
                      const currentValue = (local as Record<string, unknown>)[activeSection.key]
                      const selected = isSelected(currentValue, option.value)

                      return (
                        <View
                          key={`${activeSection.key}-${String(option.value)}`}
                          className={`filter-panel__option${selected ? ' filter-panel__option--active' : ''}`}
                          onClick={() => {
                            if (activeSection.mode === 'single') {
                              set(activeSection.key, option.value)
                              return
                            }

                            toggleMulti(activeSection.key, option.value)
                          }}
                        >
                          {option.label}
                        </View>
                      )
                    })}
                  </View>
                  {type==='job' && ['event','squad'].includes(activeSection.key) && <Input
                    className="filter-panel__custom"
                    placeholder={activeSection.key==='event'?'输入其他赛事全名':'输入其他梯队名称'} maxlength={100}
                    value={activeSection.options.some(o=>o.value===(local as Record<string, unknown>)[activeSection.key])?'':String((local as Record<string,unknown>)[activeSection.key]||'')}
                    onInput={e=>set(activeSection.key,e.detail.value.trim())}
                  />}
                </ScrollView>
              </>
            ) : null}
          </View>
        </View>
        <View className="filter-panel__footer">
          <Button className="filter-panel__button" onClick={handleReset}>清除</Button>
          <Button className="filter-panel__button" type="primary" onClick={handleApply}>确定</Button>
        </View>
      </View>
    </Popup>
  )
}

export default FilterPanel
