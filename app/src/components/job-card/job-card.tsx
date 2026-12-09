import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Tag } from '@nutui/nutui-react-taro'
import { formatJobRegion } from '@/utils/job-region'
import type { Job } from '@/types'
import './job-card.scss'

interface JobCardProps {
  job: Job
  onClick?: () => void
}

function formatSalary(job: Job) {
  if (job.salaryMin == null && job.salaryMax == null) return '面议'
  const unit = job.salaryUnit === 'match' ? '/场' : job.salaryUnit === 'season' ? '/季' : '/月'
  if (job.salaryMin != null && job.salaryMax != null) {
    return `${job.salaryMin}-${job.salaryMax}${unit}`
  }
  const val = job.salaryMin ?? job.salaryMax
  return `${val}${unit}`
}

export default function JobCard({ job, onClick }: JobCardProps) {
  const region = formatJobRegion(job)
  const handleTap = () => {
    if (onClick) {
      onClick()
      return
    }
    Taro.navigateTo({ url: `/pages/home/job-detail/detail?id=${job.id}` })
  }

  return (
    <View className='job-card' onClick={handleTap}>
      <View className='job-card__header'>
        <Text className='job-card__title'>{job.title}</Text>
        <Text className='job-card__salary'>{formatSalary(job)}</Text>
      </View>
      <View className='job-card__team'>
        <Text>{job.agent?.name || job.team?.teamName || '-'}</Text>
      </View>
      <View className='job-card__meta'>
        {region && <Tag type='primary'>{region}</Tag>}
        <Tag>招 {job.headcount} 人</Tag>
        {job.deadline && (
          <Text className='job-card__deadline'>截止 {job.deadline.slice(0, 10)}</Text>
        )}
      </View>
    </View>
  )
}
