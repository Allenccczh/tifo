import { useState } from 'react'
import { View, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Swiper } from '@nutui/nutui-react-taro'
import { getActiveAdBanners, recordAdBannerClick } from '@/services/ad-banner.service'
import { resolveFileUrl } from '@/utils/request'
import type { AdBanner } from '@/types'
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

  if (!banners.length) return null
  const multiple = banners.length > 1
  // Give the native swiper a definite height after the page's 24rpx padding on each side.
  const carouselHeight = process.env.TARO_ENV === 'weapp' ? `${Math.round((750 - 2 * 24) * 371 / 1046)}rpx` : '100%'

  return (
    <View className='home-banner'>
      <Swiper height={carouselHeight} autoPlay={multiple} interval={5000} loop={multiple}>
        {banners.map((b) => (
          <Swiper.Item key={b.id} className='home-banner__slide'>
            <Image
              className='home-banner__image'
              src={resolveFileUrl(b.imageUrl)}
              mode='aspectFit'
              onClick={() => handleTap(b)}
            />
          </Swiper.Item>
        ))}
      </Swiper>
    </View>
  )
}
