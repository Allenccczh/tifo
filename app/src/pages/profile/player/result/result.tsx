import Taro, { useLoad } from '@tarojs/taro'
import AuditSubmittedView from '@/components/audit-submitted-view/audit-submitted-view'

export default function PlayerResultPage() {
  useLoad(() => {
    Taro.removeStorageSync('playerDraft')
    Taro.removeStorageSync('playerStep')
  })

  return <AuditSubmittedView kind="player" />
}
