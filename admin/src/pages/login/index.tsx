import { Button, Form, Input, Card, message } from 'antd'
import { useNavigate } from 'react-router-dom'
import { login } from '@/services/auth'
import { useAuthStore } from '@/stores/auth'

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [form] = Form.useForm()

  const onFinish = async (values: { phone: string; password: string }) => {
    try {
      const data = await login(values.phone, values.password)
      setAuth(data)
      navigate('/dashboard', { replace: true })
    } catch (e: any) {
      message.error(e.message || '登录失败')
    }
  }

  return (
    <Card title="TiFo 管理后台" style={{ width: 400 }}>
      <Form form={form} onFinish={onFinish} layout="vertical">
        <Form.Item
          name="phone"
          label="手机号"
          rules={[
            { required: true, message: '请输入手机号' },
            { pattern: /^1\d{10}$/, message: '请输入正确的手机号' },
          ]}
        >
          <Input placeholder="手机号" maxLength={11} />
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          rules={[
            { required: true, message: '请输入密码' },
            { min: 6, message: '密码至少6位' },
          ]}
        >
          <Input.Password placeholder="密码（至少6位）" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" block>
            登录
          </Button>
        </Form.Item>
      </Form>
    </Card>
  )
}
