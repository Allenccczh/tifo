export type SuggestionStatus = 'pending' | 'approved' | 'rejected'

export interface CompetitionSuggestion {
  id: number
  userId: number
  name: string
  region?: string | null
  note?: string | null
  status: SuggestionStatus
  competitionId?: number | null
  reviewNote?: string | null
  reviewedAt?: string | null
  createdAt: string
  updatedAt: string
  competition?: { id: number; name: string } | null
}

export interface SubmitSuggestionPayload {
  name: string
  region?: string
  note?: string
}
