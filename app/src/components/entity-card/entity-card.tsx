import { View } from '@tarojs/components'
import { Tag, Avatar, Space } from '@nutui/nutui-react-taro'
import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import type { ReactNode } from 'react'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import './entity-card.scss'

type EntityCardProps = {
  /** 'team' | 'player' — controls accent stripe color */
  domain: 'team' | 'player'
  name: string
  desc?: string
  badge?: ReactNode
  tags?: { label: string; type?: 'info' | 'primary' | 'success' | 'warning' | 'default'; plain?: boolean }[]
  avatarUrl?: string
  avatarName: string
  isVerified?: boolean
  footerLabel?: string
  activityLabel?: string
  location?: string
  onClick?: () => void
}

export default function EntityCard({
  domain, name, desc, badge, tags, avatarUrl, avatarName, isVerified, footerLabel, activityLabel, location, onClick,
}: EntityCardProps) {
  return (
    <View className={`entity-card entity-card--${domain}`} onClick={onClick}>
      <View className='entity-card__header'>
        <View className='entity-card__name'>{name}</View>
        {desc && <View className='entity-card__desc'>{desc}</View>}
        {badge && <View className='entity-card__badge'>{badge}</View>}
      </View>

      {tags && tags.length > 0 && (
        <View className='entity-card__tags'>
          <Space wrap>
            {tags.map((t) => (
              <Tag key={t.label} type={t.type ?? 'info'} plain={t.plain}>{t.label}</Tag>
            ))}
          </Space>
        </View>
      )}

      <View className={`entity-card__footer${activityLabel ? ' entity-card__footer--active' : ''}`}>
        <View className='entity-card__avatar-row'>
          <VerifiedAvatar isVerified={isVerified} role={domain} size={32}>
            {avatarUrl
              ? <Avatar size='small' src={resolveFileUrl(avatarUrl)} />
              : <Avatar size='small' background={getAvatarColor(avatarName)}>{getAvatarInitial(avatarName)}</Avatar>
            }
          </VerifiedAvatar>
          <View className='entity-card__avatar-label'>{footerLabel || avatarName}</View>
          {activityLabel && <View className='entity-card__activity'>{activityLabel}</View>}
        </View>
        {location && <View className='entity-card__location'>{location}</View>}
      </View>
    </View>
  )
}
