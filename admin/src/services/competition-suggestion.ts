import request from './request'
import type { PaginatedResult } from '@/types/api'

export type SuggestionStatus = 'pending' | 'approved' | 'rejected'

export interface CompetitionRef {
  id: number
  name: string
}

export interface SuggestionRow {
  id: number
  name: string
  region?: string | null
  note?: string | null
  status: SuggestionStatus
  competitionId?: number | null
  reviewNote?: string | null
  reviewedAt?: string | null
  createdAt: string
  user?: { id: number; nickname?: string | null; phone?: string | null }
  competition?: CompetitionRef | null
  reviewer?: { id: number; nickname?: string | null } | null
  similarCompetitions: CompetitionRef[]
  hasExactMatch: boolean
}

export interface ApproveSuggestionPayload {
  mode: 'merge' | 'create'
  competitionId?: number
  name?: string
  type?: string
  level?: string
  parentId?: number
  sortOrder?: number
  reviewNote?: string
}

export function getCompetitionSuggestions(params: {
  status?: SuggestionStatus
  page?: number
  pageSize?: number
}): Promise<PaginatedResult<SuggestionRow>> {
  return request.get('/admin/competition-suggestions', { params })
}

export function approveCompetitionSuggestion(id: number, data: ApproveSuggestionPayload) {
  return request.post(`/admin/competition-suggestions/${id}/approve`, data)
}

export function rejectCompetitionSuggestion(id: number, reviewNote?: string) {
  return request.post(`/admin/competition-suggestions/${id}/reject`, { reviewNote })
}
