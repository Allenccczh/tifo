import Taro from '@tarojs/taro'
import { Dialog, Input } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { updateProfile } from '@/services/auth.service'
import { getErrorMessage } from '@/utils/error'

type Props = {
  visible: boolean
  value: string
  onChange: (v: string) => void
  onClose: () => void
}

export default function NicknameDialog({ visible, value, onChange, onClose }: Props) {
  const setAuth = useAuthStore((s) => s.setAuth)

  const handleSave = async () => {
    const trimmed = value.trim()
    if (!trimmed) {
      Taro.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }
    try {
      await updateProfile({ nickname: trimmed })
      setAuth({ nickname: trimmed })
      onClose()
      Taro.showToast({ title: '修改成功', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '修改失败'), icon: 'none' })
    }
  }

  return (
    <Dialog
      title="修改昵称"
      visible={visible}
      onConfirm={handleSave}
      onCancel={onClose}
    >
      <Input
        placeholder="请输入昵称"
        maxLength={50}
        value={value}
        onChange={(v) => onChange(v)}
      />
    </Dialog>
  )
}
