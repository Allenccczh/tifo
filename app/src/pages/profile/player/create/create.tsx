import { useRef } from 'react'
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Input, Radio, Form, Button } from '@nutui/nutui-react-taro'
import { patchMyPlayer } from '@/services/player.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import { useAuthStore } from '@/stores/auth'
import './create.scss'

const GENDERS = [{ label: '男', value: '1' }, { label: '女', value: '2' }]

export default function PlayerCreatePage() {
  const formRef = useRef<any>(null)
  const { checkGuest } = useGuestGuard()
  const refreshAuth = useAuthStore((s) => s.refreshAuth)
  const activateRole = useAuthStore((s) => s.activateRole)

  const handleFinish = async (values: any) => {
    if (await checkGuest()) return
    try {
      await executeWithLoading('创建中...', async () => {
        await patchMyPlayer({ realName: values.realName, gender: Number(values.gender) || 1 })
        await activateRole('player')
        await refreshAuth()
      })
      Taro.showToast({ title: '已创建球员角色', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 600)
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '创建失败'), icon: 'none' })
    }
  }

  const handleFinishFailed = (_values: any, errors: any) => {
    const first = errors?.[0]?.message
    if (first) Taro.showToast({ title: first, icon: 'none' })
  }

  return (
    <View className="player-create">
      <View className="player-create__hint">先填一个名字即可创建球员角色，详细资料可稍后在「编辑资料」里补全。</View>
      <Form
        ref={formRef}
        labelPosition="left"
        divider
        initialValues={{ realName: '', gender: '1' }}
        onFinish={handleFinish}
        onFinishFailed={handleFinishFailed}
        footer={null}
      >
        <Form.Item
          label="真实姓名"
          name="realName"
          required
          rules={[{ required: true, message: '请输入真实姓名' }]}
        >
          <Input placeholder="请输入真实姓名" maxLength={20} clearable />
        </Form.Item>
        <Form.Item label="性别" name="gender">
          <Radio.Group direction="horizontal">
            {GENDERS.map((g) => <Radio key={g.value} value={g.value}>{g.label}</Radio>)}
          </Radio.Group>
        </Form.Item>
      </Form>

      <View className="player-create__save-btn">
        <Button type="primary" block onClick={() => formRef.current?.submit()}>创建球员角色</Button>
      </View>
    </View>
  )
}
