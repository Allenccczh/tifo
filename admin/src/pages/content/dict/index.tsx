import { useEffect, useMemo, useState } from 'react'
import { Tabs, Table, Button, Space, Modal, Form, Input, InputNumber, Select, Switch, Popconfirm, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  getPositions,
  getTacticalRoles,
  getCompetitions,
  getRoleCategories,
  createDictEntry,
  editDictEntry,
  deleteDictEntry,
} from '@/services/dict'
import {
  TACTICAL_ROLE_GROUP_MAP,
  COMPETITION_TYPE_MAP,
  COMPETITION_LEVEL_MAP,
} from '@/utils/constants'
import CustomCompetitionPanel from './custom-competition-panel'

interface DictRow {
  id: number
  name: string
  groupName?: string
  abbreviation?: string
  fullNameEn?: string
  type?: string
  level?: string
  parentId?: number | null
  enabled?: boolean
  sortOrder?: number
  children?: DictRow[]
}

interface DictField {
  name: keyof DictRow
  label: string
  required?: boolean
  type?: 'text' | 'number' | 'switch' | 'select' | 'parent'
  /** When type === 'select': value → Chinese label */
  options?: Record<string, string>
}

interface DictTabConfig {
  key: string
  label: string
  /** Backend route segment for /admin/dict/:type */
  apiType: string
  fetcher: () => Promise<unknown>
  fields: DictField[]
}

const dictTabs: DictTabConfig[] = [
  {
    key: 'positions',
    label: '位置',
    apiType: 'positions',
    fetcher: getPositions,
    fields: [
      { name: 'name', label: '名称', required: true },
      { name: 'abbreviation', label: '缩写', required: true },
      { name: 'fullNameEn', label: '英文全称' },
      { name: 'sortOrder', label: '排序', type: 'number' },
      { name: 'enabled', label: '启用', type: 'switch' },
    ],
  },
  {
    key: 'tacticalRoles',
    label: '战术角色',
    apiType: 'tactical-roles',
    fetcher: getTacticalRoles,
    fields: [
      { name: 'name', label: '名称', required: true },
      { name: 'groupName', label: '分组', required: true, type: 'select', options: TACTICAL_ROLE_GROUP_MAP },
      { name: 'sortOrder', label: '排序', type: 'number' },
      { name: 'enabled', label: '启用', type: 'switch' },
    ],
  },
  {
    key: 'competitions',
    label: '赛事类型',
    apiType: 'competitions',
    fetcher: getCompetitions,
    fields: [
      { name: 'name', label: '名称', required: true },
      { name: 'type', label: '类型', required: true, type: 'select', options: COMPETITION_TYPE_MAP },
      { name: 'level', label: '级别', required: true, type: 'select', options: COMPETITION_LEVEL_MAP },
      { name: 'parentId', label: '上级赛事', type: 'parent' },
      { name: 'sortOrder', label: '排序', type: 'number' },
      { name: 'enabled', label: '启用', type: 'switch' },
    ],
  },
  {
    key: 'roleCategories',
    label: '角色分类',
    apiType: 'role-categories',
    fetcher: getRoleCategories,
    fields: [
      { name: 'name', label: '名称', required: true },
      { name: 'sortOrder', label: '排序', type: 'number' },
      { name: 'enabled', label: '启用', type: 'switch' },
    ],
  },
]

function normalize(raw: unknown): DictRow[] {
  if (Array.isArray(raw)) return raw as DictRow[]
  if (raw && typeof raw === 'object') {
    return Object.entries(raw as Record<string, DictRow[]>).flatMap(([groupName, rows]) =>
      Array.isArray(rows) ? rows.map((r) => ({ ...r, groupName: r.groupName ?? groupName })) : [],
    )
  }
  return []
}

