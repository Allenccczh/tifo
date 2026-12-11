import { useMemo, useRef, useState } from 'react'
import { ProTable, type ActionType, type ProColumns } from '@ant-design/pro-components'
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Space,
  Statistic,
  Tag,
  Typography,
  message,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import {
  MAX_BATCH_REWARD_URLS,
  batchCreateReferralRewardLinks,
  deleteReferralRewardLink,
  getReferralRewardLinks,
  isValidHttpUrl,
  parseBatchRewardUrls,
} from '@/services/referral-reward'
import type {
  ReferralRewardLinkItem,
  ReferralRewardLinkStats,
  ReferralRewardLinkStatus,
} from '@/types/referral-reward'

type StatusFilter = 'all' | ReferralRewardLinkStatus

const STATUS_TAG: Record<ReferralRewardLinkStatus, { text: string; color: string }> = {
  available: { text: '待发放', color: 'blue' },
  assigned: { text: '已发放', color: 'green' },
}

export default function ReferralRewardListPage() {
  const navigate = useNavigate()
  const actionRef = useRef<ActionType | undefined>(undefined)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [stats, setStats] = useState<ReferralRewardLinkStats>({ total: 0, available: 0, assigned: 0 })
  const [batchOpen, setBatchOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form] = Form.useForm<{ rawUrls: string; note?: string }>()
  const rawUrls = Form.useWatch('rawUrls', form) ?? ''

  const parsedUrls = useMemo(() => parseBatchRewardUrls(rawUrls), [rawUrls])
  const invalidUrls = useMemo(() => parsedUrls.filter((u) => !isValidHttpUrl(u)), [parsedUrls])

  const openBatchModal = () => {
    form.resetFields()
    setBatchOpen(true)
  }

  const handleBatchSubmit = async () => {
    await form.validateFields()
    if (parsedUrls.length === 0) {
      message.warning('请至少输入一条有效链接')
      return
    }
    if (parsedUrls.length > MAX_BATCH_REWARD_URLS) {
      message.error(`单次最多批量添加 ${MAX_BATCH_REWARD_URLS} 条链接，当前为 ${parsedUrls.length} 条`)
      return
    }
    if (invalidUrls.length > 0) {
      message.error(`存在 ${invalidUrls.length} 条格式无效的链接，请检查后再提交`)
      return
    }
    setSubmitting(true)
    try {
      const note = form.getFieldValue('note')?.trim() || undefined
      const res = await batchCreateReferralRewardLinks({ urls: parsedUrls, note })
      const duplicateTip = res.skippedDuplicateCount > 0 ? `，跳过重复 ${res.skippedDuplicateCount} 条` : ''
      message.success(`成功导入 ${res.createdCount} 条奖励链接${duplicateTip}`)
      setBatchOpen(false)
      actionRef.current?.reload()
    } catch (e: any) {
      message.error(e?.message ?? '批量导入失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns: ProColumns<ReferralRewardLinkItem>[] = [
    { title: 'ID', dataIndex: 'id', width: 72, search: false },
    {
      title: '奖励链接',
      dataIndex: 'url',
      search: false,
      width: 340,
      render: (_, r) => (
        <Typography.Text
          copyable={{ text: r.url }}
          ellipsis={{ tooltip: r.url }}
          style={{ maxWidth: 310 }}
        >
          {r.url}
        </Typography.Text>
      ),
    },
    {
      title: '批次 / 备注',
      dataIndex: 'note',
      search: false,
      width: 150,
      render: (_, r) => r.note || '-',
    },
    {
      title: '发货状态',
      dataIndex: 'status',
      search: false,
      width: 100,
      render: (_, r) => {
        const cfg = STATUS_TAG[r.status]
        return <Tag color={cfg.color}>{cfg.text}</Tag>
      },
    },
    {
      title: '分发给谁',
      dataIndex: 'assignedUser',
      search: false,
      width: 220,
      render: (_, r) => {
        if (r.status === 'available') return '-'
        if (!r.assignedUser) return <Tag>已注销用户</Tag>
        const u = r.assignedUser
        const primary = u.nickname || u.playerName || u.teamName || `用户#${u.id}`
        const extras = [
          u.playerName && u.playerName !== primary ? `球员:${u.playerName}` : null,
          u.teamName && u.teamName !== primary ? `球队:${u.teamName}` : null,
          u.phone || null,
          `ID:${u.id}`,
        ].filter(Boolean)
        return (
          <Space direction="vertical" size={0}>
            <a onClick={() => navigate(`/users/${u.id}`)}>{primary}</a>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {extras.join(' · ')}
            </Typography.Text>
          </Space>
        )
      },
    },
    {
      title: '分发时间',
      dataIndex: 'assignedAt',
      valueType: 'dateTime',
      search: false,
      width: 170,
      render: (dom, r) => (r.assignedAt ? dom : '-'),
    },
    {
      title: '录入时间',
      dataIndex: 'createdAt',
      valueType: 'dateTime',
      search: false,
      width: 170,
    },
    {
      title: '操作',
      valueType: 'option',
      width: 90,
      render: (_, r) =>
        r.status === 'available' ? [
          <Popconfirm
            key="delete"
            title="确定删除这条未发放的奖励链接？"
            onConfirm={async () => {
              try {
                await deleteReferralRewardLink(r.id)
                message.success('已删除')
                actionRef.current?.reload()
              } catch (e: any) {
                message.error(e?.message ?? '删除失败')
              }
            }}
          >
            <a style={{ color: 'red' }}>删除</a>
          </Popconfirm>,
        ] : [
          <Typography.Text key="locked" type="secondary">
            已锁定
          </Typography.Text>,
        ],
    },
  ]

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Row gutter={16}>
        <Col span={8}>
          <Card size="small">
            <Statistic title="奖励链接总数" value={stats.total} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic title="待发放库存" value={stats.available} valueStyle={{ color: '#1677ff' }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small">
            <Statistic title="已发放数量" value={stats.assigned} valueStyle={{ color: '#389e0d' }} />
          </Card>
        </Col>
      </Row>

      <ProTable<ReferralRewardLinkItem>
        headerTitle={
          <Space size={12}>
            <span>拉新奖励链接</span>
            <Segmented
              value={status}
              onChange={(val) => setStatus(val as StatusFilter)}
              options={[
                { label: '全部', value: 'all' },
                { label: '待发放', value: 'available' },
                { label: '已发放', value: 'assigned' },
              ]}
            />
          </Space>
        }
        rowKey="id"
        actionRef={actionRef}
        columns={columns}
        search={false}
        params={{ status, keyword }}
        toolBarRender={() => [
          <Input.Search
            key="search"
            placeholder="搜链接 / 备注 / 领取用户 / 手机号 / ID"
            allowClear
            style={{ width: 280 }}
            onSearch={(val) => setKeyword(val.trim())}
          />,
          <Button key="batch" type="primary" icon={<PlusOutlined />} onClick={openBatchModal}>
            批量添加链接
          </Button>,
        ]}
        request={async (params) => {
          const data = await getReferralRewardLinks({
            status: params.status as StatusFilter,
            keyword: params.keyword as string | undefined,
            page: params.current,
            pageSize: params.pageSize,
          })
          setStats(data.stats)
          return { data: data.items, total: data.total, success: true }
        }}
        pagination={{ defaultPageSize: 20, showSizeChanger: true }}
      />

      <Modal
        title="批量添加奖励链接"
        open={batchOpen}
        onCancel={() => setBatchOpen(false)}
        onOk={handleBatchSubmit}
        confirmLoading={submitting}
        okText="确认导入"
        width={640}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="note" label="批次 / 备注（选填）">
            <Input maxLength={100} placeholder="例如：首批兑换券 / 50元装备券" />
          </Form.Item>
          <Form.Item
            name="rawUrls"
            label="奖励链接列表"
            rules={[{ required: true, message: '请粘贴至少一条奖励链接' }]}
            extra="支持每行一条，或用中英文逗号分隔；会自动去除首尾空白和引号，并跳过重复链接（单次最多 500 条）。"
          >
            <Input.TextArea
              rows={8}
              placeholder={'http://shop.example.com/#/goodsDetail/demo?goodsCode=CODE001\nhttp://shop.example.com/#/goodsDetail/demo?goodsCode=CODE002'}
            />
          </Form.Item>
        </Form>

        {parsedUrls.length > 0 && (
          <Alert
            type={invalidUrls.length > 0 || parsedUrls.length > MAX_BATCH_REWARD_URLS ? 'error' : 'info'}
            showIcon
            message={
              parsedUrls.length > MAX_BATCH_REWARD_URLS
                ? `共识别 ${parsedUrls.length} 条，超出单次最多 ${MAX_BATCH_REWARD_URLS} 条限制`
                : invalidUrls.length > 0
                  ? `共识别 ${parsedUrls.length} 条，其中 ${invalidUrls.length} 条不是有效的 http(s) 链接`
                  : `已识别 ${parsedUrls.length} 条有效链接，可提交导入`
            }
            description={
              invalidUrls.length > 0
                ? `示例无效内容：${invalidUrls.slice(0, 3).join('；')}`
                : undefined
            }
          />
        )}
      </Modal>
    </Space>
  )
}
