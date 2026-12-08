import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Tag } from 'antd'
import request from '@/services/request'
import type { PaginatedResult } from '@/types/api'

interface AuditLog {
  id: number
  operatorId: number
  targetType: string
  targetId: number
  action: string
  reason: string | null
  createdAt: string
  operator?: { phone: string; nickname: string | null }
}

const columns: ProColumns<AuditLog>[] = [
  { title: 'ID', dataIndex: 'id', width: 60 },
  { title: '操作员', dataIndex: ['operator', 'phone'] },
  { title: '目标类型', dataIndex: 'targetType', render: (_, r) => <Tag>{r.targetType}</Tag> },
  { title: '目标ID', dataIndex: 'targetId', width: 80 },
  { title: '动作', dataIndex: 'action', render: (_, r) => <Tag color={r.action === 'approve' ? 'green' : r.action === 'reject' ? 'red' : 'blue'}>{r.action}</Tag> },
  { title: '原因', dataIndex: 'reason', ellipsis: true },
  { title: '时间', dataIndex: 'createdAt', valueType: 'dateTime' },
]

export default function SettingsPage() {
  return (
    <ProTable<AuditLog>
      headerTitle="审计日志"
      rowKey="id"
      columns={columns}
      search={false}
      request={async (params) => {
        const { current = 1, pageSize = 20 } = params
        const data = await request.get('/admin/audit-logs', { params: { page: current, pageSize } }) as unknown as PaginatedResult<AuditLog>
        return { data: data.items, total: data.total, success: true }
      }}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
