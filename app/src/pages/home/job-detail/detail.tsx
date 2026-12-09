import { useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Button, Tag, Divider } from '@nutui/nutui-react-taro'
import { getJobById } from '@/services/job.service'
import { getReminderJob } from '@/services/job-reminder.service'
import { getFavoriteStatus } from '@/services/favorite.service'
import { useFavorite } from '@/hooks/useFavorite'
import { useGuestGuard } from '@/utils/guestGuard'
import { authStore } from '@/stores/auth'
import { clearJobReminder, rememberJobReminder } from '@/utils/job-reminder-route'
import { formatJobRegion } from '@/utils/job-region'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import type { Job } from '@/types'
import './detail.scss'

function formatSalary(job: Job) {
  if (job.salaryMin == null && job.salaryMax == null) return '面议'
  const unit = job.salaryUnit === 'match' ? '/场' : job.salaryUnit === 'season' ? '/季' : '/月'
  if (job.salaryMin != null && job.salaryMax != null) {
    return `${job.salaryMin}-${job.salaryMax}${unit}`
  }
  return `${job.salaryMin ?? job.salaryMax}${unit}`
}

export default function JobDetailPage() {
  const [job, setJob] = useState<Job | null>(null)
  const [loadError, setLoadError] = useState('')
  const { favorited, setFavorited, handleFavorite } = useFavorite('job')
  const { checkGuest } = useGuestGuard()

  useLoad(async (options) => {
    const fromReminder = options.fromReminder === '1'
    const id = Number(options.id)
    if (fromReminder) rememberJobReminder('pages/home/job-detail/detail', options)
    if (await checkGuest()) return
    if (!Number.isInteger(id) || id <= 0 || id > 0xffffffff) {
      setLoadError('职位链接无效')
      return
    }
    try {
      const data = await (fromReminder ? getReminderJob(id) : getJobById(id))
      setJob(data)
      if (fromReminder) clearJobReminder(id)
      const status = await getFavoriteStatus('job', id).catch(() => null)
      if (status) setFavorited(status.favorited)
    } catch (error) {
      if (fromReminder && !authStore.getState().token) return
      if (fromReminder) clearJobReminder(id)
      const unavailable = (error as { statusCode?: number })?.statusCode === 404
      setLoadError(unavailable ? '职位已下架或停止招聘' : '职位加载失败')
    }
  })

  const handleContact = async () => {
    if (!job) return
    if (await checkGuest()) return
    const publisher = job.agent || job.team
    if (!publisher) return
    Taro.navigateTo({
      url: `/pages/chat/room/room?targetId=${publisher.userId}&targetRole=${job.agent ? 'agent' : 'team'}&jobId=${job.id}`,
    })
  }

  if (loadError) {
    return (
      <View className='job-detail__loading'>
        <TifoEmpty title={loadError} description="" />
        <Button onClick={() => Taro.reLaunch({ url: '/pages/home/home?tab=job' })}>返回职位列表</Button>
      </View>
    )
  }
  if (!job) return <View className='job-detail__loading'>加载中…</View>
  const region = formatJobRegion(job)

  return (
    <View className='job-detail'>
      <ScrollView scrollY className='job-detail__body'>
        <View className='job-detail__head'>
          <Text className='job-detail__title'>{job.title}</Text>
          <Text className='job-detail__salary'>{formatSalary(job)}</Text>
        </View>

        <View className='job-detail__meta'>
          {region && <Tag type='primary'>{region}</Tag>}
          <Tag>招 {job.headcount} 人</Tag>
          {job.deadline && <Tag type='default'>截止 {job.deadline.slice(0, 10)}</Tag>}
        </View>

        <Divider />

        <View className='job-detail__section'>
          <Text className='job-detail__section-title'>{job.agent ? '职位介绍' : '球队介绍'}</Text>
          <Text className='job-detail__paragraph'>
            {job.description || job.agent?.name || job.team?.teamName || '-'}
          </Text>
        </View>

        {job.requirements && (
          <View className='job-detail__section'>
            <Text className='job-detail__section-title'>能力要求</Text>
            <Text className='job-detail__paragraph'>{job.requirements}</Text>
          </View>
        )}

        <View className='job-detail__section'>
          <Text className='job-detail__section-title'>{job.agent ? '发布经纪' : '发布球队'}</Text>
          <Text
            className='job-detail__team-link'
            onClick={() =>
              Taro.navigateTo({ url: job.agent ? `/pages/home/agent-detail/detail?id=${job.agent.id}` : `/pages/home/team-detail/detail?id=${job.team?.id}` })
            }
          >
            {job.agent?.name || job.team?.teamName}
          </Text>
        </View>
      </ScrollView>

      <View className='job-detail__footer'>
        <Button className='job-detail__footer-button' onClick={() => handleFavorite(job.id)}>
          {favorited ? '已收藏' : '收藏'}
        </Button>
        <Button className='job-detail__footer-button' type='primary' onClick={handleContact}>
          联系
        </Button>
      </View>
    </View>
  )
}
