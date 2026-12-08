import { View, Text } from '@tarojs/components'
import type { ReactNode } from 'react'

type EditSectionProps = {
  icon: ReactNode
  title: string
  subtitle?: string
  children: ReactNode
}

export default function EditSection({ icon, title, subtitle, children }: EditSectionProps) {
  return (
    <View className="edit-page__section">
      <View className="edit-page__section-header">
        {icon}
        <Text className="edit-page__section-title">{title}</Text>
        {subtitle && <Text className="edit-page__section-subtitle">{subtitle}</Text>}
      </View>
      {children}
    </View>
  )
}

type EditHintProps = {
  icon: ReactNode
  text: string
}

export function EditHint({ icon, text }: EditHintProps) {
  return (
    <View className="edit-page__hint">
      <View className="edit-page__hint-icon">{icon}</View>
      <Text className="edit-page__hint-text">{text}</Text>
    </View>
  )
}
