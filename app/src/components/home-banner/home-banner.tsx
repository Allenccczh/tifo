import { useState } from 'react'
import { View, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Swiper } from '@nutui/nutui-react-taro'
import { getActiveAdBanners, recordAdBannerClick } from '@/services/ad-banner.service'
import { resolveFileUrl } from '@/utils/request'
import type { AdBanner } from '@/types'
import './home-banner.scss'

const contact: AdBanner = {
  id: -1, linkType: 'page', linkValue: '/pages/common/contact/index',
  imageUrl: '/assets/contact-banner.jpg', enabled: true, sortOrder: 0, clickCount: 0, createdAt: '',
}

export function withContact(items: AdBanner[]) {
  if (process.env.TARO_APP_CONTACT_DEMO !== '1' || items.some(item =>
    item.linkType === 'page' && item.linkValue.split('?')[0] === contact.linkValue || item.linkType === 'page' && item.linkValue.split('?')[0] === '/pages/common/contact/contact'
  )) return items
  return [...items, contact]
}

export default function HomeBanner() {
  const [banners, setBanners] = useState<AdBanner[]>([])
  const [current, setCurrent] = useState(0)

  useDidShow(async () => {
    try {
      const { items } = await getActiveAdBanners()
      const slides = withContact(items)
      setBanners(slides)
      setCurrent(index => index < slides.length ? index : 0)
    } catch {
      setBanners(previous => withContact(previous))
    }
  })

  const handleTap = (banner: AdBanner) => {
    // fire-and-forget click tracking
    if (banner !== contact) recordAdBannerClick(banner.id).catch(() => {})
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
  const activeIndex = current < banners.length ? current : 0
  // Give the native swiper a definite height after the page's 24rpx padding on each side.
  const carouselHeight = process.env.TARO_ENV === 'weapp' ? `${Math.round((750 - 2 * 24) * 371 / 1046)}rpx` : '100%'

  return (
    <View className='home-banner'>
      <Swiper
        height={carouselHeight}
        current={activeIndex} autoPlay={multiple}
        interval={5000}
        loop={multiple}
        onChange={(e) => {
          const next = e?.detail?.current
          if (typeof next === 'number') setCurrent(next)
        }}
      >
        {banners.map((b) => (
          <Swiper.Item key={b.id} className='home-banner__slide'>
            {process.env.TARO_APP_LOCAL_MOCK === '1' && b.linkValue === '/pages/common/introduction/introduction' ? (
              <View className='home-banner__guide' onClick={() => handleTap(b)}>
                <View>找踢使用指南</View>
                <Image src={b.imageUrl} mode='aspectFit' />
              </View>
            ) : <Image
              className='home-banner__image'
              src={b === contact ? b.imageUrl : resolveFileUrl(b.imageUrl)}
              mode='aspectFit'
              onClick={() => handleTap(b)}
            />}
          </Swiper.Item>
        ))}
      </Swiper>
      {multiple && (
        <View className='home-banner__dots home-banner__indicator' aria-label={`第${activeIndex + 1}页，共${banners.length}页`}>
          {banners.map((banner, index) => (
            <View key={banner.id} className={`home-banner__dot${index === activeIndex ? ' home-banner__dot--active' : ''}`} />
          ))}
        </View>
      )}
    </View>
  )
}
