import { useState } from 'react'
import { ProTable, type ProColumns } from '@ant-design/pro-components'
import { Tag, Switch, Space } from 'antd'
import { useNavigate } from 'react-router-dom'
import { getUsers } from '@/services/user'
import { USER_TYPE_MAP } from '@/utils/constants'
import { ROLE_LABELS, type User, type Role } from '@/types/user'

const ROLE_COLORS: Record<Role, string> = {
  player: 'blue',
  team: 'green',
  agent: 'purple',
  admin: 'red',
}

export default function UserListPage() {
  const navigate = useNavigate()
  const [tabKey, setTabKey] = useState<string>('all')

  const columns: ProColumns<User>[] = [
    { title: 'ID', dataIndex: 'id', width: 60, search: false },
    { title: '手机', dataIndex: 'phone' },
    { title: '昵称', dataIndex: 'nickname' },
    {
      title: '当前身份', dataIndex: 'userType',
      render: (_, r) => <Tag>{USER_TYPE_MAP[r.userType] || '未知'}</Tag>,
      valueEnum: { 0: '未选择', 1: '球员', 2: '球队', 9: '管理员' },
    },
    {
      title: '持有身份', dataIndex: 'roles', search: false,
      render: (_, r) =>
        r.roles && r.roles.length ? (
          <Space size={4} wrap>
            {r.roles.map((role) => (
              <Tag key={role} color={ROLE_COLORS[role]}>{ROLE_LABELS[role]}</Tag>
            ))}
          </Space>
        ) : (
          <Tag>无</Tag>
        ),
    },
    {
      title: '状态', dataIndex: 'isActive', search: false,
      render: (_, r) => <Switch checked={r.isActive} disabled size="small" />,
    },
    { title: '注册时间', dataIndex: 'createdAt', valueType: 'dateTime', search: false },
    {
      title: '球员 V 认证', dataIndex: ['playerProfile', 'isVerified'], search: false,
      render: (_, r) => r.playerProfile
        ? <Switch checked={r.playerProfile.isVerified} disabled size="small" />
        : '-',
    },
    {
      title: '球队 V 认证', dataIndex: ['teamProfile', 'isVerified'], search: false,
      render: (_, r) => r.teamProfile
        ? <Switch checked={r.teamProfile.isVerified} disabled size="small" />
        : '-',
    },
    {
      title: '操作', valueType: 'option', width: 80,
      render: (_, r) => [
        <a key="edit" onClick={(e) => { e.stopPropagation(); navigate(`/users/${r.id}`) }}>编辑</a>,
      ],
    },
  ]

  return (
    <ProTable<User>
      headerTitle="用户管理"
      rowKey="id"
      columns={columns}
      params={{ tabKey }}
      toolbar={{
        menu: {
          type: 'tab',
          activeKey: tabKey,
          items: [
            { key: 'all', label: '全部' },
            { key: 'player', label: '球员' },
            { key: 'team', label: '球队' },
            { key: 'agent', label: '经纪' },
          ],
          onChange: (key) => setTabKey(String(key ?? 'all')),
        },
      }}
      request={async (params) => {
        const { current = 1, pageSize = 20, tabKey: _t, phone, nickname, userType } = params as any
        const query: Record<string, any> = { page: current, pageSize, phone, nickname, userType }
        if (tabKey !== 'all') query.role = tabKey
        const data = await getUsers(query)
        return { data: data.items, total: data.total, success: true }
      }}
      onRow={(record) => ({
        onClick: () => navigate(`/users/${record.id}`),
        style: { cursor: 'pointer' },
      })}
      pagination={{ defaultPageSize: 20 }}
    />
  )
}
