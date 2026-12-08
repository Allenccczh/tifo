import { hooks } from '@tarojs/shared'
import logo from '@/assets/logo/zhaoti.png'
import shareCover from '@/assets/logo/zhaoti-share.png'

const shareContent = { title: '找踢 Find Team' }

if (process.env.TARO_ENV === 'weapp') {
  hooks.tap('modifyPageObject', (page) => {
    page.onShareAppMessage ||= () => ({ ...shareContent, imageUrl: shareCover, path: '/pages/home/home' })
    page.onShareTimeline ||= () => ({ ...shareContent, imageUrl: logo })
  })
}
