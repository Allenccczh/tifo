import { useState } from 'react'
import { View, Image, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Swiper } from '@nutui/nutui-react-taro'
import { getActiveAdBanners, recordAdBannerClick } from '@/services/ad-banner.service'
import { resolveFileUrl } from '@/utils/request'
import type { AdBanner } from '@/types'
import referralBanner from '@/assets/referral-banner.jpg'
import { REFERRAL_PAGE } from '@/utils/referral'
import './home-banner.scss'

export default function HomeBanner() {
  const [banners, setBanners] = useState<AdBanner[]>([])

  useDidShow(async () => {
    try {
      const { items } = await getActiveAdBanners()
      setBanners(items)
    } catch {
      // silent — no banner is fine
    }
  })

  const handleTap = (banner: AdBanner) => {
    // fire-and-forget click tracking
    recordAdBannerClick(banner.id).catch(() => {})
    switch (banner.linkType) {
      case 'none':
        break
      case 'external':
        Taro.setClipboardData({ data: banner.linkValue })
        break
      case 'job':
        Taro.navigateTo({ url: `/pages/home/job-detail/detail?id=${banner.linkValue}` })
        break
      case 'team':
        Taro.navigateTo({ url: `/pages/home/team-detail/detail?id=${banner.linkValue}` })
        break
      case 'page':
        Taro.navigateTo({ url: banner.linkValue })
        break
    }
  }

  const referral = (
    <View className='home-banner__referral' onClick={() => Taro.navigateTo({ url: REFERRAL_PAGE })}>
      <Image className='home-banner__image' src={referralBanner} mode='aspectFill' />
      <View className='home-banner__referral-copy'>
        <Text className='home-banner__referral-title'>邀请好友加入找踢</Text>
        <Text className='home-banner__referral-subtitle'>完成 3 项任务 · 领取奖励</Text>
      </View>
    </View>
  )

  return (
    <View className='home-banner'>
      {banners.length === 0 ? referral : (
        <Swiper className='home-banner__swiper' autoPlay interval={5000} loop>
          <Swiper.Item key='referral'>{referral}</Swiper.Item>
          {banners.map((b) => (
            <Swiper.Item key={b.id}>
              <Image
                className='home-banner__image'
                src={resolveFileUrl(b.imageUrl)}
                mode='aspectFit'
                onClick={() => handleTap(b)}
              />
            </Swiper.Item>
          ))}
        </Swiper>
      )}
    </View>
  )
}
