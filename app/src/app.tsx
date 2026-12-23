import { registerAppUpdate } from './utils/app-update'
import { ensureServerConfig } from './utils/server-config'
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
    authStore.getState().rehydrate()
    void ensureServerConfig().then((cfg) => {
      console.log('[startup] server config', {
        source: cfg.source,
        serverUrl: cfg.serverUrl,
        apiUrl: cfg.apiBaseUrl,
        uploadUrl: `${cfg.apiBaseUrl}/files/upload`,
        wsUrl: cfg.wsBaseUrl,
      })
    })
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
