import { useState } from 'react'
import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Tag } from 'antd'
import { useNavigate } from 'react-router-dom'
import { getTeams } from '@/services/admin'
import { profileAuditLabel, AUDIT_STATUS_COLOR } from '@/utils/constants'
import type { TeamProfile } from '@/types/team'

const columns: ProColumns<TeamProfile>[] = [
  { title: 'ID', dataIndex: 'id', width: 60 },
  { title: '球队名', dataIndex: 'teamName' },
  { title: '简称', dataIndex: 'teamShortName' },
  { title: '省份', dataIndex: 'locationProvince' },
  { title: '城市', dataIndex: 'locationCity' },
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

export default function TeamAuditListPage() {
  const navigate = useNavigate()
  const [tabKey, setTabKey] = useState<string>('all')

  return (
    <ProTable<TeamProfile>
      headerTitle="球队审核"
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
        const data = await getTeams(query)
        return { data: data.items, total: data.total, success: true }
      }}
      onRow={(record) => ({
        onClick: () => navigate(`/audit/teams/${record.id}`),
        style: { cursor: 'pointer' },
      })}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
