import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { CellGroup, Cell } from '@nutui/nutui-react-taro'
import { CONTACT } from '../legal/legal-content'
import './contact.scss'

export default function ContactPage() {
  const callPhone = () => {
    Taro.makePhoneCall({ phoneNumber: CONTACT.phone }).catch(() => {})
  }

  const copy = (value: string) => {
    Taro.setClipboardData({ data: value })
  }

  return (
    <View className="contact-page page-container">
      <View className="contact-page__intro">
        <Text className="contact-page__title">客服与联系</Text>
        <Text className="contact-page__subtitle">
          遇到问题或有建议？欢迎通过以下方式联系我们，{CONTACT.serviceHours}。
        </Text>
      </View>

      <CellGroup title="联系方式">
        <Cell title="客服电话" extra={CONTACT.phone} onClick={callPhone} />
        <Cell title="客服邮箱" extra={CONTACT.email} onClick={() => copy(CONTACT.email)} />
        <Cell title="客服微信" extra={CONTACT.wechat} onClick={() => copy(CONTACT.wechat)} />
        <Cell title="服务时间" extra={CONTACT.serviceHours} />
      </CellGroup>

      <View className="contact-page__action">
        <Button className="contact-page__service-btn" openType="contact">
          在线客服
        </Button>
        <Text className="contact-page__hint">点击发起微信客服会话（仅微信小程序内可用）</Text>
      </View>
    </View>
  )
}
