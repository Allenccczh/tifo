import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { CellGroup, Cell } from '@nutui/nutui-react-taro'
import BrandLogo from '@/components/brand-logo/brand-logo'
import { APP_VERSION } from '@/generated/version'
import { CONTACT } from '../legal/legal-content'
import './about.scss'

const go = (page: string) => () => Taro.navigateTo({ url: `/pages/common/${page}` })

export default function AboutPage() {
  return (
    <View className="about-page page-container">
      <View className="about-page__brand">
        <BrandLogo variant="zhaoti" width={140} className="about-page__logo" />
        <Text className="about-page__name">{CONTACT.appName}</Text>
        <Text className="about-page__slogan">连接每一位球员与球队</Text>
        <Text className="about-page__version">版本 {APP_VERSION}</Text>
      </View>

      <CellGroup title="运营信息">
        <Cell title="运营主体" extra={CONTACT.company} />
        <Cell title="客服邮箱" extra={CONTACT.email} />
        <Cell title="服务时间" extra={CONTACT.serviceHours} />
      </CellGroup>

      <CellGroup title="条款与帮助">
        <Cell title="用户协议" clickable extra={<Text className="about-page__chevron">›</Text>} onClick={go('terms/terms')} />
        <Cell title="隐私政策" clickable extra={<Text className="about-page__chevron">›</Text>} onClick={go('privacy/privacy')} />
        <Cell title="客服与联系" clickable extra={<Text className="about-page__chevron">›</Text>} onClick={go('contact/contact')} />
      </CellGroup>

      <Text className="about-page__copyright">© 2026 {CONTACT.company}</Text>
    </View>
  )
}
