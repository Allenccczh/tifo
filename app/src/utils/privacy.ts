import Taro from '@tarojs/taro'

// 微信小程序「用户隐私保护指引」相关接口的极简封装。
// 仅在 weapp 平台、且对应接口存在时生效；H5 等其他端优雅降级为 no-op。

export type PrivacyResolve = (res: { event: 'agree' | 'disagree'; buttonId?: string }) => void
type NeedAuthListener = (resolve: PrivacyResolve, eventInfo: { referrer: string }) => void

const isWeapp = process.env.TARO_ENV === 'weapp'

// 「同意」原生 button 的 id，必须与 resolve({ buttonId }) 保持一致——
// 微信据此校验授权确实来自真实的 agreePrivacyAuthorization 按钮。
export const PRIVACY_AGREE_BUTTON_ID = 'privacy-agree-btn'

// Taro 在 weapp 端会代理同名 wx.* 接口；这里收窄类型，避免散落的 any 断言。
const api = Taro as unknown as {
  onNeedPrivacyAuthorization?: (listener: NeedAuthListener) => void
  openPrivacyContract?: (opts?: { success?: () => void; fail?: (e: unknown) => void }) => void
}

export function supportsPrivacyCheck(): boolean {
  return isWeapp && typeof api.onNeedPrivacyAuthorization === 'function'
}

// 注册「需要用户授权隐私协议」监听。任一受保护接口（getPhoneNumber、chooseImage 等）
// 在用户尚未同意前被调用时触发，由调用方弹出授权 UI 并在用户操作后回调 resolve。
export function onNeedPrivacyAuthorization(listener: NeedAuthListener): void {
  if (supportsPrivacyCheck()) api.onNeedPrivacyAuthorization!(listener)
}

// 打开微信后台配置的《用户隐私保护指引》官方页面。
export function openPrivacyContract(): void {
  if (isWeapp && typeof api.openPrivacyContract === 'function') {
    api.openPrivacyContract({
      fail: () => Taro.showToast({ title: '打开隐私保护指引失败', icon: 'none' }),
    })
  }
}