export default function DictPage() {
  const [activeKey, setActiveKey] = useState('positions')
  const [data, setData] = useState<DictRow[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<DictRow | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form] = Form.useForm<Partial<DictRow>>()

  const tab = dictTabs.find((t) => t.key === activeKey)!
  const isCompetitions = activeKey === 'competitions'

  // Map id → name for resolving 上级赛事 labels.
  const nameById = useMemo(() => {
    const map = new Map<number, string>()
    for (const row of data) map.set(row.id, row.name)
    return map
  }, [data])

  // A competition that already has children can't be given a parent (enforce max two levels).
  const editingHasChildren = !!editing && data.some((r) => r.parentId === editing.id)

  // Top-level competitions selectable as a parent (excluding the row being edited).
  const parentOptions = useMemo(
    () =>
      data
        .filter((row) => row.parentId == null && row.id !== editing?.id)
        .map((row) => ({ value: row.id, label: row.name })),
    [data, editing],
  )

  // Nest children under their parent so the competition table renders as a tree.
  const tableData = useMemo<DictRow[]>(() => {
    if (!isCompetitions) return data
    const childrenByParent = new Map<number, DictRow[]>()
    for (const row of data) {
      if (row.parentId != null) {
        const list = childrenByParent.get(row.parentId) ?? []
        list.push(row)
        childrenByParent.set(row.parentId, list)
      }
    }
    return data
      .filter((row) => row.parentId == null)
      .map((row) => {
        const children = childrenByParent.get(row.id)
        return children?.length ? { ...row, children } : row
      })
  }, [data, isCompetitions])

  const reload = () => {
    setLoading(true)
    tab.fetcher()
      .then((raw) => setData(normalize(raw)))
      .catch(() => setData([]))
      .finally(() => setLoading(false))
  }

  useEffect(reload, [activeKey])

  const openModal = (row: DictRow | null) => {
    setEditing(row)
    form.resetFields()
    if (row) {
      form.setFieldsValue(row)
    } else {
      form.setFieldsValue({ enabled: true, sortOrder: 0 })
    }
    setModalOpen(true)
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    // Persist 上级赛事 clears as null so a competition can be promoted back to top-level.
    if (isCompetitions) values.parentId = values.parentId ?? null
    // A competition with children must stay top-level — never let it become a 3rd level.
    if (isCompetitions && editingHasChildren) values.parentId = null
    try {
      if (editing) {
        await editDictEntry(tab.apiType, editing.id, values)
        message.success('已保存')
      } else {
        await createDictEntry(tab.apiType, values)
        message.success('已创建')
      }
      setModalOpen(false)
      reload()
    } catch (e: any) {
      message.error(e?.message ?? '操作失败')
    }
  }

  const handleDelete = async (row: DictRow) => {
    try {
      await deleteDictEntry(tab.apiType, row.id)
      message.success('已删除')
      reload()
    } catch (e: any) {
      message.error(e?.message ?? '删除失败')
    }
  }

  const columns: ColumnsType<DictRow> = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    ...tab.fields.map<ColumnsType<DictRow>[number]>((f) => {
      const isEnum = f.type === 'select' && f.options
      return {
        title: f.label,
        dataIndex: f.name,
        width: f.type === 'switch' ? 80 : f.type === 'number' || isEnum || f.type === 'parent' ? 120 : undefined,
        render: f.type === 'switch'
          ? (v: boolean) => (v ? '✓' : '✗')
          : f.type === 'parent'
          ? (v: number | null) => (v != null ? nameById.get(v) ?? v : '—')
          : isEnum
          ? (v: string) => f.options![v] ?? v
          : undefined,
      }
    }),
    {
      title: '操作',
      width: 140,
      render: (_, row) => (
        <Space>
          <Button type="link" size="small" onClick={() => openModal(row)}>
            编辑
          </Button>
          <Popconfirm title="确认删除？" onConfirm={() => handleDelete(row)}>
            <Button type="link" size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <>
      <Tabs
        activeKey={activeKey}
        onChange={setActiveKey}
        items={dictTabs.map((t) => ({ key: t.key, label: t.label }))}
        tabBarExtraContent={
          <Button type="primary" onClick={() => openModal(null)}>
            新增
          </Button>
        }
      />
      <Table rowKey="id" loading={loading} dataSource={tableData} columns={columns} pagination={false} />

      {activeKey === 'competitions' && (
        <CustomCompetitionPanel competitions={data} onChanged={reload} />
      )}

      <Modal
        title={editing ? `编辑 ${tab.label}` : `新增 ${tab.label}`}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          {tab.fields.map((f) => (
            <Form.Item
              key={f.name as string}
              name={f.name as string}
              label={f.label}
              rules={f.required ? [{ required: true, message: `请输入${f.label}` }] : undefined}
              valuePropName={f.type === 'switch' ? 'checked' : 'value'}
              extra={f.type === 'parent' && editingHasChildren ? '该赛事已有子级，不能再设置上级' : undefined}
            >
              {f.type === 'switch' ? (
                <Switch />
              ) : f.type === 'number' ? (
                <InputNumber min={0} style={{ width: '100%' }} />
              ) : f.type === 'parent' ? (
                <Select
                  allowClear
                  disabled={editingHasChildren}
                  placeholder="无（顶级赛事）"
                  options={parentOptions}
                />
              ) : f.type === 'select' && f.options ? (
                <Select
                  options={Object.entries(f.options).map(([value, label]) => ({ value, label }))}
                />
              ) : (
                <Input />
              )}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </>
  )
}
