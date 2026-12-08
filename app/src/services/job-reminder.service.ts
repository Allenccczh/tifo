import type { Job, JobReminderFilters } from '@/types/job'
import { del, get, post, put } from '@/utils/request'

export type JobReminderState = { mode: 'off' } | {
  mode: 'wechat'
  templateId: string
  filters: JobReminderFilters | null
  available: boolean
  sending: boolean
  lastOutcome?: 'sent' | 'rejected' | 'failed' | 'unconfirmed' | null
}

export type JobReminderDecision = {
  attemptId: string
  templateId: string
  decision: 'accept' | 'reject'
  filters: JobReminderFilters
}

const base = '/job-reminder'
export const getJobReminder = () => get<JobReminderState>(base)
export const recordJobReminder = (decision: JobReminderDecision & { code: string }) =>
  post<JobReminderState>(`${base}/decision`, decision)
export const updateJobReminder = (filters: JobReminderFilters) => put<JobReminderState>(`${base}/filters`, filters)
export const cancelJobReminder = () => del<JobReminderState>(base)
export const getReminderJob = (id: number) => get<Job>(`${base}/jobs/${id}`)
