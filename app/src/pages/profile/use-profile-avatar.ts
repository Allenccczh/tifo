import { useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { updateProfile } from '@/services/auth.service'
import { uploadFile } from '@/services/file.service'
import { authStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { getCanvasNode, getCardImagePath } from '@/utils/canvas'

const MAX_AVATAR_EDGE = 1024
export const AVATAR_RESIZE_CANVAS_ID = 'profile-avatar-resize'

export type AvatarSelection = { path: string; resize?: boolean }

async function resizeAlbumAvatar(path: string, { width, height, type }: { width: number; height: number; type: string }) {
  if (type === 'jpeg' || type === 'jpg') {
    const result = await Taro.compressImage({
      src: path,
      quality: 90,
      ...(width >= height ? { compressedWidth: MAX_AVATAR_EDGE } : { compressedHeight: MAX_AVATAR_EDGE }),
    }).catch(() => undefined)
    if (result?.tempFilePath) return result.tempFilePath
  }

  // WeChat's native iOS compressor only accepts JPG. The page canvas can resize PNGs and preserve transparency.
  const canvas = await getCanvasNode(AVATAR_RESIZE_CANVAS_ID)
  const image = canvas.createImage()
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = reject
    image.src = path
  })
  const imageWidth = image.width || width
  const imageHeight = image.height || height
  const scale = Math.min(1, MAX_AVATAR_EDGE / Math.max(imageWidth, imageHeight))
  canvas.width = Math.max(1, Math.round(imageWidth * scale))
  canvas.height = Math.max(1, Math.round(imageHeight * scale))
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  return getCardImagePath(AVATAR_RESIZE_CANVAS_ID)
}

export function useProfileAvatar() {
  const saving = useRef(false)
  const [isSavingAvatar, setIsSavingAvatar] = useState(false)

  const saveAvatar = async ({ path, resize }: AvatarSelection, onlyIfMissing = false) => {
    const { token, isGuest, avatarUrl } = authStore.getState()
    if (saving.current || !token || isGuest || (onlyIfMissing && avatarUrl)) return false

    const epoch = getAuthSessionEpoch()
    const isCurrent = () => epoch === getAuthSessionEpoch()
    saving.current = true
    setIsSavingAvatar(true)
    try {
      if (resize) {
        const info = await Taro.getImageInfo({ src: path })
        if (!isCurrent()) return false
        if (Math.max(info.width, info.height) > MAX_AVATAR_EDGE) path = await resizeAlbumAvatar(path, info)
        if (!isCurrent() || (onlyIfMissing && authStore.getState().avatarUrl)) return false
      }
      const uploadedUrl = await uploadFile(path, 'avatar')
      if (!isCurrent() || (onlyIfMissing && authStore.getState().avatarUrl)) return false
      const saved = await updateProfile({ avatarUrl: uploadedUrl })
      if (!isCurrent()) return false
      authStore.getState().setAuth({ avatarUrl: saved.avatarUrl ?? uploadedUrl })
      Taro.showToast({ title: '头像已更新', icon: 'success' })
      return true
    } catch {
      if (isCurrent()) Taro.showToast({ title: '头像保存失败，请重试', icon: 'none' })
      return false
    } finally {
      saving.current = false
      setIsSavingAvatar(false)
    }
  }

  return { isSavingAvatar, saveAvatar }
}
