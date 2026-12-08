import { useState } from 'react'
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Input, Button } from '@nutui/nutui-react-taro'
import * as authService from '@/services/auth.service'
import { getErrorMessage } from '@/utils/error'
import type { LoginResponse } from '@/types'

export interface PhoneLoginFormProps {
  beforeLogin: () => boolean
  onLoginSuccess: (response: LoginResponse) => void
}

export default function PhoneLoginForm({ beforeLogin, onLoginSuccess }: PhoneLoginFormProps) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    if (!beforeLogin()) return
    if (!phone.trim()) {
      Taro.showToast({ title: '请输入手机号', icon: 'none' })
      return
    }
    if (password.length < 6) {
      Taro.showToast({ title: '密码至少6位', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const res = await authService.loginByPhone(phone, password)
      onLoginSuccess(res)
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '登录失败，请重试'), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={{ padding: '0 20px' }}>
      <Input
        type="tel"
        placeholder="手机号"
        value={phone}
        onChange={(val: string) => setPhone(val)}
      />
      <Input
        type="password"
        placeholder="密码（至少6位）"
        value={password}
        style={{ marginTop: '12px' }}
        onChange={(val: string) => setPassword(val)}
      />
      <Button
        type="primary"
        block
        loading={loading}
        style={{ marginTop: '20px' }}
        onClick={handleLogin}
      >
        登录 / 注册
      </Button>
    </View>
  )
}
