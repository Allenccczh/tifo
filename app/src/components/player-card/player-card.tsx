import { Tag } from '@nutui/nutui-react-taro'
import type { PlayerProfile } from '@/types'
import { parseJsonArray } from '@/utils/helpers'
import { getActivityLabel } from '@/utils/dateTime'
import EntityCard from '@/components/entity-card/entity-card'
import { isMunicipality } from '@/components/location-picker/native-region-picker'

type PlayerCardProps = {
  player: PlayerProfile
  onClick?: () => void
}

function PlayerCard({ player, onClick }: PlayerCardProps) {
  const residence = player.residenceLocation?.trim()
  const positions = player.positions ?? []
  const posText = positions.slice(0, 2).map((p) => p.position.name).filter(Boolean).join(' / ')
  const metrics = [
    player.height > 0 ? `${player.height}cm` : '',
    player.weight > 0 ? `${player.weight}kg` : '',
  ].filter(Boolean).join(' · ')

  const province = isMunicipality(`${player.hukouProvince}市`) ? `${player.hukouProvince}市` : player.hukouProvince
  const hukou = [province, isMunicipality(province) ? '' : player.hukouCity].filter(Boolean).join(' ')
  const desc = [`户籍地：${hukou || '未填写'}`, posText, metrics].filter(Boolean).join(' | ')
  const matchTags = parseJsonArray(player.matchTypes).slice(0, 3)
  const availabilityTags = parseJsonArray(player.availabilityTypes).slice(0, 3)
  const tags = [
    ...matchTags.map((t) => ({ label: t, type: 'primary' as const, plain: true })),
    ...availabilityTags.map((t) => ({ label: t, type: 'success' as const, plain: true })),
  ]

  return (
    <EntityCard
      domain='player'
      name={player.realName}
      desc={desc}
      badge={player.careerStatus ? <Tag type="primary">{player.careerStatus}</Tag> : undefined}
      tags={tags}
      avatarUrl={player.user?.avatarUrl}
      isVerified={player.isVerified}
      avatarName={player.realName}
      activityLabel={getActivityLabel(player.user?.lastActiveAt)}
      location={residence ? `常住：${residence}` : undefined}
      onClick={onClick}
    />
  )
}

export default PlayerCard
