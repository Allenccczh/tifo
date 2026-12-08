import { useEffect, useState } from 'react'
import { Alert, Button, Image, Spin, Tag, message } from 'antd'
import { ProDescriptions, ProTable, type ProColumns } from '@ant-design/pro-components'
import { useNavigate, useParams } from 'react-router-dom'
import ProfileActions from '@/components/profile-actions/profile-actions'
import ImagePreviewList from '@/components/image-preview-list/image-preview-list'
import RoleVerificationSwitch from '@/components/role-verification-switch'
import { AGENT_SUBJECT_LABELS, auditAgent, getAgentDetail, getAgentProof, getAgents, type AgentReview } from '@/services/agent'
import { AUDIT_STATUS_COLOR, profileAuditLabel } from '@/utils/constants'
import type { AuditAction } from '@/types/admin'

const statusTabs = ['全部', '待审核', '已通过', '已驳回', '已下架'].map((label, index) => ({ key: String(index - 1), label }))
const columns: ProColumns<AgentReview>[] = [
  { title: 'ID', dataIndex: 'id', width: 60 },
  { title: '名称', dataIndex: 'name' },
  { title: '注册主体', render: (_, agent) => AGENT_SUBJECT_LABELS[agent.subjectType] },
  { title: '所在地', render: (_, agent) => [agent.locationProvince, agent.locationCity].join(' ') },
  { title: '审核状态', render: (_, agent) => <Tag color={AUDIT_STATUS_COLOR[agent.auditStatus]}>{profileAuditLabel(agent)}</Tag> },
]

function AgentList() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('-1')
  return (
    <ProTable<AgentReview> headerTitle="经纪审核" rowKey="id" columns={columns} search={false}
      params={{ status }}
      toolbar={{ menu: { type: 'tab', items: statusTabs, activeKey: status, onChange: (key) => setStatus(String(key ?? '-1')) } }}
      request={async ({ current = 1, pageSize = 20, status: selected }) => {
        const { items, total } = await getAgents({ page: current, pageSize, auditStatus: selected === '-1' ? undefined : Number(selected) })
        return { data: items, total, success: true }
      }}
      onRow={(agent) => ({ onClick: () => navigate(`/audit/agents/${agent.id}`), style: { cursor: 'pointer' } })} />
  )
}

function AgentDetail({ id }: { id: number }) {
  const navigate = useNavigate()
  const [agent, setAgent] = useState<AgentReview>()
  const [error, setError] = useState('')
  const [proof, setProof] = useState('')
  const [proofLoading, setProofLoading] = useState(false)
  const [acting, setActing] = useState(false)

  useEffect(() => {
    let current = true
    getAgentDetail(id).then((data) => current && setAgent(data)).catch((e) => current && setError(e.message))
    return () => { current = false }
  }, [id])
  useEffect(() => () => { if (proof) URL.revokeObjectURL(proof) }, [proof])

  async function showProof(proofFileId: number) {
    setProofLoading(true)
    try { setProof(await getAgentProof(proofFileId)) } catch (e) { message.error((e as Error).message) } finally { setProofLoading(false) }
  }

  if (error) return <Alert type="error" message={error} />
  if (!agent) return <Spin />

  async function act(action: AuditAction, reason?: string) {
    if (!agent || acting) return
    setActing(true)
    try {
      await auditAgent(id, { action, reason, updatedAt: agent.updatedAt })
      message.success('审核状态已更新')
      navigate('/audit/agents')
    } catch (e) {
      message.error((e as Error).message)
      await getAgentDetail(id).then(setAgent).catch(() => {})
    } finally { setActing(false) }
  }

  return (
    <>
      <ProDescriptions title={agent.name} column={2}>
        <ProDescriptions.Item label="注册主体">{AGENT_SUBJECT_LABELS[agent.subjectType]}</ProDescriptions.Item>
        <ProDescriptions.Item label="所在地">{[agent.locationProvince, agent.locationCity].join(' ')}</ProDescriptions.Item>
        {agent.nationality && <ProDescriptions.Item label="国籍">{agent.nationality}</ProDescriptions.Item>}
        {agent.gender && <ProDescriptions.Item label="性别">{agent.gender === 1 ? '男' : '女'}</ProDescriptions.Item>}
        {agent.foundedYear && <ProDescriptions.Item label="成立年份">{agent.foundedYear}</ProDescriptions.Item>}
        <ProDescriptions.Item label="赛事球队资源"><ol>{agent.resources.map((resource, index) => <li key={index}>{resource}</li>)}</ol></ProDescriptions.Item>
        <ProDescriptions.Item label="简介">{agent.description}</ProDescriptions.Item>
        {agent.socialQrUrl && <ProDescriptions.Item label="社交二维码"><Image width={80} src={agent.socialQrUrl} /></ProDescriptions.Item>}
        <ProDescriptions.Item label="展示相册"><ImagePreviewList urls={agent.galleryUrls} /></ProDescriptions.Item>
        <ProDescriptions.Item label="经纪 V 认证">
          <RoleVerificationSwitch role="agent" userId={agent.userId} checked={agent.isVerified}
            onChange={isVerified => setAgent(current => current && { ...current, isVerified })} />
        </ProDescriptions.Item>
        {agent.proofFileId && <ProDescriptions.Item label="证明文件">
          {proof ? <Image width={120} src={proof} /> : <Button loading={proofLoading} onClick={() => showProof(agent.proofFileId!)}>查看证明图片</Button>}
        </ProDescriptions.Item>}
        <ProDescriptions.Item label="审核状态"><Tag color={AUDIT_STATUS_COLOR[agent.auditStatus]}>{profileAuditLabel(agent)}</Tag></ProDescriptions.Item>
        {agent.rejectReason && <ProDescriptions.Item label="审核原因">{agent.rejectReason}</ProDescriptions.Item>}
      </ProDescriptions>
      <ProfileActions auditStatus={agent.auditStatus} takedownReviewPending={agent.takedownReviewPending}
        onAction={act} onBack={() => navigate('/audit/agents')} />
    </>
  )
}

export default function AgentAuditPage() {
  const { id } = useParams()
  return id ? <AgentDetail key={id} id={Number(id)} /> : <AgentList />
}
