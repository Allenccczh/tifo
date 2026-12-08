import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Button, Popconfirm, message } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { getAdBanners, deleteAdBanner } from '@/services/ad-banner'
import { AD_BANNER_LINK_TYPE_MAP } from '@/utils/constants'
import type { AdBanner } from '@/types/ad-banner'
import { useRef } from 'react'
import type { ActionType } from '@ant-design/pro-components'

const columns = (navigate: ReturnType<typeof useNavigate>, actionRef: React.RefObject<ActionType | undefined>): ProColumns<AdBanner>[] => [
  { title: 'ID', dataIndex: 'id', width: 60, search: false },
  {
    title: '图片', dataIndex: 'imageUrl', search: false,
    render: (_, r) => <img src={r.imageUrl} style={{ width: 80, height: 40 }} />,
  },
  {
    title: '跳转类型', dataIndex: 'linkType', search: false,
    render: (_, r) => AD_BANNER_LINK_TYPE_MAP[r.linkType] ?? '-',
  },
  { title: '跳转值', dataIndex: 'linkValue', search: false },
  { title: '排序', dataIndex: 'sortOrder', search: false, width: 80 },
  { title: '点击量', dataIndex: 'clickCount', search: false, width: 90 },
  {
    title: '启用', dataIndex: 'enabled', search: false, width: 80,
    render: (_, r) => (r.enabled ? '是' : '否'),
  },
  { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', search: false },
  {
    title: '操作', valueType: 'option', width: 120,
    render: (_, r) => [
      <a key="edit" onClick={() => navigate(`/content/ad-banners/${r.id}`)}>编辑</a>,
      <Popconfirm key="del" title="确定删除？" onConfirm={async () => {
        await deleteAdBanner(r.id); message.success('已删除'); actionRef.current?.reload()
      }}>
        <a style={{ color: 'red' }}>删除</a>
      </Popconfirm>,
    ],
  },
]

export default function AdBannerListPage() {
  const navigate = useNavigate()
  const actionRef = useRef<ActionType | undefined>(undefined)

  return (
    <ProTable<AdBanner>
      headerTitle="广告位管理"
      rowKey="id"
      actionRef={actionRef}
      columns={columns(navigate, actionRef)}
      search={false}
      toolBarRender={() => [
        <Button key="add" type="primary" icon={<PlusOutlined />} onClick={() => navigate('/content/ad-banners/new')}>
          新建广告位
        </Button>,
      ]}
      request={async () => {
        const data = await getAdBanners()
        return { data: data.items, total: data.total, success: true }
      }}
      pagination={false}
    />
  )
}
