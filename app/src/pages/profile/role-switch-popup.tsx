import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Popup } from '@nutui/nutui-react-taro'
import { useAuthStore } from '@/stores/auth'
import { useShallow } from 'zustand/react/shallow'
import { ROLE_LABELS } from '@/types'
import type { Role } from '@/types'
import { getErrorMessage } from '@/utils/error'

type Props = {
  visible: boolean
  onClose: () => void
  onSwitchSuccess?: (userType: number) => void
}

// Roles a user can create/switch in the app (admin is granted via backend only).
const CREATABLE_ROLES: Array<Exclude<Role, 'admin'>> = ['player', 'team', 'agent']

const CREATE_URL: Record<Exclude<Role, 'admin'>, string> = {
  player: '/pages/profile/player/create/create',
  team: '/pages/profile/team/form/form',
  agent: '/pages/profile/agent/form',
}

export default function RoleSwitchPopup({ visible, onClose, onSwitchSuccess }: Props) {
  const { roles, activeRole, activateRole } = useAuthStore(
    useShallow((s) => ({ roles: s.roles, activeRole: s.activeRole, activateRole: s.activateRole })),
  )

  const handleSwitch = async (role: Role) => {
    // Admin is a capability, not a switchable profile view: jump to admin entry.
    if (role === 'admin') {
      onClose()
      Taro.navigateTo({ url: '/pages/admin-landing/admin-landing' })
      return
    }

    if (role === activeRole) { onClose(); return }

    try {
      const userType = await activateRole(role)
      onSwitchSuccess?.(userType)
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '切换失败'), icon: 'none' })
    }
    onClose()
  }

  const handleCreate = (role: Exclude<Role, 'admin'>) => {
    onClose()
    Taro.navigateTo({ url: CREATE_URL[role] })
  }

  // Owned roles (excluding admin which has its own entry) come first as
  // switchable items; creatable roles the user doesn't have yet show as
  // "create" entries so a zero-identity user has a clear path in.
  const ownedSwitchable = roles.filter((r) => r !== 'admin')
  const creatable = CREATABLE_ROLES.filter((r) => !roles.includes(r))

  return (
    <Popup visible={visible} position="bottom" onClose={onClose}>
      <View className="role-popup">
        <View className="role-popup__title">选择角色</View>
        {ownedSwitchable.map((role) => (
          <View
            key={role}
            className={`role-popup__item${activeRole === role ? ' role-popup__item--active' : ''}`}
            onClick={() => handleSwitch(role)}
          >
            {ROLE_LABELS[role]}
          </View>
        ))}
        {roles.includes('admin') && (
          <View
            className="role-popup__item"
            onClick={() => handleSwitch('admin')}
          >
            {ROLE_LABELS.admin}
          </View>
        )}
        {creatable.map((role) => (
          <View
            key={role}
            className="role-popup__item role-popup__item--create"
            onClick={() => handleCreate(role)}
          >
            + 创建{ROLE_LABELS[role]}角色
          </View>
        ))}
      </View>
    </Popup>
  )
}
