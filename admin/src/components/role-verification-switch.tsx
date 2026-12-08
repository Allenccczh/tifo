import { useState } from 'react'
import { Switch, message } from 'antd'
import { setRoleVerification } from '@/services/user'

interface RoleVerificationSwitchProps {
  role?: 'team' | 'agent'
  userId: number
  checked: boolean
  onChange: (isVerified: boolean) => void
}

export default function RoleVerificationSwitch({ role = 'team', userId, checked, onChange }: RoleVerificationSwitchProps) {
  const [saving, setSaving] = useState(false)
  const label = role === 'agent' ? '经纪' : '球队'

  const handleChange = async (isVerified: boolean) => {
    setSaving(true)
    try {
      await setRoleVerification(userId, role, isVerified)
      onChange(isVerified)
      message.success(`${label}认证已更新`)
    } catch (error) {
      message.error(error instanceof Error ? error.message : `${label}认证更新失败`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Switch
      aria-label={`${label} V 认证`}
      checked={checked}
      loading={saving}
      disabled={saving}
      onChange={handleChange}
    />
  )
}
