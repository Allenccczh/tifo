import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Input, Button } from '@nutui/nutui-react-taro'
import * as authService from '@/services/auth.service'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import './password.scss'

interface GetPhoneNumberEvent {
  detail: { code?: string; errMsg?: string }
}

export default function PasswordPage() {
  const isH5 = process.env.TARO_ENV === 'h5'
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  // WeChat Mini Program only: getPhoneNumber has no H5 equivalent. The 账户管理
  // entry explains this on tap rather than navigating here, so this guard only
  // catches direct URL navigation to the registered route.
  if (isH5) {
    return (
      <View className="password-page page-container">
        <View className="password-card">
          <Text className="password-tip">设置密码需微信手机号授权，请在微信小程序中操作。</Text>
        </View>
      </View>
    )
  }

  const validate = (): string | null => {
    if (password.length < 6) return '密码至少6位'
    if (password !== confirm) return '两次输入的密码不一致'
    return null
  }

  const handleGetPhoneNumber = async (e: GetPhoneNumberEvent) => {
    const err = validate()
    if (err) {
      Taro.showToast({ title: err, icon: 'none' })
      return
    }
    if (e.detail.errMsg && e.detail.errMsg.indexOf('ok') === -1) {
      Taro.showToast({ title: '已取消手机号授权', icon: 'none' })
      return
    }
    if (!e.detail.code) {
      Taro.showToast({ title: '获取手机号失败，请重试', icon: 'none' })
      return
    }
    try {
      await executeWithLoading('保存中...', () =>
        authService.setPassword(e.detail.code as string, password),
      )
      Taro.showToast({ title: '密码已保存', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 800)
    } catch (err2) {
      Taro.showToast({ title: getErrorMessage(err2, '保存失败，请重试'), icon: 'none' })
    }
  }

  return (
    <View className="password-page page-container">
      <View className="password-card">
        <Text className="password-hint">
          设置后可用「手机号 + 密码」登录。为确认身份，保存时需微信手机号授权。
        </Text>
        <Input
          type="password"
          placeholder="新密码（至少6位）"
          value={password}
          onChange={(val: string) => setPassword(val)}
        />
        <Input
          type="password"
          placeholder="确认新密码"
          value={confirm}
          style={{ marginTop: '12px' }}
          onChange={(val: string) => setConfirm(val)}
        />
        <Button
          type="primary"
          block
          openType="getPhoneNumber"
          onGetPhoneNumber={handleGetPhoneNumber}
          style={{ marginTop: '24px' }}
        >
          微信验证并保存
        </Button>
      </View>
    </View>
  )
}
