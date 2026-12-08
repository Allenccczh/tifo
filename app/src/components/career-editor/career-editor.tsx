import { useCallback, useState } from 'react'
import type { CSSProperties } from 'react'
import { View, Text } from '@tarojs/components'
import { Tag, Button, Input } from '@nutui/nutui-react-taro'
import { ArrowDown, ArrowUp } from '@nutui/icons-react-taro'
import type { PlayerCareer } from '@/types'

const fieldRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '10px 16px',
  borderBottom: '1px solid var(--tifo-color-divider, #f0f0f0)',
}
const fieldLabelStyle: CSSProperties = {
  flex: '0 0 80px',
  fontSize: '14px',
  color: 'var(--tifo-color-text-secondary, #666)',
}
const fieldInputStyle: CSSProperties = { flex: 1 }

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  padding: '13px 16px',
  borderBottom: '1px solid var(--tifo-color-divider, #f0f0f0)',
}

type CareerEditorProps = {
  value: PlayerCareer[]
  onChange: (careers: PlayerCareer[]) => void
}

const CATEGORIES = [
  { key: 'professional', label: '职业', color: 'var(--tifo-color-brand-deep)' },
  { key: 'amateur', label: '业余', color: 'var(--tifo-color-brand-field)' },
  { key: 'campus', label: '校园', color: 'var(--tifo-color-sky)' },
]

function CareerEditor({ value, onChange }: CareerEditorProps) {
  const [openKeys, setOpenKeys] = useState<Set<string>>(new Set())

  const toggle = useCallback((key: string) => {
    setOpenKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const handleAdd = useCallback((category: string) => {
    onChange([...value, { category, teamName: '', startDate: '', endDate: '' }])
    setOpenKeys((prev) => new Set(prev).add(category))
  }, [value, onChange])

  const handleDelete = useCallback((idx: number) => {
    onChange(value.filter((_, i) => i !== idx))
  }, [value, onChange])

  const handleChange = useCallback((idx: number, field: keyof PlayerCareer, val: string | number | undefined) => {
    onChange(value.map((item, i) => i === idx ? { ...item, [field]: val } : item))
  }, [value, onChange])

  return (
    <View>
      {CATEGORIES.map(({ key, label, color }) => {
        const entries = value.map((item, idx) => ({ item, idx })).filter(({ item }) => item.category === key)
        const open = openKeys.has(key)
        return (
          <View key={key}>
            <View style={headerStyle} onClick={() => toggle(key)}>
              <View style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Tag background={color} color="#fff" round>{label}</Tag>
                <View>{label}履历</View>
                <View style={{ fontSize: '12px', color: 'var(--tifo-color-sky-mist-strong)' }}>
                  {entries.length > 0 ? `${entries.length}条` : ''}
                </View>
              </View>
              {open ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            </View>
            {open && (
              <View>
                {entries.map(({ item, idx }, i) => (
                  <View key={idx} style={{ borderTop: i === 0 ? 'none' : '8px solid var(--tifo-color-background-sunken, #f5f5f5)' }}>
                    <View style={fieldRowStyle}>
                      <Text style={fieldLabelStyle}>球队名称</Text>
                      <View style={fieldInputStyle}>
                        <Input value={item.teamName} placeholder="请输入球队名称" onChange={(v) => handleChange(idx, 'teamName', v)} />
                      </View>
                    </View>
                    <View style={fieldRowStyle}>
                      <Text style={fieldLabelStyle}>开始时间</Text>
                      <View style={fieldInputStyle}>
                        <Input value={item.startDate ?? ''} placeholder="YYYY-MM" onChange={(v) => handleChange(idx, 'startDate', v)} />
                      </View>
                    </View>
                    <View style={fieldRowStyle}>
                      <Text style={fieldLabelStyle}>结束时间</Text>
                      <View style={fieldInputStyle}>
                        <Input value={item.endDate ?? ''} placeholder="至今" onChange={(v) => handleChange(idx, 'endDate', v)} />
                      </View>
                    </View>
                    <View style={fieldRowStyle}>
                      <Text style={fieldLabelStyle}>出场次数</Text>
                      <View style={fieldInputStyle}>
                        <Input
                          type="number"
                          value={item.appearances != null ? String(item.appearances) : ''}
                          placeholder="选填"
                          onChange={(v) => {
                            const n = parseInt(v, 10)
                            handleChange(idx, 'appearances', Number.isFinite(n) ? n : undefined)
                          }}
                        />
                      </View>
                    </View>
                    <View style={fieldRowStyle}>
                      <Text style={fieldLabelStyle}>荣誉</Text>
                      <View style={fieldInputStyle}>
                        <Input value={item.honors ?? ''} placeholder="选填" onChange={(v) => handleChange(idx, 'honors', v)} />
                      </View>
                    </View>
                    <View style={{ display: 'flex', padding: '8px 16px' }}>
                      <Button size="small" onClick={() => handleDelete(idx)}>删除此条</Button>
                    </View>
                  </View>
                ))}
                <View style={{ padding: '12px 16px' }}>
                  <Button size="small" block type="primary" fill="outline" onClick={() => handleAdd(key)}>+ 添加{label}履历</Button>
                </View>
              </View>
            )}
          </View>
        )
      })}
    </View>
  )
}

export default CareerEditor
