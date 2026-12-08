import { ScrollView, Text, View } from '@tarojs/components'
import { Button, Popup } from '@nutui/nutui-react-taro'
import AvatarPicker from './avatar-picker'
import type { AvatarSelection } from './use-profile-avatar'

const AVATAR_OPTIONS = [
  { album: true, title: '从相册上传', detail: '上传高清原图' },
  { album: false, title: '使用微信头像', detail: '默认低清头像' },
]

type Props = {
  saving: boolean
  editing?: boolean
  onSelect: (selection: AvatarSelection) => void
  onSkip: () => void
}

export default function AvatarSetupPopup({ saving, editing, onSelect, onSkip }: Props) {
  return (
    <Popup visible position="bottom" round lockScroll closeOnOverlayClick={!!editing && !saving} onClose={onSkip}>
      <View className="profile-avatar-setup">
        <Text className="profile-avatar-setup__title">{editing ? '更换头像' : '设置你的头像'}</Text>
        <ScrollView className="profile-avatar-setup__options" scrollY>
          {AVATAR_OPTIONS.map(({ album, title, detail }) => (
            <AvatarPicker
              key={title}
              className={`profile-avatar-setup__option${album ? ' profile-avatar-setup__option--album' : ''}`}
              album={album}
              disabled={saving}
              onSelect={onSelect}
            >
              <Text className="profile-avatar-setup__label">{title}</Text>
              <Text className="profile-avatar-setup__detail">{detail}</Text>
            </AvatarPicker>
          ))}
        </ScrollView>
        <View className="profile-avatar-setup__footer">
          {saving && <Text className="profile-avatar-setup__status">正在保存头像…</Text>}
          <Button fill="none" size="large" block disabled={saving} onClick={onSkip}>{editing ? '取消' : '暂不设置'}</Button>
        </View>
      </View>
    </Popup>
  )
}
