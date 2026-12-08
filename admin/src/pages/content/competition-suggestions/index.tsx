import { useEffect, useRef, useState } from 'react'
import { ProTable, type ActionType, type ProColumns } from '@ant-design/pro-components'
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Segmented,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from 'antd'
import {
  getCompetitionSuggestions,
  approveCompetitionSuggestion,
  rejectCompetitionSuggestion,
  type SuggestionRow,
  type SuggestionStatus,
} from '@/services/competition-suggestion'
import { getCompetitions } from '@/services/dict'
import { COMPETITION_TYPE_MAP, COMPETITION_LEVEL_MAP } from '@/utils/constants'

interface OfficialCompetition {
  id: number
  name: string
}

const STATUS_TAG: Record<SuggestionStatus, { text: string; color: string }> = {
  pending: { text: '待审核', color: 'gold' },
  approved: { text: '已采纳', color: 'green' },
  rejected: { text: '已驳回', color: 'default' },
}

export default function CompetitionSuggestionsPage() {
  const [status, setStatus] = useState<SuggestionStatus>('pending')
  const [competitions, setCompetitions] = useState<OfficialCompetition[]>([])
  const [action, setAction] = useState<'approve' | 'reject' | null>(null)
  const [current, setCurrent] = useState<SuggestionRow | null>(null)
  const [form] = Form.useForm()
  const mode = Form.useWatch('mode', form)
  const actionRef = useRef<ActionType | undefined>(undefined)

  const loadCompetitions = () =>
    getCompetitions()
      .then((rows) => setCompetitions(rows as OfficialCompetition[]))
      .catch(() => setCompetitions([]))

  useEffect(() => {
    loadCompetitions()
  }, [])

  const openApprove = (row: SuggestionRow) => {
    setAction('approve')
    setCurrent(row)
    const exact = row.similarCompetitions.find((c) => c.name === row.name)
    form.resetFields()
    form.setFieldsValue({
      mode: exact ? 'merge' : 'create',
      competitionId: exact?.id,
      name: row.name,
      type: 'league',
      level: 'city',
      sortOrder: 0,
    })
  }

  const openReject = (row: SuggestionRow) => {
    setAction('reject')
    setCurrent(row)
    form.resetFields()
  }

  const close = () => {
    setAction(null)
    setCurrent(null)
  }

  const handleSubmit = async () => {
    if (!current || !action) return
    const values = await form.validateFields()
    try {
      if (action === 'reject') {
        await rejectCompetitionSuggestion(current.id, values.reviewNote)
        message.success('已驳回')
      } else if (values.mode === 'merge') {
        await approveCompetitionSuggestion(current.id, {
          mode: 'merge',
          competitionId: values.competitionId,
          reviewNote: values.reviewNote,
        })
        message.success('已归并到现有赛事')
      } else {
        await approveCompetitionSuggestion(current.id, {
          mode: 'create',
          name: values.name,
          type: values.type,
          level: values.level,
          parentId: values.parentId,
          sortOrder: values.sortOrder,
          reviewNote: values.reviewNote,
        })
        message.success('已新建赛事并采纳')
        await loadCompetitions()
      }
      close()
      actionRef.current?.reload()
    } catch (e: any) {
      message.error(e?.message ?? '操作失败')
    }
  }

  const columns: ProColumns<SuggestionRow>[] = [
    { title: 'ID', dataIndex: 'id', width: 60, search: false },
    {
      title: '赛事名称',
      search: false,
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <span>{r.name}</span>
          {r.region ? <Typography.Text type="secondary">{r.region}</Typography.Text> : null}
        </Space>
      ),
    },
    {
      title: '提交人',
      search: false,
      width: 140,
      render: (_, r) => r.user?.nickname || r.user?.phone || `用户 ${r.user?.id ?? '-'}`,
    },
    { title: '备注', dataIndex: 'note', search: false, ellipsis: true },
    {
      title: '去重提示',
      search: false,
      width: 220,
      render: (_, r) => {
        if (r.hasExactMatch) return <Tag color="red">已有同名赛事</Tag>
        if (r.similarCompetitions.length === 0) return <Tag color="green">无相似项</Tag>
        return (
          <Space size={[0, 4]} wrap>
            {r.similarCompetitions.map((c) => (
              <Tag key={c.id} color="orange">{c.name}</Tag>
            ))}
          </Space>
        )
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      search: false,
      width: 90,
      render: (_, r) => {
        const info = STATUS_TAG[r.status]
        return <Tag color={info.color}>{info.text}</Tag>
      },
    },
    {
      title: '结果',
      search: false,
      width: 160,
      render: (_, r) => {
        if (r.status === 'approved') return r.competition?.name ?? '-'
        if (r.status === 'rejected') return r.reviewNote || '-'
        return '-'
      },
    },
    { title: '提交时间', dataIndex: 'createdAt', valueType: 'dateTime', search: false, width: 170 },
    {
      title: '操作',
      search: false,
      width: 140,
      fixed: 'right',
      render: (_, r) =>
        r.status === 'pending' ? (
          <Space>
            <Button type="link" size="small" onClick={() => openApprove(r)}>
              通过
            </Button>
            <Button type="link" size="small" danger onClick={() => openReject(r)}>
              驳回
            </Button>
          </Space>
        ) : (
          <Typography.Text type="secondary">已处理</Typography.Text>
        ),
    },
  ]

  return (
    <>
      <ProTable<SuggestionRow>
        headerTitle="赛事征集审核"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        search={false}
        params={{ status }}
        scroll={{ x: 1100 }}
        toolBarRender={() => [
          <Segmented
            key="status"
            value={status}
            onChange={(v) => setStatus(v as SuggestionStatus)}
            options={[
              { label: '待审核', value: 'pending' },
              { label: '已采纳', value: 'approved' },
              { label: '已驳回', value: 'rejected' },
            ]}
          />,
        ]}
        request={async (params) => {
          const { current: page = 1, pageSize = 20 } = params
          const data = await getCompetitionSuggestions({ status, page, pageSize })
          return { data: data.items, total: data.total, success: true }
        }}
        pagination={{ defaultPageSize: 20 }}
      />

      <Modal
        open={action !== null}
        title={action === 'reject' ? '驳回赛事建议' : '采纳赛事建议'}
        onCancel={close}
        onOk={handleSubmit}
        destroyOnClose
      >
        {current ? (
          <Typography.Paragraph type="secondary">
            提交内容：<strong>{current.name}</strong>
            {current.region ? `（${current.region}）` : ''}
          </Typography.Paragraph>
        ) : null}
        <Form form={form} layout="vertical" preserve={false}>
          {action === 'approve' && (
            <>
              <Form.Item name="mode" label="处理方式" rules={[{ required: true }]}>
                <Radio.Group>
                  <Radio value="merge">归并到现有赛事</Radio>
                  <Radio value="create">新建官方赛事</Radio>
                </Radio.Group>
              </Form.Item>
              {mode === 'merge' ? (
                <Form.Item
                  name="competitionId"
                  label="目标赛事"
                  rules={[{ required: true, message: '请选择要归并的赛事' }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder="选择已有官方赛事"
                    options={competitions.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </Form.Item>
              ) : (
                <>
                  <Form.Item name="name" label="赛事名称" rules={[{ required: true, message: '请输入名称' }]}>
                    <Input maxLength={100} />
                  </Form.Item>
                  <Form.Item name="type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
                    <Select
                      options={Object.entries(COMPETITION_TYPE_MAP).map(([value, label]) => ({ value, label }))}
                    />
                  </Form.Item>
                  <Form.Item name="level" label="级别" rules={[{ required: true, message: '请选择级别' }]}>
                    <Select
                      options={Object.entries(COMPETITION_LEVEL_MAP).map(([value, label]) => ({ value, label }))}
                    />
                  </Form.Item>
                  <Form.Item name="parentId" label="归入上级赛事（选填）">
                    <Select
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      placeholder="作为某赛事的下级 / hashtag"
                      options={competitions.map((c) => ({ value: c.id, label: c.name }))}
                    />
                  </Form.Item>
                  <Form.Item name="sortOrder" label="排序">
                    <InputNumber min={0} style={{ width: '100%' }} />
                  </Form.Item>
                </>
              )}
            </>
          )}
          <Form.Item name="reviewNote" label={action === 'reject' ? '驳回理由（选填）' : '审核备注（选填）'}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
