import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { Job, Position } from '@/types'
import { kindLabel, state, labels, salary, countText, positionText, trialText } from '@/utils/recruitment'
import './job-card.scss'

export default function JobCard({
  job,
  onClick,
  positions = [],
}: {
  job: Job
  onClick?: () => void
  positions?: Position[]
}) {
  const r = job.recruitment || {}
  const tags = [kindLabel(r.kind), ...labels(r, 'events'), ...labels(r, 'squads')].filter(Boolean)
  const region = [job.locationProvince, job.locationCity].filter(Boolean).join('·')
  return (
    <View
      className="job-card"
      onClick={onClick || (() => Taro.navigateTo({ url: '/pages/home/job-detail/detail?id=' + job.id }))}
    >
      <View className="job-card__header">
        <Text className="job-card__title">{job.title}</Text>
        <Text className="job-card__salary">{state(job)}</Text>
      </View>
      <View className="job-card__team">
        {job.agent?.name || job.team?.teamName}
        {job.team?.isVerified ? '　✓ 已认证' : ''}
      </View>
      <View className="job-lines">
        {tags.map((tag) => (
          <Text className="job-chip" key={tag}>
            {tag}
          </Text>
        ))}
        <View>
          {[region, positionText(job, positions), countText(job), salary(job)].filter(Boolean).join(' ｜ ')}
        </View>
        {!!trialText(r) && <View>试训时间　{trialText(r)}</View>}
        {job.deadline && <View className="job-end">报名截止　{job.deadline.slice(0, 10)}</View>}
      </View>
    </View>
  )
}
