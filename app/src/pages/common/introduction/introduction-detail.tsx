import type { ReactNode } from 'react'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import BrandLogo from '@/components/brand-logo/brand-logo'
import type { IntroductionPageContent } from './introduction-content'
import background from './background.png'
import './introduction.scss'

interface IntroductionContentProps {
  page: IntroductionPageContent
}

export function IntroductionLayout({ children }: { children: ReactNode }) {
  return (
    <View className='introduction'>
      <Image className='introduction__background' src={background} mode='aspectFill' />
      {children}
    </View>
  )
}

export function IntroductionContent({ page }: IntroductionContentProps) {
  return (
    <View className='introduction__content'>
      <View className='introduction__header'>
        <BrandLogo variant='zhaoti' width={64} className='introduction__logo' />
        <View>
          <Text className='introduction__title'>{page.title}</Text>
          <Text className='introduction__brand'>找踢 Find Team</Text>
        </View>
      </View>
      {page.paragraphs.map((paragraph, index) => (
        <Text key={index} className={`introduction__paragraph introduction__paragraph--${paragraph.kind}`}>
          {paragraph.text}
        </Text>
      ))}
    </View>
  )
}

export default function IntroductionDetail({ page }: IntroductionContentProps) {
  return (
    <IntroductionLayout>
      <ScrollView scrollY className='introduction__detail-scroll'>
        <IntroductionContent page={page} />
      </ScrollView>
    </IntroductionLayout>
  )
}
