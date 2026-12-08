import ImagePreviewList from '@/components/image-preview-list/image-preview-list'
import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ProDescriptions,
  ModalForm,
  ProFormText,
  ProFormDigit,
  ProFormTextArea,
} from '@ant-design/pro-components'
import { Avatar, Image, Space, Tag, Spin, message } from 'antd'
import { getTeamDetail, auditTeam, editTeam } from '@/services/admin'
import ProfileActions from '@/components/profile-actions/profile-actions'
import RoleVerificationSwitch from '@/components/role-verification-switch'
import { profileAuditLabel, AUDIT_STATUS_COLOR, USER_TYPE_MAP } from '@/utils/constants'
import type { TeamProfile } from '@/types/team'
import type { AuditAction } from '@/types/admin'

const reasonLabel = (status: number) =>
  status === 3 ? '下架原因' : status === 0 ? '退回原因' : '驳回原因'

const ACTION_LABELS: Record<AuditAction, string> = {
  approve: '已通过',
  reject: '已驳回',
  takedown: '已下架',
}

const renderJson = (v: unknown) => {
  if (v == null) return '-'
  if (Array.isArray(v)) return v.length ? v.join('、') : '-'
  if (typeof v === 'object') return <pre style={{ margin: 0, fontSize: 12 }}>{JSON.stringify(v, null, 2)}</pre>
  return String(v)
}

const renderDash = (v: unknown) => (v == null || v === '' ? '-' : (v as string))

const fmtDateTime = (v?: string | null) =>
  v ? new Date(v).toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-') : '-'

const COLUMNS = { xs: 1, sm: 2, md: 3, lg: 3, xl: 3, xxl: 4 } as const

