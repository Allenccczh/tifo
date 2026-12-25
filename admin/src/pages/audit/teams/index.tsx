import type { ProColumns } from '@ant-design/pro-components'
import { getTeams } from '@/services/admin'
import type { TeamProfile } from '@/types/team'
import AuditTable from '../AuditTable'

const columns: ProColumns<TeamProfile>[] = [
  { title: '球队名', dataIndex: 'teamName' },
  { title: '简称', dataIndex: 'teamShortName' },
  { title: '省份', dataIndex: 'locationProvince' },
  { title: '城市', dataIndex: 'locationCity' },
]

export default function TeamAuditListPage() {
  return <AuditTable title="球队审核" columns={columns} load={getTeams} />
}
