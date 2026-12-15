import Taro, { useLoad } from '@tarojs/taro'
import AuditSubmittedView from '@/components/audit-submitted-view/audit-submitted-view'

export default function TeamResultPage() {
  useLoad((query) => {
    if (query.from === 'profile') return
    Taro.removeStorageSync('teamDraft')
  })

  return <AuditSubmittedView kind="team" />
}