export default function TeamAuditDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [team, setTeam] = useState<TeamProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const verificationRevision = useRef(0)

  const load = () => {
    if (!id) return
    const revision = verificationRevision.current
    getTeamDetail(Number(id))
      .then((details) => {
        const verificationChanged = revision !== verificationRevision.current
        setTeam((current) => verificationChanged && current?.id === details.id
          ? { ...details, isVerified: current.isVerified }
          : details)
      })
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false))
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [id])

  const handleAction = async (action: AuditAction, reason?: string) => {
    if (!id) return
    try {
      await auditTeam(Number(id), { action, reason })
      message.success(ACTION_LABELS[action])
      navigate('/audit/teams')
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const handleEdit = async (values: Record<string, unknown>) => {
    if (!id) return false
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    )
    try {
      await editTeam(Number(id), payload)
      message.success('保存成功')
      setEditOpen(false)
      load()
      return true
    } catch (e: any) {
      message.error(e.message)
      return false
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  if (!team) return <div>球队不存在</div>

  const u = team.user

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <ProDescriptions title="账号信息" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="头像">
          {u?.avatarUrl ? <Avatar src={u.avatarUrl} size={40} /> : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="昵称">{renderDash(u?.nickname)}</ProDescriptions.Item>
        <ProDescriptions.Item label="用户 ID">{u?.id}</ProDescriptions.Item>
        <ProDescriptions.Item label="角色">{u ? USER_TYPE_MAP[u.userType] ?? u.userType : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="手机">{renderDash(u?.phone)}</ProDescriptions.Item>
        <ProDescriptions.Item label="是否启用">{u?.isActive ? '是' : '否'}</ProDescriptions.Item>
        <ProDescriptions.Item label="openid">{renderDash(u?.openid)}</ProDescriptions.Item>
        <ProDescriptions.Item label="unionid">{renderDash(u?.unionid)}</ProDescriptions.Item>
        <ProDescriptions.Item label="注册时间">{fmtDateTime(u?.createdAt)}</ProDescriptions.Item>
        <ProDescriptions.Item label="更新时间">{fmtDateTime(u?.updatedAt)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="基本资料" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="资料 ID">{team.id}</ProDescriptions.Item>
        <ProDescriptions.Item label="队徽">
          {team.logoUrl ? <Image src={team.logoUrl} width={64} height={64} style={{ objectFit: 'cover' }} /> : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="球队名">{team.teamName}</ProDescriptions.Item>
        <ProDescriptions.Item label="球队 V 认证">
          <RoleVerificationSwitch
            key={team.id}
            userId={team.userId}
            checked={team.isVerified}
            onChange={(isVerified) => {
              verificationRevision.current += 1
              setTeam((current) => current?.id === team.id ? { ...current, isVerified } : current)
            }}
          />
        </ProDescriptions.Item>
        <ProDescriptions.Item label="简称">{renderDash(team.teamShortName)}</ProDescriptions.Item>
        <ProDescriptions.Item label="曾用名">{renderJson(team.formerNames)}</ProDescriptions.Item>
        <ProDescriptions.Item label="成立年份">{renderDash(team.foundedYear)}</ProDescriptions.Item>
        <ProDescriptions.Item label="主场">{renderDash(team.homeStadium)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="所在地" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="省份">{renderDash(team.locationProvince)}</ProDescriptions.Item>
        <ProDescriptions.Item label="城市">{renderDash(team.locationCity)}</ProDescriptions.Item>
        <ProDescriptions.Item label="区/县">{renderDash(team.locationDistrict)}</ProDescriptions.Item>
        <ProDescriptions.Item label="街道">{renderDash(team.locationStreet)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="注册 / 参赛" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="注册类型">{renderJson(team.registrationTypes)}</ProDescriptions.Item>
        <ProDescriptions.Item label="参赛地点">
          {renderDash([team.competitionLocationProvince, team.competitionLocationCity].filter(Boolean).join(' '))}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="赛事名称">{renderDash(team.competitionName)}</ProDescriptions.Item>
        <ProDescriptions.Item label="有商业主体">
          {team.hasBusinessEntity === true ? '是' : team.hasBusinessEntity === false ? '否' : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="营业执照">
          {team.businessLicenseUrl ? <Image src={team.businessLicenseUrl} width={120} /> : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="简介 / 媒体" column={1} size="small" bordered>
        <ProDescriptions.Item label="球队简介">{renderDash(team.description)}</ProDescriptions.Item>
        <ProDescriptions.Item label="社交二维码">
          {team.socialQrUrl ? <Image src={team.socialQrUrl} width={100} /> : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="相册"><ImagePreviewList urls={team.galleryUrls} /></ProDescriptions.Item>
        <ProDescriptions.Item label="奖杯墙"><ImagePreviewList urls={team.trophyWallUrls} /></ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="审核状态" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="状态">
          <Tag color={AUDIT_STATUS_COLOR[team.auditStatus]}>{profileAuditLabel(team)}</Tag>
        </ProDescriptions.Item>
        <ProDescriptions.Item label="创建时间">{fmtDateTime(team.createdAt)}</ProDescriptions.Item>
        {team.rejectReason && (
          <ProDescriptions.Item label={reasonLabel(team.auditStatus)}>{team.rejectReason}</ProDescriptions.Item>
        )}
      </ProDescriptions>

      <ProfileActions
        auditStatus={team.auditStatus}
        takedownReviewPending={team.takedownReviewPending}
        onAction={handleAction}
        onEdit={() => setEditOpen(true)}
        onBack={() => navigate('/audit/teams')}
      />

      <ModalForm
        title="编辑球队资料"
        open={editOpen}
        onOpenChange={setEditOpen}
        modalProps={{ destroyOnClose: true }}
        initialValues={team}
        onFinish={handleEdit}
      >
        <ProFormText name="teamName" label="球队名" rules={[{ required: true }]} />
        <ProFormText name="teamShortName" label="简称" />
        <ProFormText name="homeStadium" label="主场" />
        <ProFormDigit name="foundedYear" label="成立年份" min={1800} max={2200} fieldProps={{ precision: 0 }} />
        <ProFormText name="locationProvince" label="省份" />
        <ProFormText name="locationCity" label="城市" />
        <ProFormText name="locationDistrict" label="区/县" />
        <ProFormTextArea name="description" label="球队简介" />
      </ModalForm>
    </Space>
  )
}
