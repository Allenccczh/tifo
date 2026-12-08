import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { useShallow } from 'zustand/react/shallow'
import './admin-landing.scss'

const ADMIN_URL =
  process.env.TARO_APP_ADMIN_URL || 'http://localhost:5173/admin'

export default function AdminLanding() {
  const { roles, nickname } = useAuthStore(
    useShallow((s) => ({ roles: s.roles, nickname: s.nickname })),
  )

  useDidShow(() => {
    // Guard: only admins should reach this page.
    if (!roles.includes('admin')) {
      Taro.showToast({ title: '无管理员权限', icon: 'none' })
      Taro.navigateBack()
    }
  })

  const handleCopy = () => {
    Taro.setClipboardData({ data: ADMIN_URL })
  }

  return (
    <View className="admin-landing">
      <View className="admin-landing__icon">🛠️</View>
      <Text className="admin-landing__title">管理后台</Text>
      <Text className="admin-landing__desc">
        欢迎，{nickname || '管理员'}。管理功能请在网页端管理后台使用。
      </Text>
      <View className="admin-landing__url">{ADMIN_URL}</View>
      <Button type="primary" block onClick={handleCopy}>
        复制后台地址
      </Button>
    </View>
  )
}
