import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Avatar } from '@nutui/nutui-react-taro'
import { IconMessage, IconBriefcase, IconStarFill, IconEdit, IconUpload } from '@/components/icons/tifo-icons'
import { useAuthStore } from '@/stores/auth'
import { useShallow } from 'zustand/react/shallow'
import { UserType, USER_TYPE_LABELS, USER_TYPE_TO_ROLE } from '@/types'
import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import type { PlayerProfile } from '@/types'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import AvatarPicker from './avatar-picker'
import AvatarSetupPopup from './avatar-setup-popup'
import type { AvatarSelection } from './use-profile-avatar'

type Props = {
  profile: PlayerProfile | null
  isVerified: boolean
  applicationsUnread?: number
  onRoleSwitch: () => void
  onEditNickname: () => void
  onAvatarSelect: (selection: AvatarSelection) => Promise<boolean>
  isSavingAvatar: boolean
}

export default function ProfileHeader({ profile, isVerified, applicationsUnread = 0, onRoleSwitch, onEditNickname, onAvatarSelect, isSavingAvatar }: Props) {
  const [showAvatarOptions, setShowAvatarOptions] = useState(false)
  const openAvatarOptions = () => setShowAvatarOptions(true)
  const { token, nickname, avatarUrl, userType, isGuest, phone } = useAuthStore(
    useShallow((s) => ({
      token: s.token,
      nickname: s.nickname,
      avatarUrl: s.avatarUrl,
      userType: s.userType,
      isGuest: s.isGuest,
      phone: s.phone,
    })),
  )
  const displayName = isGuest ? '游客' : nickname || phone || '用户'
  const profileScore = profile?.profileScore ?? 0
  const isProfileComplete = profileScore >= 100

  const headerClass = userType === UserType.Team
    ? 'profile-header profile-header--team'
    : 'profile-header'

  return (
    <View className={headerClass}>
      <View className="profile-header__info">
        {!isGuest && token ? (
          <VerifiedAvatar isVerified={isVerified} role={USER_TYPE_TO_ROLE[userType] ?? undefined} size={60}>
            <AvatarPicker
              className="profile-header__avatar-btn"
              label="更换头像"
              onOpen={openAvatarOptions}
              onSelect={onAvatarSelect}
              disabled={isSavingAvatar}
            >
              {avatarUrl
                ? <Avatar size="large" src={resolveFileUrl(avatarUrl)} />
                : <Avatar size="large" background={getAvatarColor(displayName)}>
                    {getAvatarInitial(displayName)}
                  </Avatar>}
              <Text className="profile-header__avatar-label">更换</Text>
            </AvatarPicker>
          </VerifiedAvatar>
        ) : (
          <View className="profile-header__avatar">
            <Avatar size="large" background={getAvatarColor(displayName)}>
              {getAvatarInitial(displayName)}
            </Avatar>
          </View>
        )}
        <View>
          <View className="profile-header__name-row" onClick={!isGuest ? onEditNickname : undefined}>
            <Text className="profile-header__name">{displayName}</Text>
            {!isGuest && <IconEdit size={14} color="var(--tifo-color-surface-cream)" />}
          </View>
          {isGuest && (
            <Text className="profile-header__score">登录后查看完整功能</Text>
          )}
          {userType === UserType.Player && !isGuest && (
            <Text
              className="profile-header__score"
              onClick={() => Taro.navigateTo({ url: '/pages/profile/player/edit/onboarding/onboarding' })}
            >
              {isProfileComplete ? `档案评分${profileScore}分，已完善 >` : `档案评分${profileScore}分，继续完善 >`}
            </Text>
          )}
        </View>
      </View>

      {!isGuest && token && (
        <AvatarPicker className="profile-header__avatar-hint" onOpen={openAvatarOptions} onSelect={onAvatarSelect} disabled={isSavingAvatar}>
          <IconUpload size={16} color="var(--tifo-color-surface-cream)" />
          <Text>上传真实头像更容易得到关注</Text>
        </AvatarPicker>
      )}

      {!isGuest && token && showAvatarOptions && (
        <AvatarSetupPopup
          editing
          saving={isSavingAvatar}
          onSelect={async (selection) => {
            if (await onAvatarSelect(selection)) setShowAvatarOptions(false)
          }}
          onSkip={() => setShowAvatarOptions(false)}
        />
      )}

      {/* Role switch / identity entry — available to any logged-in user so a
          zero-identity user can open the popup to create a player/team identity. */}
      {!isGuest && token && (
        <View className="profile-header__role-btn" onClick={onRoleSwitch}>
          切换/创建角色
          {(userType === UserType.Player || userType === UserType.Team || userType === UserType.Agent) && (
            <Text className="profile-header__role-label">
              {USER_TYPE_LABELS[userType]}
            </Text>
          )}
        </View>
      )}

      {/* Shortcuts */}
      {!isGuest && (
        <View className="profile-header__shortcuts">
          <View className="profile-header__shortcut-item"
            onClick={() => Taro.navigateTo({ url: '/pages/chat/list/list' })}>
            <IconMessage size={24} color="var(--tifo-color-surface-cream)" />
            <Text>消息</Text>
          </View>
          <View className="profile-header__shortcut-item"
            onClick={() => Taro.navigateTo({ url: '/pages/profile/applications/applications' })}>
            <View className="profile-header__shortcut-icon">
              <IconBriefcase size={24} color="var(--tifo-color-surface-cream)" />
              {applicationsUnread > 0 && (
                <Text className="profile-header__shortcut-badge">
                  {applicationsUnread > 99 ? '99+' : applicationsUnread}
                </Text>
              )}
            </View>
            <Text>我的投递</Text>
          </View>
          <View className="profile-header__shortcut-item"
            onClick={() => Taro.navigateTo({ url: '/pages/profile/favorites/favorites' })}>
            <IconStarFill size={24} color="var(--tifo-color-surface-cream)" />
            <Text>收藏</Text>
          </View>
        </View>
      )}
    </View>
  )
}
