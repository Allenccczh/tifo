import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Tag } from 'antd'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { AdminFilterParams } from '@/types/admin'
import { AUDIT_STATUS_COLOR, AUDIT_STATUS_MAP, profileAuditLabel } from '@/utils/constants'
import { useAuditNavigation } from './useAuditNavigation'

const tabs = [
  { key: 'all', label: '全部' },
  ...Object.entries(AUDIT_STATUS_MAP).map(([key, label]) => ({ key, label })),
]

interface AuditTableProps<T> {
  title: string
  compact?: boolean
  columns: ProColumns<T>[]
  load: (query: AdminFilterParams) => Promise<{ items: T[]; total: number }>
}

export default function AuditTable<T extends { id: number; auditStatus: number }>({ title, columns, load, compact }: AuditTableProps<T>) {
  const navigate = useNavigate()
  const navigateOnce = useAuditNavigation()
  const [params, setParams] = useSearchParams()
  const status = tabs.find(tab => tab.key === params.get('status'))?.key ?? 'all'
  const page = Number(params.get('page'))
  const current = Number.isSafeInteger(page) && page > 0 ? page : 1
  const pageSize = [10, 20, 50, 100].find(size => size === Number(params.get('pageSize'))) ?? 20

  function changePage(next: number, size = pageSize, tab = status) {
    if (next === current && size === pageSize && tab === status) return
    navigateOnce(() => setParams({ page: String(next), pageSize: String(size), status: tab }, { replace: true }))
  }

  return (
    <ProTable<T>
      headerTitle={title}
      rowKey="id"
      search={false}
      columns={[
        { title: 'ID', dataIndex: 'id', width: 60 },
        ...columns,
        {
          title: '审核状态', dataIndex: 'auditStatus',
          render: (_, row) => <Tag color={AUDIT_STATUS_COLOR[row.auditStatus]}>{profileAuditLabel(row)}</Tag>,
        },
        { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', hideInTable: compact },
        { title: '操作', valueType: 'option', width: 80, hideInTable: compact, render: () => <a>查看</a> },
      ]}
      params={{ status }}
      toolbar={{ menu: {
        type: 'tab', items: tabs, activeKey: status,
        onChange: key => changePage(1, pageSize, String(key ?? 'all')),
      } }}
      pagination={{ current, pageSize, onChange: changePage }}
      request={async ({ current: page = 1, pageSize: size = 20, status: tab }) => {
        const { items, total } = await load({ page, pageSize: size, auditStatus: tab === 'all' ? undefined : Number(tab) })
        // Reviewing the final item can remove the last page of a filtered list.
        const lastPage = Math.max(1, Math.ceil(total / size))
        if (page > lastPage) changePage(lastPage, size, tab)
        return { data: items, total, success: true }
      }}
      onRow={row => ({
        onClick: () => navigateOnce(() => navigate(String(row.id), { state: { fromAuditList: true } })),
        style: { cursor: 'pointer' },
      })}
    />
  )
}
