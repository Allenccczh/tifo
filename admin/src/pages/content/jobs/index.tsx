import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Button, Popconfirm, message, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { getJobs, deleteJob } from '@/services/job'
import { JOB_STATUS_MAP } from '@/utils/constants'
import type { Job } from '@/types/job'
import { useRef } from 'react'
import type { ActionType } from '@ant-design/pro-components'

const AUDIT_DEFAULT = { text: '待审核', color: 'gold' }
const AUDIT_LABELS: Record<number, { text: string; color: string }> = {
  0: AUDIT_DEFAULT,
  1: { text: '已通过', color: 'green' },
  2: { text: '已驳回', color: 'red' },
}

const columns = (navigate: ReturnType<typeof useNavigate>, actionRef: React.RefObject<ActionType | undefined>): ProColumns<Job>[] => [
  { title: 'ID', dataIndex: 'id', width: 60, search: false },
  { title: '招募标题', dataIndex: 'title' },
  { title: '发布方', search: false, render: (_, r) => r.agent?.name || r.team?.teamName || '-' },
  { title: '招募人数', dataIndex: 'headcount', search: false, width: 80, render: (_,row)=>row.recruitment?.several?'若干人':row.headcount||'未注明' },
  { title: '状态', dataIndex: 'status', search: false, render: (_, r) => JOB_STATUS_MAP[r.status] ?? r.status },
  {
    title: '审核', dataIndex: 'auditStatus',
    valueEnum: {
      0: { text: '待审核' },
      1: { text: '已通过' },
      2: { text: '已驳回' },
    },
    render: (_, r) => {
      const info = AUDIT_LABELS[r.auditStatus] ?? AUDIT_DEFAULT
      return <Tag color={info.color}>{info.text}</Tag>
    },
  },
  { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', search: false },
  {
    title: '操作', valueType: 'option', width: 120,
    render: (_, r) => [
      <a key="edit" onClick={() => navigate(`/content/jobs/${r.id}`)}>编辑</a>,
      <Popconfirm key="del" title="确定删除？" onConfirm={async () => {
        await deleteJob(r.id); message.success('已删除'); actionRef.current?.reload()
      }}>
        <a style={{ color: 'red' }}>删除</a>
      </Popconfirm>,
    ],
  },
]

export default function JobListPage() {
  const navigate = useNavigate()
  const actionRef = useRef<ActionType | undefined>(undefined)

  return (
    <ProTable<Job>
      headerTitle="招募管理"
      rowKey="id"
      actionRef={actionRef}
      columns={columns(navigate, actionRef)}
      toolBarRender={() => [
        <Button key="add" type="primary" icon={<PlusOutlined />} onClick={() => navigate('/content/jobs/new')}>
          新建招募
        </Button>,
      ]}
      request={async (params) => {
        const { current = 1, pageSize = 20, auditStatus } = params
        const data = await getJobs({ page: current, pageSize, auditStatus })
        return { data: data.items, total: data.total, success: true }
      }}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
