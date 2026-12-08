import { useState, useCallback } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Empty } from '@nutui/nutui-react-taro'
import { getMyJobs, closeJob, deleteJob } from '@/services/job.service'
import { authStore } from '@/stores/auth'
import { getActiveTeamId } from '@/utils/teamContext'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import { jobReviewSubmissionRoute } from '@/utils/profile-review-route'
import { useGuestGuard } from '@/utils/guestGuard'
import type { Job } from '@/types'
import './jobs.scss'

const STATUS_LABEL: Record<Job['status'], string> = {
  draft: '草稿',
  published: '招募中',
  closed: '已关闭',
}

export default function TeamJobsPage() {
  const [items, setItems] = useState<Job[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  const load = useCallback(async () => {
    const { items: jobs } = await getMyJobs(authStore.getState().activeRole === 'agent' ? undefined : getActiveTeamId())
    setItems(jobs)
    setLoaded(true)
  }, [])

  useDidShow(() => {
    void (async () => {
      if (await checkGuest()) return
      await load()
    })()
  })

  const handleRowTap = (job: Job) => {
    Taro.navigateTo({
      url: `/pages/profile/team/job-applicants/job-applicants?jobId=${job.id}&title=${encodeURIComponent(job.title)}`,
    })
  }

  const handleEdit = (job: Job) => {
    Taro.navigateTo({ url: `/pages/profile/team/job-form/job-form?id=${job.id}` })
  }

  const handleClose = async (job: Job) => {
    const { confirm } = await Taro.showModal({ title: '完结职位', content: `确认完结「${job.title}」？完结后将不再展示给球员。` })
    if (!confirm) return
    try {
      await executeWithLoading('处理中...', () => closeJob(job.id))
      Taro.showToast({ title: '已完结', icon: 'success' })
      await load()
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '操作失败'), icon: 'none' })
    }
  }

  const handleDelete = async (job: Job) => {
    const { confirm } = await Taro.showModal({ title: '删除职位', content: `确认删除「${job.title}」？删除后不可恢复。` })
    if (!confirm) return
    try {
      await executeWithLoading('删除中...', () => deleteJob(job.id))
      Taro.showToast({ title: '已删除', icon: 'success' })
      setItems((prev) => prev.filter((j) => j.id !== job.id))
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '删除失败'), icon: 'none' })
    }
  }

  if (!loaded) return <View className='team-jobs__loading'>加载中…</View>

  if (items.length === 0) {
    return (
      <View className='team-jobs'>
        <Empty title='还没有发布职位' description='去“发布职位”招募合适的球员' />
      </View>
    )
  }

  return (
    <View className='team-jobs'>
      {items.map((job) => (
        <View key={job.id} className='team-jobs__card'>
          <View className='team-jobs__row' onClick={() => handleRowTap(job)}>
            <View className='team-jobs__main'>
              <Text className='team-jobs__title'>{job.title}</Text>
              <Text className='team-jobs__subtitle'>
                {STATUS_LABEL[job.status]} · {job.createdAt.slice(0, 10)}
              </Text>
            </View>
            <View className='team-jobs__meta'>
              {(job.unreadCount ?? 0) > 0 && (
                <Text className='team-jobs__badge'>{job.unreadCount} 新</Text>
              )}
              <Text className='team-jobs__count'>{job._count?.applications ?? 0}</Text>
              <Text className='team-jobs__count-label'>投递</Text>
            </View>
          </View>
          <View className='team-jobs__actions'>
            {job.canSubscribeJobReview && process.env.TARO_ENV === 'weapp' && (
              <Text className='team-jobs__action' onClick={() => Taro.navigateTo({ url: jobReviewSubmissionRoute(job.id) })}>审核结果提醒</Text>
            )}
            <Text className='team-jobs__action' onClick={() => handleEdit(job)}>编辑</Text>
            {job.status === 'published' && (
              <Text className='team-jobs__action' onClick={() => handleClose(job)}>完结</Text>
            )}
            <Text className='team-jobs__action team-jobs__action--danger' onClick={() => handleDelete(job)}>删除</Text>
          </View>
        </View>
      ))}
    </View>
  )
}
