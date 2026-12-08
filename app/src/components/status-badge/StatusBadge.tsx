import { Text } from '@tarojs/components'
import './status-badge.scss'

export type OutcomeState = 'pending' | 'accepted' | 'rejected'

const LABEL: Record<OutcomeState, string> = {
  pending: '待处理',
  accepted: '已通过',
  rejected: '已拒绝',
}

type Props = {
  state: OutcomeState
  text?: string
}

export default function StatusBadge({ state, text }: Props) {
  return <Text className={`status-badge status-badge--${state}`}>{text ?? LABEL[state]}</Text>
}
