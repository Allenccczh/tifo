import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Checkbox, Button, Dialog } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import * as authService from '@/services/auth.service'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import './account-delete.scss'

const IMPACTS = [
  '个人档案、球员/球队信息将被永久删除',
  '收藏、投递、球队身份、赛事搜集等记录将被清除',
  '已上传的图片文件将从服务器删除',
  '你发送的聊天消息会保留在对方的会话中，但不再关联到你',
  '此操作不可撤销，且不设冷静期',
]

export default function AccountDeletePage() {
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const [acked, setAcked] = useState(false)
  const [dialogVisible, setDialogVisible] = useState(false)

  const handleConfirmedDelete = async () => {
    setDialogVisible(false)
    try {
      await executeWithLoading('注销中...', () => authService.deleteAccount())
      clearAuth()
      Taro.showToast({ title: '账户已注销', icon: 'success' })
      setTimeout(() => Taro.reLaunch({ url: '/pages/home/home' }), 800)
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '注销失败，请重试'), icon: 'none' })
    }
  }

  return (
    <View className="account-delete-page page-container">
      <View className="account-delete-card">
        <Text className="account-delete-title">注销后将会发生什么</Text>
        <View className="account-delete-list">
          {IMPACTS.map((item) => (
            <View key={item} className="account-delete-list__item">
              <Text className="account-delete-list__dot">•</Text>
              <Text className="account-delete-list__text">{item}</Text>
            </View>
          ))}
        </View>

        <View className="account-delete-ack" onClick={() => setAcked(!acked)}>
          <Checkbox checked={acked} onChange={(val: boolean) => setAcked(val)} />
          <Text className="account-delete-ack__text">我已阅读并理解上述影响，确认永久注销此账户</Text>
        </View>

        <Button
          block
          type="danger"
          disabled={!acked}
          onClick={() => setDialogVisible(true)}
        >
          注销账户
        </Button>
      </View>

      <Dialog
        title="最后确认"
        visible={dialogVisible}
        confirmText="确认注销"
        cancelText="我再想想"
        onConfirm={handleConfirmedDelete}
        onCancel={() => setDialogVisible(false)}
      >
        账户及全部个人信息将被永久删除，此操作无法恢复。是否继续？
      </Dialog>
    </View>
  )
}
