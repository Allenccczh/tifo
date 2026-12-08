import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View } from '@tarojs/components'
import { Button } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import ProfileReviewAction from '@/components/profile-review-action/profile-review-action'
import type { ProfileReviewTarget } from '@/services/profile-review.service'

export default function AuditSubmittedView(target: ProfileReviewTarget) {
  const [visits, setVisits] = useState(0)
  useDidShow(() => setVisits((count) => count + 1))
  return (
    <View className="page-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 0' }}>
      <TifoEmpty description="信息已提交审核，请等待管理员审核" />
      <ProfileReviewAction key={visits} {...target} />
      <Button type="primary" style={{ marginTop: '24px' }} onClick={() => Taro.reLaunch({ url: '/pages/home/home' })}>
        返回首页
      </Button>
    </View>
  )
}
