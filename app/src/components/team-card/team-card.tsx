import { Tag } from '@nutui/nutui-react-taro'
import { formatRegion } from '@/utils/region'
import type { TeamCardData } from '@/types/team'
import { getRegistrationSubjects } from '@/utils/helpers'
import EntityCard from '@/components/entity-card/entity-card'

type TeamCardProps = {
  team: TeamCardData
  onClick?: () => void
}

function TeamCard({ team, onClick }: TeamCardProps) {
  const registrationTypes = getRegistrationSubjects(team)

  const nameParts = [team.teamName]
  if (team.teamShortName) nameParts.push(`(${team.teamShortName})`)

  const desc = [team.locationProvince, team.competitionName].filter(Boolean).join(' | ')

  const tags = registrationTypes.map((t) => ({ label: String(t), type: 'info' as const, plain: true }))

  return (
    <EntityCard
      domain='team'
      name={nameParts.join('')}
      desc={desc}
      badge={<Tag type="info">球队</Tag>}
      tags={tags}
      avatarUrl={team.logoUrl}
      isVerified={team.isVerified}
      avatarName={team.teamName}
      footerLabel={team.homeStadium || team.teamName}
      location={formatRegion(team)}
      onClick={onClick}
    />
  )
}

export default TeamCard
