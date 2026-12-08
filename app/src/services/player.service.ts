import { get, post, put } from '@/utils/request'
import type {
  PlayerProfile,
  CreatePlayerPayload,
  UpdatePlayerPayload,
  PlayerFilterParams,
  PaginatedResult,
  PlayerLookupResult,
  PlayerIdentityVerificationStatus,
} from '@/types'

export function createPlayer(data: CreatePlayerPayload): Promise<PlayerProfile> {
  return post<PlayerProfile>('/players', data)
}

export function lookupPlayers(keyword: string): Promise<{ items: PlayerLookupResult[] }> {
  return get<{ items: PlayerLookupResult[] }>('/players/lookup', { keyword })
}

export function getMyPlayer(): Promise<PlayerProfile | null> {
  return get<PlayerProfile | null>('/players/me')
}

export function updateMyPlayer(data: UpdatePlayerPayload): Promise<PlayerProfile> {
  return put<PlayerProfile>('/players/me', data)
}

export function getPlayers(params?: PlayerFilterParams): Promise<PaginatedResult<PlayerProfile>> {
  return get<PaginatedResult<PlayerProfile>>('/players', params)
}

export function getPlayerById(id: number): Promise<PlayerProfile> {
  return get<PlayerProfile>(`/players/${id}`)
}

// Partial update & submit

export function patchMyPlayer(data: Partial<CreatePlayerPayload>): Promise<PlayerProfile> {
  return put<PlayerProfile>('/players/me/partial', data)
}

export function submitPlayerForReview(): Promise<void> {
  return post<void>('/players/me/submit')
}

export function cancelPlayerReview(): Promise<void> {
  return post<void>('/players/me/cancel-review')
}

export function getPlayerIdentityVerification(): Promise<PlayerIdentityVerificationStatus> {
  return get<PlayerIdentityVerificationStatus>('/players/me/identity-verification')
}

export function verifyPlayerIdentity(data: {
  realName: string
  idNumber: string
  consent: true
}): Promise<PlayerIdentityVerificationStatus> {
  return post<PlayerIdentityVerificationStatus>('/players/me/identity-verification', data)
}
