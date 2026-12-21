import { ProLayout } from '@ant-design/pro-components'
import {
  DashboardOutlined,
  AuditOutlined,
  UserOutlined,
  FileOutlined,
  SettingOutlined,
  TrophyOutlined,
  SolutionOutlined,
  BookOutlined,
  PictureOutlined,
  GiftOutlined,
} from '@ant-design/icons'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Button } from 'antd'
import { useAuthStore } from '@/stores/auth'

const menuRoutes = {
  routes: [
    { path: '/dashboard', name: '首页', icon: <DashboardOutlined /> },
    {
      path: '/audit',
      name: '审核管理',
      icon: <AuditOutlined />,
      routes: [
        { path: '/audit/players', name: '球员审核' },
        { path: '/audit/teams', name: '球队审核' },
        { path: '/audit/agents', name: '经纪审核' },
      ],
    },
    { path: '/users', name: '用户管理', icon: <UserOutlined /> },
    {
      path: '/content',
      name: '内容管理',
      icon: <FileOutlined />,
      routes: [
        { path: '/content/matches', name: '赛事管理', icon: <TrophyOutlined /> },
        { path: '/content/jobs', name: '招募管理', icon: <SolutionOutlined /> },
        { path: '/content/applications', name: '投递记录', icon: <SolutionOutlined /> },
        { path: '/content/ad-banners', name: '广告位', icon: <PictureOutlined /> },
        ...(import.meta.env.DEV ? [{ path: '/content/official', name: '官方消息管理', icon: <GiftOutlined /> }] : []),
        { path: '/content/referral-rewards', name: '拉新奖励链接', icon: <GiftOutlined /> },
        { path: '/content/dict', name: '字典数据', icon: <BookOutlined /> },
        { path: '/content/competition-suggestions', name: '赛事征集', icon: <TrophyOutlined /> },
        { path: '/content/files', name: '文件管理', icon: <PictureOutlined /> },
      ],
    },
    { path: '/settings', name: '系统设置', icon: <SettingOutlined /> },
  ],
}

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  return (
    <ProLayout
      title="TiFo Admin"
      layout="mix"
      fixSiderbar
      route={menuRoutes}
      location={{ pathname: location.pathname }}
      menuItemRender={(item, dom) => (
        <a onClick={() => item.path && navigate(item.path)}>{dom}</a>
      )}
      actionsRender={() => [
        <span key="name" style={{ marginRight: 8 }}>{user?.nickname || user?.phone || '管理员'}</span>,
        <Button key="logout" type="link" danger onClick={() => { logout(); navigate('/login') }}>
          退出
        </Button>,
      ]}
    >
      <Outlet />
    </ProLayout>
  )
}
