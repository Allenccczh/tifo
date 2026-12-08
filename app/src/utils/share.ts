import Taro from '@tarojs/taro'

const ALBUM_SCOPE = 'scope.writePhotosAlbum'

/**
 * 确保已获得相册写入授权（仅微信小程序需要）。
 * - 已授权：直接返回 true
 * - 已被拒绝：引导用户前往设置页开启，返回最终是否已授权
 * - 尚未询问：发起授权弹窗，被拒后引导去设置页
 * 非小程序环境（无 getSetting）直接返回 true。
 */
export async function ensureAlbumScope(): Promise<boolean> {
  if (typeof Taro.getSetting !== 'function') return true
  const { authSetting } = await Taro.getSetting()
  const granted = authSetting?.[ALBUM_SCOPE]
  if (granted === true) return true
  if (granted === false) return openAlbumSetting()
  try {
    await Taro.authorize({ scope: ALBUM_SCOPE })
    return true
  } catch {
    return openAlbumSetting()
  }
}

async function openAlbumSetting(): Promise<boolean> {
  const res = await Taro.showModal({
    title: '需要相册权限',
    content: '保存状态图需要访问相册，请在设置中开启「添加到相册」权限',
    confirmText: '去设置',
    cancelText: '取消',
  })
  if (!res.confirm) return false
  const opened = await Taro.openSetting()
  return opened.authSetting?.[ALBUM_SCOPE] === true
}

/** 判断异常是否为用户主动取消（取消分享/取消保存），用于静默处理而不弹错误提示。 */
export function isUserCancel(err: unknown): boolean {
  const msg = (err as { errMsg?: string } | null)?.errMsg ?? ''
  return /cancel/i.test(msg)
}
