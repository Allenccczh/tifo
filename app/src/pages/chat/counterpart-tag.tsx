import { Tag } from '@nutui/nutui-react-taro'
import { UserType, USER_TYPE_LABELS } from '@/types/user'
import { counterpartKind } from './counterpart'
import type { ChatCounterpart } from '@/types'

const KIND_TAG = {
  player: { type: 'primary', label: USER_TYPE_LABELS[UserType.Player] },
  team: { type: 'success', label: USER_TYPE_LABELS[UserType.Team] },
  agent: { type: 'info', label: USER_TYPE_LABELS[UserType.Agent] },
} as const

/** Small 球员/球队 type badge for a chat counterpart. Renders nothing when the role is unknown. */
export default function CounterpartTypeTag({ counterpart }: { counterpart?: ChatCounterpart | null }) {
  const kind = counterpartKind(counterpart)
  if (!kind) return null
  const { type, label } = KIND_TAG[kind]
  return <Tag type={type} plain>{label}</Tag>
}
