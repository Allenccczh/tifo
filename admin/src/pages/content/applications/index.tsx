import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Tag } from 'antd'
import { getApplications } from '@/services/application'
import type { Application } from '@/types/application'

const RESUME_TYPE: Record<Application['resumeType'], { text: string; color: string }> = {
  status_image: { text: '状态图', color: 'blue' },
  profile_link: { text: '完整档案', color: 'green' },
}

const columns: ProColumns<Application>[] = [
  { title: 'ID', dataIndex: 'id', width: 60, search: false },
  { title: '投递球员', search: false, render: (_, r) => r.player?.realName ?? '-' },
  { title: '接收方', search: false, render: (_, r) => r.agent?.name || r.team?.teamName || '-' },
  { title: '应聘职位', search: false, render: (_, r) => r.job?.title ?? '直接投递' },
  {
    title: '简历类型', dataIndex: 'resumeType', search: false, width: 100,
    render: (_, r) => {
      const info = RESUME_TYPE[r.resumeType]
      return info ? <Tag color={info.color}>{info.text}</Tag> : r.resumeType
    },
  },
  {
    title: '会话', dataIndex: 'conversationId', search: false, width: 100,
    render: (_, r) => (r.conversationId ? <Tag color="gold">已开聊</Tag> : <Tag>未开聊</Tag>),
  },
  { title: '投递时间', dataIndex: 'createdAt', valueType: 'dateTime', search: false },
]

export default function ApplicationListPage() {
  return (
    <ProTable<Application>
      headerTitle="投递记录"
      rowKey="id"
      columns={columns}
      search={false}
      request={async (params) => {
        const { current = 1, pageSize = 20 } = params
        const data = await getApplications({ page: current, pageSize })
        return { data: data.items, total: data.total, success: true }
      }}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
