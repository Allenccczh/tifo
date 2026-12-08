import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { CellGroup, Cell } from '@nutui/nutui-react-taro'
import { manageChatReminder, refreshChatReminder } from '@/utils/chat-reminder'
import { ACCOUNT_SECTION } from '../profile-grid-config'
import './account.scss'

export default function AccountPage() {
  const isH5 = process.env.TARO_ENV === 'h5'
  const isWeapp = process.env.TARO_ENV === 'weapp'
  useDidShow(() => { if (isWeapp) void refreshChatReminder() })

  // weappOnly rows stay visible on H5 so the feature is discoverable, but tapping
  // one explains why it can't run here instead of navigating to a dead end
  // (更新密码 needs a WeChat phoneCode that H5 has no way to obtain).
  const handleClick = (item: (typeof ACCOUNT_SECTION)[number]) => {
    if (item.weappOnly && isH5) {
      Taro.showModal({
        title: item.title,
        content: '该功能需微信手机号授权，请在微信小程序中操作。',
        showCancel: false,
        confirmText: '知道了',
      })
      return
    }
    Taro.navigateTo({ url: item.url })
  }

  return (
    <View className="account-page page-container">
      <CellGroup>
        {isWeapp && <Cell title="私聊提醒" isLink onClick={() => {
          void manageChatReminder().catch(() => Taro.showToast({ title: '暂时无法更新提醒', icon: 'none' }))
        }} />}
        {ACCOUNT_SECTION.map((item) => (
          <Cell
            key={item.key}
            title={
              <Text className={item.danger ? 'account-cell--danger' : undefined}>
                {item.title}
              </Text>
            }
            description={item.description}
            isLink
            onClick={() => handleClick(item)}
          />
        ))}
      </CellGroup>
    </View>
  )
}
