import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Image, Button, message } from 'antd'
import { getFiles, restoreFiles } from '@/services/file'
import { FILE_PURPOSE_MAP, fileTypeLabel } from '@/utils/constants'

interface FileRecord {
  id: number
  userId: number
  fileUrl: string
  fileType: string
  fileSize: number
  purpose: string | null
  createdAt: string
  user?: { phone: string; nickname: string | null }
}

const columns: ProColumns<FileRecord>[] = [
  { title: 'ID', dataIndex: 'id', width: 60 },
  { title: '用户', dataIndex: ['user', 'phone'] },
  {
    title: '预览', dataIndex: 'fileUrl', search: false, width: 80,
    render: (_, r) => <Image src={r.fileUrl} width={40} height={40} style={{ objectFit: 'cover' }} />,
  },
  { title: '类型', dataIndex: 'fileType', width: 140, render: (_, r) => fileTypeLabel(r.fileType) },
  { title: '大小', dataIndex: 'fileSize', search: false, render: (_, r) => `${(r.fileSize / 1024).toFixed(1)}KB` },
  { title: '用途', dataIndex: 'purpose', render: (_, r) => (r.purpose ? FILE_PURPOSE_MAP[r.purpose] ?? r.purpose : '-') },
  { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', search: false },
]

export default function FilesPage() {
  return (
    <ProTable<FileRecord>
      headerTitle="文件管理"
      rowKey="id"
      columns={columns}
      search={false}
      toolBarRender={() => [
        <Button key="restore" onClick={async () => {
          try { await restoreFiles(); message.success('恢复完成') } catch (e: any) { message.error(e.message) }
        }}>批量恢复</Button>,
      ]}
      request={async (params) => {
        const { current = 1, pageSize = 20 } = params
        const data = await getFiles({ page: current, pageSize })
        return { data: data.items, total: data.total, success: true }
      }}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
