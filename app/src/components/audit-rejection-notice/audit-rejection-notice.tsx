import { View, Text } from '@tarojs/components'
import './audit-rejection-notice.scss'

interface AuditRejectionNoticeProps {
  auditStatus?: number
  rejectReason?: string | null
}

export default function AuditRejectionNotice({ auditStatus, rejectReason }: AuditRejectionNoticeProps) {
  if (auditStatus !== 2 || !rejectReason?.trim()) return null

  return (
    <View className="audit-rejection-notice">
      <Text className="audit-rejection-notice__title">资料审核未通过</Text>
      <Text className="audit-rejection-notice__reason">驳回原因：{rejectReason}</Text>
      <Text className="audit-rejection-notice__hint">请修改资料后重新提交审核</Text>
    </View>
  )
}
