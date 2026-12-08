import { useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Checkbox, Form, Input } from '@nutui/nutui-react-taro'
import type { FormItemRuleWithoutValidator } from '@nutui/nutui-react-taro'
import BrandLoading from '@/components/brand-loading/brand-loading'
import { IconShieldCheck, IconShield } from '@/components/icons/tifo-icons'
import {
  getPlayerIdentityVerification,
  verifyPlayerIdentity,
} from '@/services/player.service'
import type { PlayerIdentityVerificationStatus } from '@/types'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import './identity-verification.scss'

const idNumberValidator = (_rule: FormItemRuleWithoutValidator, value: string) =>
  !!value && /^\d{17}[\dXx]$/.test(value)

export default function IdentityVerificationPage() {
  const formRef = useRef<any>(null)
  const [status, setStatus] = useState<PlayerIdentityVerificationStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const loadStatus = async () => {
    setLoading(true)
    try {
      setStatus(await getPlayerIdentityVerification())
    } catch (error) {
      Taro.showToast({ title: getErrorMessage(error, '加载认证状态失败'), icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => { void loadStatus() })

  const handleFinish = async (values: { realName: string; idNumber: string }) => {
    if (submitting) return
    if (!consent) {
      Taro.showToast({ title: '请先阅读并同意实名认证说明', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      const next = await executeWithLoading('认证中...', () => verifyPlayerIdentity({
        realName: values.realName.trim(),
        idNumber: values.idNumber.trim().toUpperCase(),
        consent: true,
      }))
      setStatus(next)
      Taro.showToast({ title: '实名认证成功', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: getErrorMessage(error, '实名认证失败'), icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleFinishFailed = (_values: unknown, errors: Array<{ message?: string }>) => {
    if (errors?.[0]?.message) Taro.showToast({ title: errors[0].message, icon: 'none' })
  }

  if (loading) {
    return <BrandLoading title="正在核对认证状态" description="请稍候，我们正在读取你的实名信息。" />
  }
  if (!status) return null

  if (status.verified) {
    return (
      <View className="identity-page">
        <View className="identity-card identity-card--verified">
          <View className="identity-card__icon"><IconShieldCheck size={36} color="var(--tifo-color-brand-field)" /></View>
          <Text className="identity-card__title">实名认证已完成</Text>
          <Text className="identity-card__description">认证成功后，姓名和身份证号不可修改。</Text>
          <View className="identity-result">
            <View className="identity-result__row"><Text>姓名</Text><Text>{status.realName}</Text></View>
            <View className="identity-result__row"><Text>身份证号</Text><Text>{status.idNumberMasked}</Text></View>
            <View className="identity-result__row">
              <Text>认证时间</Text>
              <Text>{new Date(status.verifiedAt).toLocaleString('zh-CN', { hour12: false })}</Text>
            </View>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View className="identity-page">
      <View className="identity-card">
        <View className="identity-card__heading">
          <IconShield size={24} color="var(--tifo-color-primary)" />
          <View>
            <Text className="identity-card__title">身份信息认证</Text>
            <Text className="identity-card__description">核验姓名与身份证信息是否一致</Text>
          </View>
        </View>
        <Form
          ref={formRef}
          labelPosition="left"
          divider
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
            <Input placeholder="请输入身份证上的姓名" maxLength={50} clearable />
          </Form.Item>
          <Form.Item
            label="身份证号"
            name="idNumber"
            required
            rules={[{ validator: idNumberValidator, message: '请输入有效的18位身份证号' }]}
          >
            <Input placeholder="请输入18位身份证号" maxLength={18} clearable />
          </Form.Item>
        </Form>
        <Text className="identity-card__attempts">今日还可尝试 {status.remainingAttempts} 次</Text>
        <View className="identity-consent">
          <Checkbox checked={consent} onChange={(checked) => setConsent(Boolean(checked))}>
            我已知悉并同意提交姓名和身份证号，仅用于身份一致性核验
          </Checkbox>
          <Text
            className="identity-consent__link"
            onClick={() => Taro.navigateTo({ url: '/pages/common/privacy/privacy' })}
          >
            查看隐私政策
          </Text>
        </View>
        <Button type="primary" block disabled={submitting} onClick={() => formRef.current?.submit()}>
          {submitting ? '认证中...' : '立即认证'}
        </Button>
      </View>
    </View>
  )
}
