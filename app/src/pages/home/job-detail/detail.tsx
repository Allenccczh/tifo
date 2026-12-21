import { useState } from 'react'
import { View, ScrollView } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Button } from '@nutui/nutui-react-taro'
import { getJobById, getMyJobById } from '@/services/job.service'
import { getFavoriteStatus } from '@/services/favorite.service'
import { useFavorite } from '@/hooks/useFavorite'
import { useGuestGuard } from '@/utils/guestGuard'
import Details from '@/components/recruitment/details'
import { state } from '@/utils/recruitment'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import type { Job } from '@/types'
import './detail.scss'

export default function JobDetailPage() {
  const [job, setJob] = useState<Job | null>(null)
  const [mine, setMine] = useState(false)
  const [loadError, setLoadError] = useState('')
  const { favorited, setFavorited, handleFavorite } = useFavorite('job')
  const { checkGuest } = useGuestGuard()

  useLoad(async (options) => {
    const id = Number(options.id)
    if (await checkGuest()) return
    if (!Number.isInteger(id) || id <= 0 || id > 0xffffffff) {
      setLoadError('招募链接无效')
      return
    }
    try {
      setMine(options.mine === '1')
      const data = options.mine === '1' ? await getMyJobById(id) : await getJobById(id)
      setJob(data)
      const status = await getFavoriteStatus('job', id).catch(() => null)
      if (status) setFavorited(status.favorited)
    } catch (error) {
      const unavailable = (error as { statusCode?: number })?.statusCode === 404
      setLoadError(unavailable ? '招募已下架或停止招募' : '招募加载失败')
    }
  })

  const handleContact = async () => {
    if (!job || state(job) === '已截止') return
    if (await checkGuest()) return
    const publisher = job.agent || job.team
    if (!publisher) return
    Taro.navigateTo({
      url: `/pages/chat/room/room?targetId=${publisher.userId}&targetRole=${job.agent ? 'agent' : 'team'}&jobId=${job.id}`,
    })
  }

  if (loadError) {
    return (
      <View className="job-detail__loading">
        <TifoEmpty title={loadError} description="" />
        <Button onClick={() => Taro.reLaunch({ url: '/pages/home/home?tab=job' })}>返回招募列表</Button>
      </View>
    )
  }
  if (!job) return <View className="job-detail__loading">加载中…</View>
  const expired = state(job) === '已截止'
  const platform = !job.recruitment?.methods || job.recruitment.methods.includes('平台内联系')
  return (
    <View className="job-detail">
      <ScrollView scrollY className="job-detail__body">
        <Details job={job} />
      </ScrollView>

      {!mine && (
        <View className="job-detail__footer">
          <Button className="job-detail__footer-button" onClick={() => handleFavorite(job.id)}>
            {favorited ? '已收藏' : '收藏'}
          </Button>
          {(platform || expired) && (
            <Button
              disabled={expired}
              className="job-detail__footer-button"
              type="primary"
              onClick={handleContact}
            >
              {expired ? '已截止' : '联系'}
            </Button>
          )}
        </View>
      )}
    </View>
  )
}
