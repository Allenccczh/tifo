import { useMemo } from 'react'
import { View, Text } from '@tarojs/components'
import { Checkbox } from '@nutui/nutui-react-taro'
import type { PlayerEditSectionProps } from '../utils'
import EditSection, { EditHint } from '../EditSection'
import { IconFootball, IconJersey, IconShield } from '@/components/icons/tifo-icons'
import type { Position, TacticalRole } from '@/types'

const MATCH_TYPES = ['11人制', '6-10人制', '5人制', '5人以下']

const POSITION_GROUPS: { label: string; abbrs: string[] }[] = [
  { label: '前锋', abbrs: ['ST', 'SS', 'WG', 'AMF'] },
  { label: '中场', abbrs: ['CMF', 'DM', 'WM'] },
  { label: '后卫', abbrs: ['CB', 'FB', 'WB'] },
  { label: '门将', abbrs: ['GK'] },
]

const ROLE_GROUP_LABELS: Record<string, string> = {
  forward: '前锋',
  midfielder: '中场',
  defender: '后卫',
  goalkeeper: '门将',
}

export default function EditPositionSection({ form, set, positions, tacticalRoles }: PlayerEditSectionProps) {
  const selectedPositionIds = (form.positionIds ?? []).map(String)

  const groupedPositions = useMemo(() => {
    const byAbbr = new Map(positions.map((p) => [p.abbreviation, p]))
    return POSITION_GROUPS.map((g) => ({
      label: g.label,
      items: g.abbrs.map((a) => byAbbr.get(a)).filter(Boolean) as Position[],
    })).filter((g) => g.items.length > 0)
  }, [positions])

  const groupedRoles = useMemo(() => {
    const groups: { label: string; items: TacticalRole[] }[] = []
    const order = ['forward', 'midfielder', 'defender', 'goalkeeper']
    const byGroup = new Map<string, TacticalRole[]>()
    for (const r of tacticalRoles) {
      const list = byGroup.get(r.groupName) ?? []
      list.push(r)
      byGroup.set(r.groupName, list)
    }
    for (const key of order) {
      const items = byGroup.get(key)
      if (items?.length) {
        groups.push({ label: ROLE_GROUP_LABELS[key] ?? key, items })
      }
    }
    return groups
  }, [tacticalRoles])

  return (
    <>
      <EditSection
      icon={<IconFootball size={20} color="var(--tifo-color-primary)" />}
      title="比赛类型"
      subtitle="必填"
      >
      <View className="edit-page__chips">
        <Checkbox.Group
          direction="horizontal"
          value={form.matchTypes ?? []}
          onChange={(v) => set('matchTypes', v as string[])}
        >
          {MATCH_TYPES.map((t) => (
            <Checkbox key={t} value={t} shape="button">{t}</Checkbox>
          ))}
        </Checkbox.Group>
      </View>
      </EditSection>

      <EditSection
      icon={<IconJersey size={20} color="var(--tifo-color-primary)" />}
      title="场上位置"
      subtitle="必填，可多选"
      >
      <Checkbox.Group
        value={selectedPositionIds}
        onChange={(v) => set('positionIds', (v as string[]).map(Number))}
      >
        {groupedPositions.map((g) => (
          <View key={g.label} className="edit-page__group">
            <Text className="edit-page__group-label">{g.label}</Text>
            <View className="edit-page__chips">
              {g.items.map((p) => (
                <Checkbox key={p.id} value={String(p.id)} shape="button">
                  {p.name}
                </Checkbox>
              ))}
            </View>
          </View>
        ))}
      </Checkbox.Group>
      </EditSection>

      {selectedPositionIds.length > 0 && (
      <EditSection
        icon={<IconShield size={20} color="var(--tifo-color-primary)" />}
        title="战术角色"
        subtitle="可选"
      >
        <Checkbox.Group
          value={(form.tacticalRoleIds ?? []).map(String)}
          onChange={(v) => set('tacticalRoleIds', (v as string[]).map(Number))}
        >
          {groupedRoles.map((g) => (
            <View key={g.label} className="edit-page__group">
              <Text className="edit-page__group-label">{g.label}</Text>
              <View className="edit-page__chips">
                {g.items.map((r) => (
                  <Checkbox key={r.id} value={String(r.id)} shape="button">
                    {r.name}
                  </Checkbox>
                ))}
              </View>
            </View>
          ))}
        </Checkbox.Group>
      </EditSection>
      )}

      <EditHint
      icon={<IconFootball size={14} color="var(--tifo-color-primary)" />}
      text="位置信息将展示在你的球员卡片上，帮助球队更好地了解你的特点。"
      />

    </>
  )
}
