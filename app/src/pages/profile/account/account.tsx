import { Fragment } from 'react'
import ReviewReminderView from '@/components/review-reminder/review-reminder'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { CellGroup, Cell } from '@nutui/nutui-react-taro'
import { ACCOUNT_SECTION } from '../profile-grid-config'
import './account.scss'

export default function AccountPage() {
  const isH5 = process.env.TARO_ENV === 'h5'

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
        {ACCOUNT_SECTION.map((item) => (
          <Fragment key={item.key}>
            <Cell
              title={
                <Text className={item.danger ? 'account-cell--danger' : undefined}>
                  {item.title}
                </Text>
              }
              description={item.description}
              clickable
              extra={<Text>›</Text>}
              onClick={() => handleClick(item)}
            />
            {item.key === 'password' && <ReviewReminderView settings />}
          </Fragment>
        ))}
      </CellGroup>
    </View>
  )
}
