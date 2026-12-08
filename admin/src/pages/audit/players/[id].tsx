import { HighlightItems, HighlightList } from '@/components/highlight-list'
import { provinces, citiesByProvince } from '../../../../../shared/regions'
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ProDescriptions,
  ModalForm,
  ProFormText,
  ProFormCascader,
  ProFormDigit,
} from '@ant-design/pro-components'
import { Form, Avatar, Image, Space, Tag, Spin, message } from 'antd'
import { getPlayerDetail, auditPlayer, editPlayer } from '@/services/admin'
import ProfileActions from '@/components/profile-actions/profile-actions'
import { profileAuditLabel, AUDIT_STATUS_COLOR, USER_TYPE_MAP, formatCareer } from '@/utils/constants'
import type { PlayerProfile } from '@/types/player'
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

export default function PlayerAuditDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [player, setPlayer] = useState<PlayerProfile | null>(null)
  const [residenceChanged, setResidenceChanged] = useState(false)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)

  const load = () => {
    if (!id) return
    getPlayerDetail(Number(id))
      .then(setPlayer)
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false))
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [id])

  const handleAction = async (action: AuditAction, reason?: string) => {
    if (!id) return
    try {
      await auditPlayer(Number(id), { action, reason })
      message.success(ACTION_LABELS[action])
      navigate('/audit/players')
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const handleEdit = async (values: Record<string, unknown>) => {
    if (!id) return false
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    )
    delete payload.residenceRegion
    if (residenceChanged) {
      const region = values.residenceRegion as string[] | undefined
      payload.residenceProvince = region?.[0] || ''
      payload.residenceCity = region?.[1] || ''
    }
    try {
      await editPlayer(Number(id), payload)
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
  if (!player) return <div>球员不存在</div>

  const u = player.user

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <ProDescriptions title="账号信息" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="头像">
          {u.avatarUrl ? <Avatar src={u.avatarUrl} size={40} /> : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="昵称">{renderDash(u.nickname)}</ProDescriptions.Item>
        <ProDescriptions.Item label="用户 ID">{u.id}</ProDescriptions.Item>
        <ProDescriptions.Item label="角色">{USER_TYPE_MAP[u.userType] ?? u.userType}</ProDescriptions.Item>
        <ProDescriptions.Item label="手机">{renderDash(u.phone)}</ProDescriptions.Item>
        <ProDescriptions.Item label="是否启用">{u.isActive ? '是' : '否'}</ProDescriptions.Item>
        <ProDescriptions.Item label="openid">{renderDash(u.openid)}</ProDescriptions.Item>
        <ProDescriptions.Item label="unionid">{renderDash(u.unionid)}</ProDescriptions.Item>
        <ProDescriptions.Item label="注册时间">{fmtDateTime(u.createdAt)}</ProDescriptions.Item>
        <ProDescriptions.Item label="更新时间">{fmtDateTime(u.updatedAt)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="基本资料" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="资料 ID">{player.id}</ProDescriptions.Item>
        <ProDescriptions.Item label="姓名">{player.realName}</ProDescriptions.Item>
        <ProDescriptions.Item label="身份证号">{renderDash(player.idNumber)}</ProDescriptions.Item>
        <ProDescriptions.Item label="性别">{player.gender === 1 ? '男' : player.gender === 2 ? '女' : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="出生日期">{renderDash(player.birthDate?.slice(0, 10))}</ProDescriptions.Item>
        <ProDescriptions.Item label="国籍">{renderDash(player.nationality)}</ProDescriptions.Item>
        <ProDescriptions.Item label="身高">{player.height ? `${player.height}cm` : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="体重">{player.weight ? `${player.weight}kg` : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="惯用脚">{renderDash(player.preferredFoot)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="户籍 / 居住" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="户籍省">{renderDash(player.hukouProvince)}</ProDescriptions.Item>
        <ProDescriptions.Item label="户籍市">{renderDash(player.hukouCity)}</ProDescriptions.Item>
        <ProDescriptions.Item label="户籍区/县">{renderDash(player.hukouDistrict)}</ProDescriptions.Item>
        <ProDescriptions.Item label="户籍街道">{renderDash(player.hukouStreet)}</ProDescriptions.Item>
        <ProDescriptions.Item label="常住地">{renderDash(player.residenceLocation)}</ProDescriptions.Item>
        <ProDescriptions.Item label="当前活动地点">{renderJson(player.currentLocations)}</ProDescriptions.Item>
        <ProDescriptions.Item label="社保">{renderDash(player.socialInsurance)}</ProDescriptions.Item>
        <ProDescriptions.Item label="社保所在地">{renderDash(player.insuranceLocation)}</ProDescriptions.Item>
        <ProDescriptions.Item label="名下房产地点">{renderJson(player.propertyLocations)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="教育 / 职业" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="学历状态">{renderDash(player.educationStatus)}</ProDescriptions.Item>
        <ProDescriptions.Item label="学历详情">{renderDash(player.educationDetail)}</ProDescriptions.Item>
        <ProDescriptions.Item label="职业状态">{renderDash(player.careerStatus)}</ProDescriptions.Item>
        <ProDescriptions.Item label="上份合同到期">{renderDash(player.lastContractEnd?.slice(0, 10))}</ProDescriptions.Item>
        <ProDescriptions.Item label="去年是否出战">{player.playedLastYear === true ? '是' : player.playedLastYear === false ? '否' : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="最近所在球队">{renderDash(player.latestTeam)}</ProDescriptions.Item>
        <ProDescriptions.Item label="合同证明">
          {player.contractProofUrl ? <Image src={player.contractProofUrl} width={120} /> : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="比赛 / 经历" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="参赛类型">{renderJson(player.matchTypes)}</ProDescriptions.Item>
        <ProDescriptions.Item label="可参与赛事类型">{renderJson(player.availabilityTypes)}</ProDescriptions.Item>
        <ProDescriptions.Item label="国家队经历">{renderJson(player.nationalTeamExp)}</ProDescriptions.Item>
        <ProDescriptions.Item label="职业联赛">{renderJson(player.proLeagues)}</ProDescriptions.Item>
        <ProDescriptions.Item label="位置">
          {player.positions?.length
            ? player.positions.map((p) => p.position?.abbreviation || p.position?.name).filter(Boolean).join('、')
            : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="战术角色">
          {player.tacticalRoles?.length
            ? player.tacticalRoles.map((r) => r.tacticalRole?.name).filter(Boolean).join('、')
            : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="职业经历" span={3}>
          {player.careers?.length
            ? <div>{player.careers.map((c) => <div key={c.id}>{formatCareer(c as any)}</div>)}</div>
            : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="高光时刻 / 联系方式" column={1} size="small" bordered>
        <ProDescriptions.Item label="职业高光">{<HighlightItems value={player.proHighlights} />}</ProDescriptions.Item>
        <ProDescriptions.Item label="业余高光">{<HighlightItems value={player.amateurHighlights} />}</ProDescriptions.Item>
        <ProDescriptions.Item label="校园高光">{<HighlightItems value={player.campusHighlights} />}</ProDescriptions.Item>
        <ProDescriptions.Item label="社交二维码">
          {player.socialQrUrl ? <Image src={player.socialQrUrl} width={100} /> : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="审核状态" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="状态">
          <Tag color={AUDIT_STATUS_COLOR[player.auditStatus]}>{profileAuditLabel(player)}</Tag>
        </ProDescriptions.Item>
        <ProDescriptions.Item label="创建时间">{fmtDateTime(player.createdAt)}</ProDescriptions.Item>
        {player.rejectReason && (
          <ProDescriptions.Item label={reasonLabel(player.auditStatus)}>{player.rejectReason}</ProDescriptions.Item>
        )}
      </ProDescriptions>

      <ProfileActions
        auditStatus={player.auditStatus}
        takedownReviewPending={player.takedownReviewPending}
        onAction={handleAction}
        onEdit={() => setEditOpen(true)}
        onBack={() => navigate('/audit/players')}
      />

      <ModalForm
        title="编辑球员资料"
        open={editOpen}
        onOpenChange={(open) => { setEditOpen(open); setResidenceChanged(false) }}
        modalProps={{ destroyOnClose: true }}
        initialValues={{ ...player, residenceRegion: player.residenceProvince ? [player.residenceProvince, player.residenceCity].filter(Boolean) : undefined }}
        onFinish={handleEdit}
      >
        <ProFormText name="realName" label="姓名" rules={[{ required: true }]} />
        <ProFormText name="nationality" label="国籍" />
        <ProFormDigit name="height" label="身高(cm)" min={0} max={300} fieldProps={{ precision: 0 }} />
        <ProFormDigit name="weight" label="体重(kg)" min={0} max={300} fieldProps={{ precision: 0 }} />
        <ProFormText name="preferredFoot" label="惯用脚" />
        <ProFormCascader name="residenceRegion" label="常住地" fieldProps={{
          options: provinces.map((p) => ({ label: p, value: p, children: citiesByProvince[p]?.map((c) => ({ label: c, value: c })) })),
          allowClear: true,
          onChange: () => setResidenceChanged(true),
        }} />
        <ProFormText name="latestTeam" label="最近所在球队" />
        <Form.Item name="proHighlights" label="职业高光"><HighlightList /></Form.Item>
        <Form.Item name="amateurHighlights" label="业余高光"><HighlightList /></Form.Item>
        <Form.Item name="campusHighlights" label="校园高光"><HighlightList /></Form.Item>
      </ModalForm>
    </Space>
  )
}
