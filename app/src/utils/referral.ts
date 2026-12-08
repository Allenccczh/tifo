import Taro from '@tarojs/taro'
import { getAuthSessionEpoch } from '@/stores/auth-session'

export const REFERRAL_PAGE = '/pages/common/referral/referral'

const STORAGE_KEY = 'tifo_pending_referrer'
const MAX_USER_ID = 0xffffffff
let referralEntry: { referrerId: number; epoch: number } | undefined

function parseReferrerId(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const id = Number(value)
  return Number.isInteger(id) && id >= 1 && id <= MAX_USER_ID ? id : null
}

function setPendingReferrer(referrerId: number) {
  try { Taro.setStorageSync(STORAGE_KEY, referrerId) } catch {}
}

export function rememberReferralEntry(value: unknown, signedIn: boolean, freshLaunch = false) {
  const referrerId = parseReferrerId(value)
  if (referrerId === null) return
  if (!signedIn) {
    setPendingReferrer(referrerId)
    return
  }
  // A cached token is not proof of login. Keep this invite in memory until the API checks it.
  const epoch = getAuthSessionEpoch()
  if (freshLaunch || referralEntry?.referrerId !== referrerId || referralEntry.epoch !== epoch) {
    referralEntry = { referrerId, epoch }
  }
}

export function captureReferralEntryCleanup() {
  const entry = referralEntry
  return () => {
    if (referralEntry === entry) referralEntry = undefined
  }
}

export function preserveReferralEntry(epoch: number) {
  if (referralEntry?.epoch !== epoch) return
  setPendingReferrer(referralEntry.referrerId)
  referralEntry = undefined
}

export function getPendingReferrer(): number | null {
  try {
    return parseReferrerId(Taro.getStorageSync(STORAGE_KEY))
  } catch {
    return null
  }
}

export function clearPendingReferrer() {
  try { Taro.removeStorageSync(STORAGE_KEY) } catch {}
}

export function referralSharePath(userId: number | null) {
  return userId ? `${REFERRAL_PAGE}?ref=${userId}` : REFERRAL_PAGE
}
