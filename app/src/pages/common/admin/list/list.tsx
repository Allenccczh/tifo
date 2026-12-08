import { useState, useCallback } from 'react'
import { View } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Tabs, Cell } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getAdminPlayers, getAdminTeams } from '@/services/admin.service'
import { useAuthStore } from '@/stores/auth'
import { AUDIT_LABELS, adminAuditLabel } from '@/utils/labels'
import type { PlayerProfile, TeamProfile } from '@/types'

export default function AdminListPage() {
  const [tab, setTab] = useState(0) // 0=player, 1=team
  const [auditStatus, setAuditStatus] = useState(0)
  const [players, setPlayers] = useState<PlayerProfile[]>([])
  const [teams, setTeams] = useState<TeamProfile[]>([])
  const userType = useAuthStore((s) => s.userType)

  const loadData = useCallback(async (t: number, status: number) => {
    if (t === 0) {
      const res = await getAdminPlayers({ auditStatus: status })
      setPlayers(res.items)
    } else {
      const res = await getAdminTeams({ auditStatus: status })
      setTeams(res.items)
    }
  }, [])

  useLoad(() => {
    if (userType !== 9) {
      Taro.redirectTo({ url: '/pages/home/home' })
      return
    }
    loadData(0, 0)
  })

  const handleTabChange = useCallback((idx: number) => {
    setTab(idx)
    loadData(idx, auditStatus)
  }, [auditStatus, loadData])

  const handleStatusChange = useCallback((idx: number) => {
    setAuditStatus(idx)
    loadData(tab, idx)
  }, [tab, loadData])

  const items = tab === 0 ? players : teams

  return (
    <View className="page-container">
      <Tabs value={tab} onChange={(v) => handleTabChange(Number(v))}>
        <Tabs.TabPane title="球员" />
        <Tabs.TabPane title="球队" />
      </Tabs>

      <Tabs value={auditStatus} onChange={(v) => handleStatusChange(Number(v))}>
        {AUDIT_LABELS.map((label, i) => (
          <Tabs.TabPane key={i} title={label} />
        ))}
      </Tabs>

      {items.length === 0
        ? <TifoEmpty description="暂无数据" />
        : items.map((item: any) => (
          <Cell
            key={item.id}
            title={item.realName || item.teamName}
            description={`审核状态: ${adminAuditLabel(item) || '未知'}`}
            onClick={() => Taro.navigateTo({
              url: `/pages/common/admin/review/review?type=${tab === 0 ? 'player' : 'team'}&id=${item.id}`
            })}
          />
        ))
      }
    </View>
  )
}
