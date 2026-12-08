import { get, post } from '@/utils/request'
import type {
  CompetitionSuggestion,
  SubmitSuggestionPayload,
  ListResult,
} from '@/types'

export function submitCompetitionSuggestion(payload: SubmitSuggestionPayload) {
  return post<CompetitionSuggestion>('/competition-suggestions', payload)
}

export function getMyCompetitionSuggestions() {
  return get<ListResult<CompetitionSuggestion>>('/competition-suggestions/mine')
}
