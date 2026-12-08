import { useEffect, useState } from 'react'
import { View, Text } from '@tarojs/components'
import BrandLogo from '@/components/brand-logo/brand-logo'
import './brand-loading.scss'

type BrandLoadingProps = {
  title?: string
  description?: string
}

function BrandLoading({
  title = '正在排兵布阵',
  description = '踢否 正在把你的下一步动作摆回最佳跑位。',
}: BrandLoadingProps) {
  const [dotCount, setDotCount] = useState(1)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDotCount((count) => (count % 3) + 1)
    }, 360)

    return () => window.clearInterval(timer)
  }, [])

  return (
    <View className="brand-loading page-container">
      <View className="brand-loading__card">
        <View className="brand-loading__art-shell">
          <View className="brand-loading__pulse" />
          <View className="brand-loading__ring brand-loading__ring--outer" />
          <View className="brand-loading__ring brand-loading__ring--inner" />
          <BrandLogo variant="icon-black" width={42} className="brand-loading__logo" />
          <View className="brand-loading__spinner">
            <View className="brand-loading__spinner-core" />
            <View className="brand-loading__spinner-dot brand-loading__spinner-dot--one" />
            <View className="brand-loading__spinner-dot brand-loading__spinner-dot--two" />
            <View className="brand-loading__spinner-dot brand-loading__spinner-dot--three" />
          </View>
          <View className="brand-loading__trail brand-loading__trail--top" />
          <View className="brand-loading__trail brand-loading__trail--bottom" />
        </View>
        <View className="brand-loading__status" aria-live="polite">
          <View className="brand-loading__status-bars">
            <View className="brand-loading__status-bar brand-loading__status-bar--one" />
            <View className="brand-loading__status-bar brand-loading__status-bar--two" />
            <View className="brand-loading__status-bar brand-loading__status-bar--three" />
          </View>
          <Text className="brand-loading__status-text">加载中{'.'.repeat(dotCount)}</Text>
        </View>
        <Text className="brand-loading__title">{title}</Text>
        <Text className="brand-loading__description">{description}</Text>
      </View>
    </View>
  )
}

export default BrandLoading