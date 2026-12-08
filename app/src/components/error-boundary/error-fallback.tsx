import Taro from '@tarojs/taro'
import { View, Text, Button } from '@tarojs/components'
import { IconWhistle } from '@/components/icons/tifo-icons'
import './error-boundary.scss'

type ErrorFallbackProps = {
  error?: Error
  onReset: () => void
}

// 仅在开发构建展示原始错误信息，避免向用户泄露内部细节。
// 与 app.config.ts / app-tabbar.tsx 的开发工具开关一致，采用 fail-closed 判断：
// config/index.ts 把 'development' 以外的任何值都当作生产构建，所以未固定或未知的
// NODE_ENV（staging、ci 等）必须同样隐藏错误详情。
const showErrorDetail = process.env.NODE_ENV === 'development'

/**
 * 错误边界的兜底视图：足球「暂停」隐喻 + 品牌样式，提供重试与返回首页。
 */
function ErrorFallback({ error, onReset }: ErrorFallbackProps) {
  // 先让 reLaunch 把崩溃页面换出，再 onReset 清除错误态；
  // 否则同步重置会立即重渲染仍然崩溃的当前页面，导致回到首页后兜底页残留。
  const goHome = () => {
    Taro.reLaunch({ url: '/pages/home/home', complete: onReset })
  }

  return (
    <View className="error-fallback page-container">
      <View className="error-fallback__card">
        <View className="error-fallback__art">
          <IconWhistle size={44} color="var(--tifo-color-brand-accent)" />
        </View>
        <Text className="error-fallback__title">比赛暂停了</Text>
        <Text className="error-fallback__description">页面遇到了一点小状况，喘口气再重新上场吧。</Text>
        {showErrorDetail && error?.message ? <Text className="error-fallback__detail">{error.message}</Text> : null}
        <View className="error-fallback__actions">
          <Button
            className="error-fallback__btn error-fallback__btn--primary"
            hoverClass="error-fallback__btn--hover"
            onClick={onReset}
          >
            重新加载
          </Button>
          <Button
            className="error-fallback__btn error-fallback__btn--ghost"
            hoverClass="error-fallback__btn--hover"
            onClick={goHome}
          >
            返回首页
          </Button>
        </View>
      </View>
    </View>
  )
}

export default ErrorFallback
