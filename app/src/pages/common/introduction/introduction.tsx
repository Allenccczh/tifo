import { useState } from 'react'
import { View, Text, Swiper, SwiperItem, ScrollView } from '@tarojs/components'
import { useLoad } from '@tarojs/taro'
import { Button } from '@nutui/nutui-react-taro'
import { INTRODUCTION_PAGES } from './introduction-content'
import { IntroductionLayout, IntroductionContent } from './introduction-detail'

export default function IntroductionPage() {
  const [current, setCurrent] = useState(0)

  useLoad((options) => {
    const page = Number(options?.page)
    if (Number.isInteger(page) && page >= 0 && page < INTRODUCTION_PAGES.length) setCurrent(page)
  })

  return (
    <IntroductionLayout>
      <Swiper
        className='introduction__pages'
        current={current}
        onChange={(event) => setCurrent(event.detail.current)}
      >
        {INTRODUCTION_PAGES.map((page) => (
          <SwiperItem key={page.title}>
            <ScrollView scrollY className='introduction__scroll'>
              <IntroductionContent page={page} />
            </ScrollView>
          </SwiperItem>
        ))}
      </Swiper>
      <View className='introduction__footer'>
        <Button size='small' fill='none' disabled={current === 0} onClick={() => setCurrent(current - 1)}>
          上一页
        </Button>
        <Text className='introduction__count'>0{current + 1} / 03</Text>
        <Button size='small' fill='none' disabled={current === 2} onClick={() => setCurrent(current + 1)}>
          下一页
        </Button>
      </View>
    </IntroductionLayout>
  )
}
