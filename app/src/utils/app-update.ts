import Taro from '@tarojs/taro'

let registered = false
export function registerAppUpdate() {
  if (process.env.TARO_ENV !== 'weapp' || registered || typeof Taro.getUpdateManager !== 'function') return
  registered = true
  const manager = Taro.getUpdateManager()
  let prompting = false
  manager.onCheckForUpdate(() => {})
  manager.onUpdateReady(() => {
    if (prompting) return
    prompting = true
    void Taro.showModal({ title: '更新提示', content: '新版本已准备好，请更新后继续使用', confirmText: '立即更新', showCancel: false })
      .then(({ confirm }) => { if (confirm) manager.applyUpdate() })
      .catch(() => {})
      .finally(() => { prompting = false })
  })
  manager.onUpdateFailed(() => {
    void Taro.showModal({ title: '更新失败', content: '请关闭小程序后重新打开以重试更新', showCancel: false }).catch(() => {})
  })
}
