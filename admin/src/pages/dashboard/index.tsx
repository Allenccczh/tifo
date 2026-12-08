import { useEffect, useState } from 'react'
import { Card, Col, Row, Statistic, Spin, Alert } from 'antd'
import {
  UserOutlined,
  TeamOutlined,
  AuditOutlined,
  RiseOutlined,
} from '@ant-design/icons'
import { getStats, type DashboardStats } from '@/services/dashboard'

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getStats()
      .then(setStats)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  if (error) return <Alert type="error" message="加载失败" description={error} />

  return (
    <Row gutter={[16, 16]}>
      <Col span={8}>
        <Card><Statistic title="总用户数" value={stats?.totalUsers} prefix={<UserOutlined />} /></Card>
      </Col>
      <Col span={8}>
        <Card><Statistic title="球员数" value={stats?.totalPlayers} prefix={<UserOutlined />} /></Card>
      </Col>
      <Col span={8}>
        <Card><Statistic title="球队数" value={stats?.totalTeams} prefix={<TeamOutlined />} /></Card>
      </Col>
      <Col span={8}>
        <Card><Statistic title="待审核球员" value={stats?.pendingPlayerAudits} prefix={<AuditOutlined />} valueStyle={{ color: stats?.pendingPlayerAudits ? '#cf1322' : undefined }} /></Card>
      </Col>
      <Col span={8}>
        <Card><Statistic title="待审核球队" value={stats?.pendingTeamAudits} prefix={<AuditOutlined />} valueStyle={{ color: stats?.pendingTeamAudits ? '#cf1322' : undefined }} /></Card>
      </Col>
      <Col span={8}>
        <Card><Statistic title="待审核经纪" value={stats?.pendingAgentAudits} prefix={<AuditOutlined />} valueStyle={{ color: stats?.pendingAgentAudits ? '#cf1322' : undefined }} /></Card>
      </Col>
      <Col span={8}>
        <Card><Statistic title="今日新增" value={stats?.todayNewUsers} prefix={<RiseOutlined />} valueStyle={{ color: '#3f8600' }} /></Card>
      </Col>
    </Row>
  )
}
