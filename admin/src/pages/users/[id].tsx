import { HighlightItems } from '@/components/highlight-list'
import ImagePreviewList from '@/components/image-preview-list/image-preview-list'
import RoleVerificationSwitch from '@/components/role-verification-switch'
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ProDescriptions, ProForm, ProFormText, ProFormSelect, ProFormSwitch } from '@ant-design/pro-components'
import { Avatar, Button, Card, Collapse, Image, Popconfirm, Space, Spin, Tag, message } from 'antd'
import { getUserDetail, editUser, grantRole, revokeRole } from '@/services/user'
import { ROLE_LABELS, type Role } from '@/types/user'
import { USER_TYPE_MAP, AUDIT_STATUS_MAP, AUDIT_STATUS_COLOR, formatCareer } from '@/utils/constants'

const renderDash = (v: unknown) => (v == null || v === '' ? '-' : (v as string))

const renderJson = (v: unknown) => {
  if (v == null) return '-'
  if (Array.isArray(v)) return v.length ? v.join('、') : '-'
  if (typeof v === 'object') return <pre style={{ margin: 0, fontSize: 12 }}>{JSON.stringify(v, null, 2)}</pre>
  return String(v)
}

const fmtDateTime = (v?: string | null) =>
  v ? new Date(v).toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-') : '-'

const COLUMNS = { xs: 1, sm: 2, md: 3, lg: 3, xl: 3, xxl: 4 } as const

interface FullUser {
  id: number
  openid: string
  unionid: string | null
  phone: string | null
  nickname: string | null
  avatarUrl: string | null
  userType: number
  roles?: Role[]
  isActive: boolean
  createdAt: string
  updatedAt: string
  playerProfile?: Record<string, any> | null
  teamProfile?: Record<string, any> | null
}

