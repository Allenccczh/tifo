import type { ReactNode } from 'react'
import { Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import type { AvatarSelection } from './use-profile-avatar'

type Props = {
  children: ReactNode
  className: string
  disabled: boolean
  label?: string
  album?: boolean
  onOpen?: () => void
  onSelect: (selection: AvatarSelection) => void
}

export default function AvatarPicker({ children, className, disabled, label, album, onOpen, onSelect }: Props) {
  const isWeapp = process.env.TARO_ENV === 'weapp'
  const useWechatAvatar = isWeapp && !album && !onOpen

  const chooseLocalImage = async () => {
    const epoch = getAuthSessionEpoch()
    const path = isWeapp
      ? await Taro.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['original'], sourceType: ['album'] })
        .then((image) => image.tempFiles[0]?.tempFilePath, () => undefined)
      : await Taro.chooseImage({ count: 1, sizeType: ['compressed'], sourceType: ['album', 'camera'] })
        .then((image) => image.tempFilePaths[0], () => undefined)
    if (path && epoch === getAuthSessionEpoch()) onSelect({ path, resize: isWeapp })
  }

  return (
    <Button
      aria-label={label}
      className={`profile-avatar-picker ${className}`}
      disabled={disabled || undefined}
      hoverClass="none"
      openType={useWechatAvatar ? 'chooseAvatar' : undefined}
      onChooseAvatar={useWechatAvatar ? (event) => {
        const path = event.detail.avatarUrl
        if (path) onSelect({ path })
      } : undefined}
      onClick={useWechatAvatar ? undefined : (isWeapp && onOpen) || chooseLocalImage}
    >
      {children}
    </Button>
  )
}
