import { useEffect, useState } from 'react'
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Typography,
  message,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  getCustomCompetitions,
  editCustomCompetition,
  mergeCustomCompetition,
  promoteCustomCompetition,
  type CustomCompetition,
} from '@/services/dict'
import { COMPETITION_TYPE_MAP, COMPETITION_LEVEL_MAP } from '@/utils/constants'

interface OfficialCompetition {
  id: number
  name: string
}

type Action = 'edit' | 'merge' | 'promote'

const titleMap: Record<Action, string> = {
  edit: '编辑自定义赛事文本',
  merge: '归并到官方赛事',
  promote: '提升为官方赛事',
}

export default function CustomCompetitionPanel({
  competitions,
  onChanged,
}: {
  competitions: OfficialCompetition[]
  onChanged: () => void
}) {
  const [data, setData] = useState<CustomCompetition[]>([])
  const [loading, setLoading] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const [current, setCurrent] = useState<CustomCompetition | null>(null)
  const [form] = Form.useForm()

  const reload = () => {
    setLoading(true)
    getCustomCompetitions()
      .then((rows) => setData(rows ?? []))
      .catch(() => setData([]))
      .finally(() => setLoading(false))
  }

  useEffect(reload, [])

  const openAction = (a: Action, row: CustomCompetition) => {
    setAction(a)
    setCurrent(row)
    form.resetFields()
    if (a === 'edit') form.setFieldsValue({ value: row.value })
    if (a === 'promote') form.setFieldsValue({ name: row.value, type: 'league', level: 'city', sortOrder: 0 })
  }

  const close = () => {
    setAction(null)
    setCurrent(null)
  }

  const handleSubmit = async () => {
    if (!current || !action) return
    const values = await form.validateFields()
    try {
      if (action === 'edit') {
        await editCustomCompetition(current.value, values.value ?? '')
        message.success('已更新自定义赛事文本')
      } else if (action === 'merge') {
        await mergeCustomCompetition(current.value, values.competitionId)
        message.success('已归并到官方赛事')
      } else {
        await promoteCustomCompetition({ source: current.value, ...values })
        message.success('已提升为官方赛事并归并')
        onChanged()
      }
      close()
      reload()
    } catch (e: any) {
      message.error(e?.message ?? '操作失败')
    }
  }

  const columns: ColumnsType<CustomCompetition> = [
    { title: '自定义赛事', dataIndex: 'value' },
    { title: '球队数', dataIndex: 'teamCount', width: 90 },
    {
      title: '使用球队',
      dataIndex: 'teams',
      render: (teams: CustomCompetition['teams']) => teams.map((t) => t.teamName).join('、'),
    },
    {
      title: '操作',
      width: 240,
      render: (_, row) => (
        <Space>
          <Button type="link" size="small" onClick={() => openAction('edit', row)}>
            编辑文本
          </Button>
          <Button type="link" size="small" onClick={() => openAction('merge', row)}>
            归并到官方
          </Button>
          <Button type="link" size="small" onClick={() => openAction('promote', row)}>
            提升为官方
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ marginTop: 24 }}>
      <Typography.Title level={5}>球队自定义参赛赛事</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
        归并或提升后，球队数据将指向官方赛事，前端筛选口径统一。
      </Typography.Paragraph>
      <Table
        rowKey="value"
        size="small"
        loading={loading}
        dataSource={data}
        columns={columns}
        pagination={false}
        locale={{ emptyText: '暂无自定义赛事' }}
      />

      <Modal
        open={action !== null}
        title={action ? titleMap[action] : ''}
        onCancel={close}
        onOk={handleSubmit}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          {action === 'edit' && (
            <Form.Item name="value" label="自定义赛事文本（清空则移除该字段）">
              <Input allowClear />
            </Form.Item>
          )}
          {action === 'merge' && (
            <Form.Item
              name="competitionId"
              label="目标官方赛事"
              rules={[{ required: true, message: '请选择官方赛事' }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="选择已有官方赛事"
                options={competitions.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>
          )}
          {action === 'promote' && (
            <>
              <Form.Item name="name" label="官方赛事名称" rules={[{ required: true, message: '请输入名称' }]}>
                <Input />
              </Form.Item>
              <Form.Item name="type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
                <Select options={Object.entries(COMPETITION_TYPE_MAP).map(([value, label]) => ({ value, label }))} />
              </Form.Item>
              <Form.Item name="level" label="级别" rules={[{ required: true, message: '请选择级别' }]}>
                <Select options={Object.entries(COMPETITION_LEVEL_MAP).map(([value, label]) => ({ value, label }))} />
              </Form.Item>
              <Form.Item name="sortOrder" label="排序">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </div>
  )
}