const ROLE_COLORS: Record<Role, string> = {
  player: 'blue',
  team: 'green',
  agent: 'purple',
  admin: 'red',
}

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<FullUser | null>(null)
  const [roles, setRoles] = useState<Role[]>([])

  useEffect(() => {
    if (!id) return
    getUserDetail(Number(id))
      .then((u) => {
        const full = u as unknown as FullUser
        setUser(full)
        setRoles(full.roles ?? [])
      })
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  if (!user) return <div>用户不存在</div>

  const isAdmin = roles.includes('admin')

  const handleGrantAdmin = async () => {
    try {
      const res = await grantRole(Number(id), 'admin')
      setRoles(res.roles as Role[])
      message.success('已授予管理员，下次登录生效')
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const handleRevokeAdmin = async () => {
    try {
      const res = await revokeRole(Number(id), 'admin')
      setRoles(res.roles as Role[])
      message.success('已撤销管理员，下次登录生效')
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const p = user.playerProfile
  const t = user.teamProfile

  const handleSave = async (values: any) => {
    try {
      const { nickname, userType, isActive } = values
      await editUser(Number(id), { nickname, userType, isActive })
      message.success('保存成功')
      navigate('/users')
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const accountSection = (
    <ProDescriptions column={COLUMNS} size="small" bordered>
      <ProDescriptions.Item label="头像">
        {user.avatarUrl ? <Avatar src={user.avatarUrl} size={40} /> : '-'}
      </ProDescriptions.Item>
      <ProDescriptions.Item label="用户 ID">{user.id}</ProDescriptions.Item>
      <ProDescriptions.Item label="openid">{renderDash(user.openid)}</ProDescriptions.Item>
      <ProDescriptions.Item label="unionid">{renderDash(user.unionid)}</ProDescriptions.Item>
      <ProDescriptions.Item label="注册时间">{fmtDateTime(user.createdAt)}</ProDescriptions.Item>
      <ProDescriptions.Item label="更新时间">{fmtDateTime(user.updatedAt)}</ProDescriptions.Item>
    </ProDescriptions>
  )

  const playerSection = p && (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <ProDescriptions title="基本资料" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="资料 ID">{p.id}</ProDescriptions.Item>
        <ProDescriptions.Item label="姓名">{p.realName}</ProDescriptions.Item>
        <ProDescriptions.Item label="身份证号">{renderDash(p.idNumber)}</ProDescriptions.Item>
        <ProDescriptions.Item label="性别">{p.gender === 1 ? '男' : p.gender === 2 ? '女' : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="出生日期">{renderDash(p.birthDate?.slice(0, 10))}</ProDescriptions.Item>
        <ProDescriptions.Item label="国籍">{renderDash(p.nationality)}</ProDescriptions.Item>
        <ProDescriptions.Item label="身高">{p.height ? `${p.height}cm` : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="体重">{p.weight ? `${p.weight}kg` : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="惯用脚">{renderDash(p.preferredFoot)}</ProDescriptions.Item>
        <ProDescriptions.Item label="审核状态">
          <Tag color={AUDIT_STATUS_COLOR[p.auditStatus]}>{AUDIT_STATUS_MAP[p.auditStatus]}</Tag>
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="户籍 / 居住" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="户籍省">{renderDash(p.hukouProvince)}</ProDescriptions.Item>
        <ProDescriptions.Item label="户籍市">{renderDash(p.hukouCity)}</ProDescriptions.Item>
        <ProDescriptions.Item label="户籍区/县">{renderDash(p.hukouDistrict)}</ProDescriptions.Item>
        <ProDescriptions.Item label="户籍街道">{renderDash(p.hukouStreet)}</ProDescriptions.Item>
        <ProDescriptions.Item label="常住地">{renderDash(p.residenceLocation)}</ProDescriptions.Item>
        <ProDescriptions.Item label="当前活动地点">{renderJson(p.currentLocations)}</ProDescriptions.Item>
        <ProDescriptions.Item label="社保">{renderDash(p.socialInsurance)}</ProDescriptions.Item>
        <ProDescriptions.Item label="社保所在地">{renderDash(p.insuranceLocation)}</ProDescriptions.Item>
        <ProDescriptions.Item label="名下房产地点">{renderJson(p.propertyLocations)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="教育 / 职业" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="学历状态">{renderDash(p.educationStatus)}</ProDescriptions.Item>
        <ProDescriptions.Item label="学历详情">{renderDash(p.educationDetail)}</ProDescriptions.Item>
        <ProDescriptions.Item label="职业状态">{renderDash(p.careerStatus)}</ProDescriptions.Item>
        <ProDescriptions.Item label="上份合同到期">{renderDash(p.lastContractEnd?.slice(0, 10))}</ProDescriptions.Item>
        <ProDescriptions.Item label="去年是否出战">{p.playedLastYear === true ? '是' : p.playedLastYear === false ? '否' : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="最近所在球队">{renderDash(p.latestTeam)}</ProDescriptions.Item>
        <ProDescriptions.Item label="合同证明">
          {p.contractProofUrl ? <Image src={p.contractProofUrl} width={120} /> : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="比赛 / 经历" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="参赛类型">{renderJson(p.matchTypes)}</ProDescriptions.Item>
        <ProDescriptions.Item label="可参与赛事类型">{renderJson(p.availabilityTypes)}</ProDescriptions.Item>
        <ProDescriptions.Item label="国家队经历">{renderJson(p.nationalTeamExp)}</ProDescriptions.Item>
        <ProDescriptions.Item label="职业联赛">{renderJson(p.proLeagues)}</ProDescriptions.Item>
        <ProDescriptions.Item label="职业经历" span={3}>
          {Array.isArray(p.careers) && p.careers.length
            ? <div>{p.careers.map((c: any) => <div key={c.id}>{formatCareer(c)}</div>)}</div>
            : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="高光 / 联系方式" column={1} size="small" bordered>
        <ProDescriptions.Item label="职业高光">{<HighlightItems value={p.proHighlights} />}</ProDescriptions.Item>
        <ProDescriptions.Item label="业余高光">{<HighlightItems value={p.amateurHighlights} />}</ProDescriptions.Item>
        <ProDescriptions.Item label="校园高光">{<HighlightItems value={p.campusHighlights} />}</ProDescriptions.Item>
        <ProDescriptions.Item label="社交二维码">
          {p.socialQrUrl ? <Image src={p.socialQrUrl} width={100} /> : '-'}
        </ProDescriptions.Item>
        {p.rejectReason && (
          <ProDescriptions.Item label="驳回原因">{p.rejectReason}</ProDescriptions.Item>
        )}
      </ProDescriptions>
    </Space>
  )

  const teamSection = t && (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <ProDescriptions title="基本资料" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="资料 ID">{t.id}</ProDescriptions.Item>
        <ProDescriptions.Item label="队徽">
          {t.logoUrl ? <Image src={t.logoUrl} width={64} height={64} style={{ objectFit: 'cover' }} /> : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="球队名">{t.teamName}</ProDescriptions.Item>
        <ProDescriptions.Item label="简称">{renderDash(t.teamShortName)}</ProDescriptions.Item>
        <ProDescriptions.Item label="曾用名">{renderJson(t.formerNames)}</ProDescriptions.Item>
        <ProDescriptions.Item label="成立年份">{renderDash(t.foundedYear)}</ProDescriptions.Item>
        <ProDescriptions.Item label="主场">{renderDash(t.homeStadium)}</ProDescriptions.Item>
        <ProDescriptions.Item label="审核状态">
          <Tag color={AUDIT_STATUS_COLOR[t.auditStatus]}>{AUDIT_STATUS_MAP[t.auditStatus]}</Tag>
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="所在地" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="省份">{renderDash(t.locationProvince)}</ProDescriptions.Item>
        <ProDescriptions.Item label="城市">{renderDash(t.locationCity)}</ProDescriptions.Item>
        <ProDescriptions.Item label="区/县">{renderDash(t.locationDistrict)}</ProDescriptions.Item>
        <ProDescriptions.Item label="街道">{renderDash(t.locationStreet)}</ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="注册 / 参赛" column={COLUMNS} size="small" bordered>
        <ProDescriptions.Item label="注册类型">{renderJson(t.registrationTypes)}</ProDescriptions.Item>
        <ProDescriptions.Item label="参赛地点">
          {renderDash([t.competitionLocationProvince, t.competitionLocationCity].filter(Boolean).join(' '))}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="赛事名称">{renderDash(t.competitionName)}</ProDescriptions.Item>
        <ProDescriptions.Item label="有商业主体">{t.hasBusinessEntity === true ? '是' : t.hasBusinessEntity === false ? '否' : '-'}</ProDescriptions.Item>
        <ProDescriptions.Item label="营业执照">
          {t.businessLicenseUrl ? <Image src={t.businessLicenseUrl} width={120} /> : '-'}
        </ProDescriptions.Item>
      </ProDescriptions>

      <ProDescriptions title="简介 / 媒体" column={1} size="small" bordered>
        <ProDescriptions.Item label="球队简介">{renderDash(t.description)}</ProDescriptions.Item>
        <ProDescriptions.Item label="社交二维码">
          {t.socialQrUrl ? <Image src={t.socialQrUrl} width={100} /> : '-'}
        </ProDescriptions.Item>
        <ProDescriptions.Item label="相册"><ImagePreviewList urls={t.galleryUrls} /></ProDescriptions.Item>
        <ProDescriptions.Item label="奖杯墙"><ImagePreviewList urls={t.trophyWallUrls} /></ProDescriptions.Item>
        {t.rejectReason && (
          <ProDescriptions.Item label="驳回原因">{t.rejectReason}</ProDescriptions.Item>
        )}
      </ProDescriptions>
    </Space>
  )

  const collapseItems = [
    { key: 'account', label: '账号信息', children: accountSection },
    ...(p ? [{ key: 'player', label: '球员资料', children: playerSection }] : []),
    ...(t ? [{ key: 't', label: '球队资料', children: teamSection }] : []),
  ]

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Card title="身份管理" size="small">
        <Space wrap>
          <span>持有身份：</span>
          {roles.length ? (
            roles.map((role) => (
              <Tag key={role} color={ROLE_COLORS[role]}>{ROLE_LABELS[role]}</Tag>
            ))
          ) : (
            <Tag>无</Tag>
          )}
          {isAdmin ? (
            <Popconfirm title="确认撤销该用户的管理员身份？" onConfirm={handleRevokeAdmin}>
              <Button danger size="small">撤销管理员</Button>
            </Popconfirm>
          ) : (
            <Popconfirm title="确认授予该用户管理员身份？" onConfirm={handleGrantAdmin}>
              <Button type="primary" size="small">授予管理员</Button>
            </Popconfirm>
          )}
        </Space>
      </Card>

      <Card title="编辑用户" size="small">
        <ProForm
          layout="horizontal"
          initialValues={user}
          onFinish={handleSave}
          submitter={{
            searchConfig: { submitText: '保存', resetText: '取消' },
            onReset: () => navigate('/users'),
          }}
        >
          <ProFormText name="phone" label="手机号" disabled />
          <ProFormText name="nickname" label="昵称" />
          <ProFormSelect
            name="userType"
            label="角色"
            options={Object.entries(USER_TYPE_MAP).map(([value, label]) => ({ value: Number(value), label }))}
          />
          <ProFormSwitch name="isActive" label="启用" />
        </ProForm>
      </Card>

      {(p || t) && (
        <Card title="V 字认证" size="small">
          <Space direction="vertical" size="middle">
            {p && (
              <Space>
                <span>球员认证</span>
                <Tag color={p.isVerified ? 'green' : 'default'}>{p.isVerified ? '已授予 V' : '未授予 V'}</Tag>
                <Tag color={p.identityVerifiedAt ? 'blue' : 'default'}>
                  {p.identityVerifiedAt ? `实名通过 ${fmtDateTime(p.identityVerifiedAt)}` : '未实名认证'}
                </Tag>
              </Space>
            )}
            {t && (
              <Space>
                <span>球队认证</span>
                <RoleVerificationSwitch
                  key={t.id}
                  userId={user.id}
                  checked={t.isVerified === true}
                  onChange={(isVerified) => setUser((current) => current?.id === user.id && current.teamProfile?.id === t.id
                    ? { ...current, teamProfile: { ...current.teamProfile, isVerified } }
                    : current)}
                />
              </Space>
            )}
          </Space>
        </Card>
      )}

      <Collapse items={collapseItems} defaultActiveKey={['account']} />
    </Space>
  )
}
