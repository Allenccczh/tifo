import { useState } from 'react'
import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Tag } from 'antd'
import { useNavigate } from 'react-router-dom'
import { getPlayers } from '@/services/admin'
import { profileAuditLabel, AUDIT_STATUS_COLOR } from '@/utils/constants'
import type { PlayerProfile } from '@/types/player'

const columns: ProColumns<PlayerProfile>[] = [
  { title: 'ID', dataIndex: 'id', width: 60 },
  { title: '姓名', dataIndex: 'realName' },
  { title: '手机', dataIndex: ['user', 'phone'] },
  { title: '性别', dataIndex: 'gender', valueEnum: { 1: '男', 2: '女' }, width: 60 },
  { title: '出生日期', dataIndex: 'birthDate', valueType: 'date' },
  {
    title: '审核状态', dataIndex: 'auditStatus',
    render: (_, r) => <Tag color={AUDIT_STATUS_COLOR[r.auditStatus]}>{profileAuditLabel(r)}</Tag>,
  },
  { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime' },
  {
    title: '操作', valueType: 'option', width: 80,
    render: () => [<a key="view">查看</a>],
  },
]

export default function PlayerAuditListPage() {
  const navigate = useNavigate()
  const [tabKey, setTabKey] = useState<string>('all')

  return (
    <ProTable<PlayerProfile>
      headerTitle="球员审核"
      rowKey="id"
      columns={columns}
      search={false}
      params={{ tabKey }}
      toolbar={{
        menu: {
          type: 'tab',
          activeKey: tabKey,
          items: [
            { key: 'all', label: '全部' },
            { key: '0', label: '待审核' },
            { key: '1', label: '已通过' },
            { key: '2', label: '已驳回' },
            { key: '3', label: '已下架' },
          ],
          onChange: (key) => setTabKey(String(key ?? 'all')),
        },
      }}
      request={async (params) => {
        const { current = 1, pageSize = 20, tabKey: _t, ...rest } = params as any
        const query: Record<string, any> = { page: current, pageSize, ...rest }
        if (tabKey !== 'all') query.auditStatus = Number(tabKey)
        const data = await getPlayers(query)
        return { data: data.items, total: data.total, success: true }
      }}
      onRow={(record) => ({
        onClick: () => navigate(`/audit/players/${record.id}`),
        style: { cursor: 'pointer' },
      })}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
