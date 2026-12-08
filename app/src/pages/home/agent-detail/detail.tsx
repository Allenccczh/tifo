import { useState } from 'react'
import { View, Image } from '@tarojs/components'
import { useLoad } from '@tarojs/taro'
import { CellGroup, Cell } from '@nutui/nutui-react-taro'
import EntityCard from '@/components/entity-card/entity-card'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getAgentById } from '@/services/agent.service'
import { AGENT_SUBJECT_LABELS, type AgentProfile } from '@/types/agent'
import { previewImage } from '@/utils/preview'
import { resolveFileUrl } from '@/utils/request'

export default function AgentDetail() {
  const [profile, setProfile] = useState<AgentProfile>()
  const [unavailable, setUnavailable] = useState(false)
  useLoad(async (options) => {
    try { setProfile(await getAgentById(Number(options.id))) } catch { setUnavailable(true) }
  })
  if (unavailable) return <TifoEmpty title='经纪资料不可查看' />
  if (!profile) return <View className='page-container'>加载中…</View>
  const images = (urls: string[]) => urls.map((url) => (
    <Image key={url} src={resolveFileUrl(url)} mode='aspectFill' style={{ width: 80, height: 80, marginRight: 8 }}
      onClick={() => previewImage(urls, url)} />
  ))

  return (
    <View className='page-container'>
      <EntityCard domain='team' name={profile.name} avatarName={profile.name} avatarUrl={profile.user?.avatarUrl || undefined}
        isVerified={profile.isVerified}
        footerLabel={AGENT_SUBJECT_LABELS[profile.subjectType]} location={profile.locationCity} />
      <CellGroup title='基础信息'>
        <Cell title='注册主体' extra={AGENT_SUBJECT_LABELS[profile.subjectType]} />
        <Cell title='所在地' extra={[profile.locationProvince, profile.locationCity].filter(Boolean).join(' ')} />
        {profile.nationality && <Cell title='国籍' extra={profile.nationality} />}
        {profile.gender && <Cell title='性别' extra={profile.gender === 1 ? '男' : '女'} />}
        {profile.foundedYear && <Cell title='成立年份' extra={String(profile.foundedYear)} />}
        {profile.description && <Cell title='简介' description={profile.description} />}
      </CellGroup>
      {profile.resources.length > 0 && (
        <CellGroup title='赛事球队资源'>{profile.resources.map((value, index) => <Cell key={index} title={value} />)}</CellGroup>
      )}
      {profile.socialQrUrl && <CellGroup title='社交二维码'><Cell>{images([profile.socialQrUrl])}</Cell></CellGroup>}
      {profile.galleryUrls.length > 0 && <CellGroup title='展示相册'><Cell>{images(profile.galleryUrls)}</Cell></CellGroup>}
    </View>
  )
}
