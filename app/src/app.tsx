import { registerAppUpdate } from './utils/app-update'
import Taro, { useLaunch, useDidShow } from '@tarojs/taro'
import { authStore } from './stores/auth'
import { recordActivity } from './services/auth.service'
import { captureReferralEntryCleanup, REFERRAL_PAGE, rememberReferralEntry } from './utils/referral'
import { rememberMatchDetail } from './utils/match-detail-route'
import { rememberProfileReview } from './utils/profile-review-route'
import ErrorBoundary from './components/error-boundary/error-boundary'
import './utils/globalShare'
import "@nutui/nutui-react-taro/dist/styles/theme-default.scss"
import './app.scss'

function rememberReferralLaunch(options: Taro.getLaunchOptionsSync.LaunchOptions | undefined, signedIn: boolean) {
  if (options?.path?.replace(/^\//, '') === REFERRAL_PAGE.slice(1)) {
    rememberReferralEntry(options.query?.ref, signedIn, true)
  }
}

function App(props) {
  useDidShow((options) => {
    const { token, isGuest } = authStore.getState()
    const signedIn = Boolean(token && !isGuest)
    rememberReferralLaunch(options, signedIn)
    if (signedIn) {
      const clearEntry = captureReferralEntryCleanup()
      void recordActivity().then(clearEntry).catch(() => {})
    }
  })
  useLaunch((options) => {
    registerAppUpdate()
    const apiUrl = process.env.TARO_APP_SERVER_API_PATH || ''
    console.log('[startup] server config', {
      serverUrl: process.env.TARO_APP_SERVER_URL || '',
      apiUrl,
      uploadUrl: `${apiUrl}/files/upload`,
      wsUrl: process.env.TARO_APP_SERVER_WS_URL || '',
    })
    authStore.getState().rehydrate()
    if (process.env.TARO_APP_LOCAL_MOCK === '1') authStore.getState().setAuth({ token: 'offline-only', userId: 101, nickname: '林远', userType: 1, roles: ['player', 'team'], activeRole: 'player', isGuest: false, phone: null, avatarUrl: null })
    const { token, isGuest } = authStore.getState()
    const signedIn = Boolean(token && !isGuest)
    const path = options.path.replace(/^\//, '')
    rememberReferralLaunch(options, signedIn)
    if (!signedIn && path !== 'pages/profile/profile') {
      rememberMatchDetail(path, options.query)
      rememberProfileReview(path, options.query)
      // H5 installs its route listener after onLaunch.
      Taro.nextTick(() => { Taro.reLaunch({ url: '/pages/profile/profile' }) })
    }
  })

  return <ErrorBoundary>{props.children}</ErrorBoundary>
}

export default App
