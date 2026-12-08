import { registerAppUpdate } from './utils/app-update'
import { useEffect } from 'react'
import Taro, { useLaunch, useDidShow, useDidHide } from '@tarojs/taro'
import { authStore } from './stores/auth'
import { recordActivity } from './services/auth.service'
import { rememberJobReminder } from './utils/job-reminder-route'
import { captureReferralEntryCleanup, REFERRAL_PAGE, rememberReferralEntry } from './utils/referral'
import { rememberMatchReminder } from './utils/match-reminder-route'
import { rememberProfileReview } from './utils/profile-review-route'
import ErrorBoundary from './components/error-boundary/error-boundary'
import PrivacyPopup from './components/privacy-popup/privacy-popup'
import { rememberChatReminder, setChatReminderVisibility, watchChatReminderAccount } from './utils/chat-reminder'
import './utils/globalShare'
import "@nutui/nutui-react-taro/dist/styles/theme-default.scss"
import './app.scss'

function rememberReferralLaunch(options: Taro.getLaunchOptionsSync.LaunchOptions | undefined, signedIn: boolean) {
  if (options?.path?.replace(/^\//, '') === REFERRAL_PAGE.slice(1)) {
    rememberReferralEntry(options.query?.ref, signedIn, true)
  }
}

function App(props) {
  useEffect(() => {
    return watchChatReminderAccount()
  }, [])
  useDidShow((options) => {
    const { token, isGuest } = authStore.getState()
    const signedIn = Boolean(token && !isGuest)
    rememberReferralLaunch(options, signedIn)
    if (process.env.TARO_ENV === 'weapp') setChatReminderVisibility(true)
    if (signedIn) {
      const clearEntry = captureReferralEntryCleanup()
      void recordActivity().then(clearEntry).catch(() => {})
    }
  })
  useDidHide(() => {
    if (process.env.TARO_ENV === 'weapp') setChatReminderVisibility(false)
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
    const { token, isGuest } = authStore.getState()
    const signedIn = Boolean(token && !isGuest)
    const path = options.path.replace(/^\//, '')
    rememberReferralLaunch(options, signedIn)
    if (!signedIn && path !== 'pages/profile/profile') {
      rememberMatchReminder(path, options.query)
      rememberProfileReview(path, options.query)
      rememberJobReminder(path, options.query)
      if (path === 'pages/chat/list/list') rememberChatReminder(options.query)
      // H5 installs its route listener after onLaunch.
      Taro.nextTick(() => { Taro.reLaunch({ url: '/pages/profile/profile' }) })
    }
  })

  return (
    <ErrorBoundary>
      {props.children}
      <PrivacyPopup />
    </ErrorBoundary>
  )
}

export default App
