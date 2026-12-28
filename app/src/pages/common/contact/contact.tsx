import { useState } from 'react'
import { Button, Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Popup } from '@nutui/nutui-react-taro'
import { CONTACT } from '../legal/legal-content'
import assistantQr from '../referral/assistant-qr.jpg'
import heroBanner from './assets/hero-banner.jpg'
import iconWechat from './assets/icon-wechat.png'
import iconOfficialAccount from './assets/icon-official-account.png'
import iconXiaohongshu from './assets/icon-xiaohongshu.png'
import iconDouyin from './assets/icon-douyin.png'
import qrSubscription from './assets/qr-subscription.png'
import qrService from './assets/qr-service.png'
import './contact.scss'

interface ContactChannel {
  key: string
  name: string
  icon: string
  copyValue: string
  copyLabel: string
  copyHint: string
  subLines: string[]
  qrImage?: string
  qrSquare?: boolean
}

export const ASSISTANT_CHANNEL: ContactChannel = {
  key: 'assistant',
  name: '找踢官方助手',
  icon: iconWechat,
  copyValue: CONTACT.wechat,
  copyLabel: '复制微信号',
  copyHint: '微信添加好友',
  subLines: [`微信号　${CONTACT.wechat}`],
  qrImage: assistantQr,
}

export const FOLLOW_CHANNELS: ContactChannel[] = [
  {
    key: 'subscription',
    name: '微信订阅号',
    icon: iconOfficialAccount,
    copyValue: CONTACT.appName,
    copyLabel: '复制名称',
    copyHint: '微信搜索',
    subLines: [CONTACT.appName],
    qrImage: qrSubscription,
    qrSquare: true,
  },
  {
    key: 'service',
    name: '微信服务号',
    icon: iconOfficialAccount,
    copyValue: `${CONTACT.appName}服务`,
    copyLabel: '复制名称',
    copyHint: '微信搜索',
    subLines: [`${CONTACT.appName}服务`],
    qrImage: qrService,
    qrSquare: true,
  },
  {
    key: 'xiaohongshu',
    name: '小红书',
    icon: iconXiaohongshu,
    copyValue: '7773117951',
    copyLabel: '复制账号',
    copyHint: '小红书搜索',
    subLines: [CONTACT.appName, '小红书号 7773117951'],
  },
  {
    key: 'douyin',
    name: '抖音',
    icon: iconDouyin,
    copyValue: '92014673301',
    copyLabel: '复制账号',
    copyHint: '抖音搜索',
    subLines: [CONTACT.appName, '抖音号 92014673301'],
  },
]

export const formatCopyToast = (channel: Pick<ContactChannel, 'copyValue' | 'copyHint'>) =>
  `已复制 ${channel.copyValue}，请到${channel.copyHint}`

export default function ContactPage() {
  const [manualCopy, setManualCopy] = useState('')
  const [activeQr, setActiveQr] = useState<ContactChannel | null>(null)
  const [qrOpen, setQrOpen] = useState(false)

  const openQr = (channel: ContactChannel) => {
    setActiveQr(channel)
    setQrOpen(true)
  }

  const copyChannel = async (channel: ContactChannel) => {
    try {
      await Taro.setClipboardData({ data: channel.copyValue })
      setManualCopy('')
      Taro.showToast({ title: formatCopyToast(channel), icon: 'none', duration: 2500 })
    } catch {
      setManualCopy(channel.copyValue)
      Taro.showToast({ title: '复制失败，请长按账号复制', icon: 'none' })
    }
  }

  return (
    <View className='contact-page'>
      <View className='contact-hero'>
        <Image className='contact-hero__image' src={heroBanner} mode='widthFix' />
      </View>

      <View className='contact-main'>
        <View className='contact-card contact-card--assistant'>
          <View className='contact-assistant__head'>
            <Image className='contact-icon contact-icon--lg' src={ASSISTANT_CHANNEL.icon} mode='aspectFill' />
            <View className='contact-info'>
              <Text className='contact-assistant__title'>{ASSISTANT_CHANNEL.name}</Text>
              <Text className='contact-sub'>{ASSISTANT_CHANNEL.subLines[0]}</Text>
            </View>
          </View>
          <Text className='contact-assistant__desc'>活动咨询 · 使用帮助 · 意见反馈 · 商务合作</Text>
          <View className='contact-assistant__actions'>
            <Button
              className='contact-btn contact-btn--soft contact-btn--lg'
              hoverClass='contact-btn--hover'
              onClick={() => openQr(ASSISTANT_CHANNEL)}
            >
              查看二维码
            </Button>
            <Button
              className='contact-btn contact-btn--primary contact-btn--lg'
              hoverClass='contact-btn--hover'
              onClick={() => copyChannel(ASSISTANT_CHANNEL)}
            >
              {ASSISTANT_CHANNEL.copyLabel}
            </Button>
          </View>
        </View>

        <Text className='contact-heading'>关注我们</Text>

        <View className='contact-card contact-card--list'>
          {FOLLOW_CHANNELS.map((channel) => (
            <View key={channel.key} className='contact-channel'>
              <Image className='contact-icon' src={channel.icon} mode='aspectFill' />
              <View className='contact-info'>
                <Text className='contact-channel__title'>{channel.name}</Text>
                {channel.subLines.map((line) => (
                  <Text key={line} className='contact-sub'>{line}</Text>
                ))}
              </View>
              <View className='contact-channel__actions'>
                {channel.qrImage && (
                  <Button
                    className='contact-btn contact-btn--soft contact-btn--sm'
                    hoverClass='contact-btn--hover'
                    onClick={() => openQr(channel)}
                  >
                    二维码
                  </Button>
                )}
                <Button
                  className='contact-btn contact-btn--soft contact-btn--sm'
                  hoverClass='contact-btn--hover'
                  onClick={() => copyChannel(channel)}
                >
                  {channel.copyLabel}
                </Button>
              </View>
            </View>
          ))}
        </View>

        {manualCopy && <View className='contact-card'>
          <Text>请长按下方文字复制</Text>
          <View><Text userSelect>{manualCopy}</Text></View>
        </View>}
        <Text className='contact-tip'>复制后，前往对应平台搜索</Text>
      </View>

      <Popup
        visible={qrOpen && Boolean(activeQr?.qrImage)}
        position='center'
        round
        style={{ borderRadius: '18px', overflow: 'hidden', maxWidth: '88vw' }}
        onClose={() => setQrOpen(false)}
      >
        {activeQr?.qrImage && (
          <View className='contact-qr-popup'>
            <Text className='contact-qr-popup__title'>
              {activeQr.name} · {activeQr.copyValue}
            </Text>
            <Image
              className={`contact-qr-popup__image${activeQr.qrSquare ? ' contact-qr-popup__image--square' : ''}`}
              src={activeQr.qrImage}
              mode='widthFix'
              showMenuByLongpress
            />
            <Text className='contact-qr-popup__hint'>微信内可长按二维码识别</Text>
            <Button
              className='contact-btn contact-btn--soft contact-qr-popup__close'
              hoverClass='contact-btn--hover'
              onClick={() => setQrOpen(false)}
            >
              关闭
            </Button>
          </View>
        )}
      </Popup>
    </View>
  )
}
