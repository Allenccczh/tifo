import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Button, Popconfirm, message } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { getMatches, deleteMatch } from '@/services/match'
import { MATCH_STATUS_MAP } from '@/utils/constants'
import type { Match } from '@/types/match'
import { useRef } from 'react'
import type { ActionType } from '@ant-design/pro-components'

const columns = (navigate: ReturnType<typeof useNavigate>, actionRef: React.RefObject<ActionType | undefined>): ProColumns<Match>[] => [
  { title: 'ID', dataIndex: 'id', width: 60, search: false },
  { title: '主队', dataIndex: 'homeTeam' },
  { title: '客队', dataIndex: 'awayTeam' },
  { title: '比分', search: false, render: (_, r) => r.homeScore != null ? `${r.homeScore} - ${r.awayScore}` : '-' },
  { title: '比赛日期', dataIndex: 'matchDate', valueType: 'date' },
  { title: '场地', dataIndex: 'venue', search: false },
  { title: '状态', dataIndex: 'status', search: false, render: (_, r) => (r.status ? MATCH_STATUS_MAP[r.status] ?? r.status : '-') },
  {
    title: '操作', valueType: 'option', width: 120,
    render: (_, r) => [
      <a key="edit" onClick={() => navigate(`/content/matches/${r.id}`)}>编辑</a>,
      <Popconfirm key="del" title="确定删除？" onConfirm={async () => {
        await deleteMatch(r.id); message.success('已删除'); actionRef.current?.reload()
      }}>
        <a style={{ color: 'red' }}>删除</a>
      </Popconfirm>,
    ],
  },
]

export default function MatchListPage() {
  const navigate = useNavigate()
  const actionRef = useRef<ActionType | undefined>(undefined)

  return (
    <ProTable<Match>
      headerTitle="赛事管理"
      rowKey="id"
      actionRef={actionRef}
      columns={columns(navigate, actionRef)}
      toolBarRender={() => [
        <Button key="add" type="primary" icon={<PlusOutlined />} onClick={() => navigate('/content/matches/new')}>
          新建赛事
        </Button>,
      ]}
      request={async (params) => {
        const { current = 1, pageSize = 20 } = params
        const data = await getMatches({ page: current, pageSize })
        return { data: data.items, total: data.total, success: true }
      }}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
