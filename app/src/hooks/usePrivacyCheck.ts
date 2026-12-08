import { useEffect, useRef, useState } from 'react'
import { onNeedPrivacyAuthorization, supportsPrivacyCheck, PRIVACY_AGREE_BUTTON_ID, type PrivacyResolve } from '@/utils/privacy'

// 管理微信隐私授权弹窗的状态：注册一次全局监听，受保护接口触发时弹窗，
// 用户「同意 / 暂不同意」后回调微信的 resolve 以决定是否放行原接口。
export function usePrivacyCheck() {
  const [visible, setVisible] = useState(false)
  const resolveRef = useRef<PrivacyResolve | null>(null)

  useEffect(() => {
    if (!supportsPrivacyCheck()) return
    onNeedPrivacyAuthorization((resolve) => {
      resolveRef.current = resolve
      setVisible(true)
    })
  }, [])

  const settle = (event: 'agree' | 'disagree') => {
    resolveRef.current?.({ event, buttonId: event === 'agree' ? PRIVACY_AGREE_BUTTON_ID : undefined })
    resolveRef.current = null
    setVisible(false)
  }

  return {
    visible,
    agree: () => settle('agree'),
    disagree: () => settle('disagree'),
  }
}
