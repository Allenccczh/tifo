import type { ProColumns } from '@ant-design/pro-components'
import { getPlayers } from '@/services/admin'
import type { PlayerProfile } from '@/types/player'
import AuditTable from '../AuditTable'

const columns: ProColumns<PlayerProfile>[] = [
  { title: '姓名', dataIndex: 'realName' },
  { title: '手机', dataIndex: ['user', 'phone'] },
  { title: '性别', dataIndex: 'gender', valueEnum: { 1: '男', 2: '女' }, width: 60 },
  { title: '出生日期', dataIndex: 'birthDate', valueType: 'date' },
]

export default function PlayerAuditListPage() {
  return <AuditTable title="球员审核" columns={columns} load={getPlayers} />
}
