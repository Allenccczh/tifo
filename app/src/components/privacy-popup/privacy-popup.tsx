import { View, Text, Button } from '@tarojs/components'
import { Popup } from '@nutui/nutui-react-taro'
import { usePrivacyCheck } from '@/hooks/usePrivacyCheck'
import { PRIVACY_AGREE_BUTTON_ID, openPrivacyContract } from '@/utils/privacy'
import './privacy-popup.scss'

// 全局隐私授权弹窗：挂载于 App 根节点，仅 weapp 下在受保护接口被首次调用时出现。
// 「同意并继续」必须是带 open-type="agreePrivacyAuthorization" 的原生 button，
// 由微信记录授权状态并放行原接口。
export default function PrivacyPopup() {
  const { visible, agree, disagree } = usePrivacyCheck()

  return (
    <Popup visible={visible} position="bottom" round closeable={false} lockScroll>
      <View className="privacy-popup">
        <Text className="privacy-popup__title">用户隐私保护提示</Text>
        <View className="privacy-popup__body">
          <Text className="privacy-popup__text">
            感谢你使用踢否。在你使用微信登录、上传头像或图片等功能时，我们会在征得你同意后收集对应信息，用于账号登录与资料展示。在你点击「同意并继续」前，我们不会调用相关接口。
          </Text>
          <Text className="privacy-popup__text">
            你可阅读完整的
            <Text
              className="privacy-popup__link"
              onClick={openPrivacyContract}
            >
              《用户隐私保护指引》
            </Text>
            了解详情。
          </Text>
        </View>
        <View className="privacy-popup__actions">
          <Button className="privacy-popup__btn privacy-popup__btn--ghost" onClick={disagree}>
            暂不同意
          </Button>
          <Button
            className="privacy-popup__btn privacy-popup__btn--primary"
            id={PRIVACY_AGREE_BUTTON_ID}
            openType="agreePrivacyAuthorization"
            onAgreePrivacyAuthorization={agree}
          >
            同意并继续
          </Button>
        </View>
      </View>
    </Popup>
  )
}
