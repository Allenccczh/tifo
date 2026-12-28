import { registerAppUpdate } from './utils/app-update'
import { ensureServerConfig } from './utils/server-config'
import Taro, { useLaunch, useDidShow } from '@tarojs/taro'
import { authStore } from './stores/auth'
import { recordActivity } from './services/auth.service'
import { captureReferralEntryCleanup, REFERRAL_PAGE, rememberReferralEntry } from './utils/referral'
import { rememberProfileReview } from './utils/profile-review-route'
import ErrorBoundary from './components/error-boundary/error-boundary'
import './utils/globalShare'
import "@nutui/nutui-react-taro/dist/styles/theme-default.scss"
import './app.scss'

const PUBLIC_LAUNCH_PREFIXES = [
  'pages/home/',
  'pages/common/introduction/',
]

const PUBLIC_LAUNCH_PAGES = new Set([
  'pages/profile/profile',
  'pages/common/referral/referral',
  'pages/common/about/about',
  'pages/common/terms/terms',
  'pages/common/privacy/privacy',
  'pages/common/contact/contact',
])

function normalizeLaunchPath(path?: string) {
  return (path ?? '').split(/[?#]/)[0].replace(/^\//, '')
}

function isPublicLaunchPath(path: string) {
  return !path || PUBLIC_LAUNCH_PAGES.has(path) || PUBLIC_LAUNCH_PREFIXES.some((prefix) => path.startsWith(prefix))
}

function rememberReferralLaunch(options: Taro.getLaunchOptionsSync.LaunchOptions | undefined, signedIn: boolean) {
  if (normalizeLaunchPath(options?.path) === REFERRAL_PAGE.slice(1)) {
    rememberReferralEntry(options?.query?.ref, signedIn, true)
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
    if (process.env.TARO_APP_LOCAL_MOCK === '1') authStore.getState().setAuth({ token: 'offline-only', userId: 101, nickname: '林远', userType: 1, roles: ['player', 'team'], activeRole: 'player', isGuest: false, phone: null, avatarUrl: null })
    else void ensureServerConfig().then((cfg) => {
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
    const path = normalizeLaunchPath(options?.path)
    rememberReferralLaunch(options, signedIn)
    if (!signedIn && !isPublicLaunchPath(path)) {
      rememberProfileReview(path, options?.query)
      // H5 installs its route listener after onLaunch.
      Taro.nextTick(() => { Taro.reLaunch({ url: '/pages/profile/profile' }) })
    }
  })

  return <ErrorBoundary>{props.children}</ErrorBoundary>
}

export default App
