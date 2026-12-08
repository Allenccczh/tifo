import { del, get, post, put } from '@/utils/request'

export type TeamMatchReminderStatus = { enabled: false } | {
  enabled: true
  templateId: string
  available: boolean
  sending: boolean
  teamId: number | null
  teamName: string | null
  lastOutcome: string | null
}

export type TeamMatchReminderDecision = {
  teamId: number
  templateId: string
  attemptId: string
  decision: 'accept' | 'reject'
}

const base = '/team-match-reminder'
export const getTeamMatchReminder = () => get<TeamMatchReminderStatus>(base)
export const saveTeamMatchDecision = (data: TeamMatchReminderDecision & { code: string }) =>
  post<TeamMatchReminderStatus>(`${base}/decision`, data)
export const switchTeamMatchReminder = (teamId: number) => put<TeamMatchReminderStatus>(`${base}/team`, { teamId })
export const cancelTeamMatchReminder = (teamId: number) => del<TeamMatchReminderStatus>(`${base}/team/${teamId}`)
