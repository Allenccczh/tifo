import { useState, useCallback } from 'react'
import { formatRegion } from '@/utils/region'
import { View } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Cell, Button, TextArea } from '@nutui/nutui-react-taro'
import { getAdminPlayerDetail, getAdminTeamDetail, auditPlayer, auditTeam } from '@/services/admin.service'
import { getRegistrationSubjects } from '@/utils/helpers'
import { adminAuditLabel } from '@/utils/labels'
import type { PlayerProfile, TeamProfile, AuditedProfile } from '@/types'

export default function AdminReviewPage() {
  const [type, setType] = useState<'player' | 'team'>('player')
  const [data, setData] = useState<AuditedProfile<PlayerProfile | TeamProfile> | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectInput, setShowRejectInput] = useState(false)

  useLoad(async (options) => {
    const t = options.type as 'player' | 'team'
    const id = Number(options.id)
    setType(t)
    const profile = t === 'player' ? await getAdminPlayerDetail(id) : await getAdminTeamDetail(id)
    setData(profile)
  })

  const handleApprove = useCallback(async () => {
    if (!data) return
    const fn = type === 'player' ? auditPlayer : auditTeam
    await fn(data.id, { action: 'approve' })
    Taro.showToast({ title: '已通过', icon: 'success' })
    Taro.navigateBack()
  }, [data, type])

  const handleReject = useCallback(async () => {
    if (!data || !rejectReason.trim()) {
      Taro.showToast({ title: '请填写驳回原因', icon: 'none' })
      return
    }
    const auditFn = type === 'player' ? auditPlayer : auditTeam
    await auditFn(data.id, { action: 'reject', reason: rejectReason })
    Taro.showToast({ title: '已驳回', icon: 'success' })
    Taro.navigateBack()
  }, [data, type, rejectReason])

  if (!data) return null

  const isPlayer = type === 'player'
  const p = data as PlayerProfile
  const t = data as TeamProfile

  return (
    <View className="page-container">
      {isPlayer ? (
        <>
          <Cell title="姓名" description={p.realName} />
          <Cell title="国籍" description={p.nationality} />
          <Cell title="出生日期" description={p.birthDate?.substring(0, 10)} />
          <Cell title="身高/体重" description={`${p.height}cm / ${p.weight}kg`} />
          <Cell title="惯用脚" description={p.preferredFoot} />
          <Cell title="户籍" description={[p.hukouProvince, p.hukouCity].filter(Boolean).join(' ')} />
          <Cell title="职业状态" description={p.careerStatus ?? '-'} />
          <Cell title="场上位置" description={(p.positions ?? []).map((x) => x.position.name).join(', ')} />
          <Cell title="身份证号" description={p.idNumber ?? '(加密)'} />
        </>
      ) : (
        <>
          <Cell title="球队名称" description={t.teamName} />
          <Cell title="简称" description={t.teamShortName ?? '-'} />
          <Cell title="所在地" description={formatRegion(t, true)} />
          <Cell title="注册主体" description={getRegistrationSubjects(t).join(', ') || '-'} />
        </>
      )}

      <Cell title="审核状态" description={adminAuditLabel(data) ?? '未知'} />
      {data.rejectReason && <Cell title="驳回原因" description={data.rejectReason} />}

      <View style={{ padding: '16px', display: 'flex', gap: '8px', flexDirection: 'column' }}>
        <Button type="primary" block onClick={handleApprove}>{data.auditStatus === 3 ? '通过并上架' : '通过'}</Button>
        {(data.auditStatus === 0 || data.auditStatus === 1 || (data.auditStatus === 3 && data.takedownReviewPending)) && (
          <Button block onClick={() => setShowRejectInput((v) => !v)}>驳回</Button>
        )}
        {showRejectInput && (
          <>
            <TextArea
              value={rejectReason}
              placeholder="请输入驳回原因"
              onChange={setRejectReason}
              maxLength={200}
            />
            <Button type="danger" block onClick={handleReject}>确认驳回</Button>
          </>
        )}
      </View>
    </View>
  )
}
