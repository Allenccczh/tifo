import { get, post, put } from '@/utils/request'

export interface ReviewReminder {
  available: boolean
  enabled: boolean
  verified: boolean
  following: boolean
  name: string
}

const base = '/review-notifications'
export const getReminder = () => get<ReviewReminder>(base)
export const refreshReminder = () => post<ReviewReminder>(base + '/refresh', {})
export const updateReminder = (enabled: boolean, code?: string) => put<ReviewReminder>(base, { enabled, code })
