import { View, Image } from '@tarojs/components'
import type { ReactNode } from 'react'
import type { Role } from '@/types'
import verifiedIcon from '@/assets/icons/avatar-verified-v.png'
import teamVerifiedIcon from '@/assets/icons/avatar-verified-team-v.png'
import './verified-avatar.scss'

type Props = {
  children: ReactNode
  isVerified?: boolean
  role?: Role
  size: number
}

export default function VerifiedAvatar({ children, isVerified, role, size }: Props) {
  const badgeSize = `${Math.round(size * 0.3)}px`
  return (
    <View className="verified-avatar">
      {children}
      {isVerified === true && (
        <Image className="verified-avatar__badge" src={role === 'team' || role === 'agent' ? teamVerifiedIcon : verifiedIcon} mode="aspectFit" style={{ width: badgeSize, height: badgeSize }} />
      )}
    </View>
  )
}
