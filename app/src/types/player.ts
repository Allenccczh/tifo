import type { Position, TacticalRole } from './dict'
import type { AvatarUser } from './user'

export interface PlayerPosition {
  id: number
  playerId: number
  positionId: number
  position: Position
}

export interface PlayerTacticalRole {
  id: number
  playerId: number
  tacticalRoleId: number
  tacticalRole: TacticalRole
}

export interface PlayerCareer {
  id?: number
  category: string // 'professional' | 'amateur' | 'campus'
  teamName: string
  startDate?: string
  endDate?: string
  appearances?: number
  honors?: string
  sortOrder?: number
}

export interface PlayerProfile {
  profileScore?: number
  id: number
  userId: number
  realName: string
  nationality: string
  idNumber?: string // only returned to the owner before identity verification
  idNumberMasked?: string
  identityVerifiedAt?: string | null
  gender: number
  birthDate: string
  height: number
  weight: number
  preferredFoot: string
  hukouProvince: string
  hukouCity?: string
  hukouDistrict?: string
  hukouStreet?: string
  residenceProvince?: string | null
  residenceCity?: string | null
  residenceLocation?: string
  currentLocations?: string[] | string
  educationStatus?: string
  educationDetail?: string
  socialInsurance?: string
  insuranceLocation?: string
  propertyLocations?: string[] | string
  matchTypes: string[] | string
  careerStatus?: string
  lastContractEnd?: string
  contractProofUrl?: string
  playedLastYear?: boolean
  latestTeam?: string
  nationalTeamExp?: string[] | string
  proLeagues?: string[] | string
  proHighlights?: string[]
  amateurHighlights?: string[]
  campusHighlights?: string[]
  availabilityTypes?: string[] | string
  socialQrUrl?: string
  posterPhotoUrl?: string
  isVerified: boolean
  auditStatus: number // 0=pending, 1=approved, 2=rejected, 3=taken down
  rejectReason?: string
  createdAt: string
  updatedAt: string
  careers?: PlayerCareer[]
  positions?: PlayerPosition[]
  tacticalRoles?: PlayerTacticalRole[]
  user?: AvatarUser & { lastActiveAt?: string | null }
}

export type PlayerIdentityVerificationStatus =
  | {
      verified: false
      realName: string
      idNumber: string
      remainingAttempts: number
    }
  | {
      verified: true
      realName: string
      idNumberMasked: string
      verifiedAt: string
      remainingAttempts: 0
    }

export interface CreatePlayerPayload {
  realName: string
  nationality: string
  idNumber: string
  gender: number
  birthDate: string
  height: number
  weight: number
  preferredFoot: string
  hukouProvince: string
  hukouCity?: string
  hukouDistrict?: string
  hukouStreet?: string
  residenceProvince?: string | null
  residenceCity?: string | null
  residenceLocation?: string
  currentLocations?: string[]
  educationStatus?: string
  educationDetail?: string
  socialInsurance?: string
  insuranceLocation?: string
  propertyLocations?: string[]
  matchTypes: string[]
  careerStatus?: string
  lastContractEnd?: string
  contractProofUrl?: string
  playedLastYear?: boolean
  latestTeam?: string
  nationalTeamExp?: string[]
  proLeagues?: string[]
  proHighlights?: string[]
  amateurHighlights?: string[]
  campusHighlights?: string[]
  availabilityTypes?: string[]
  socialQrUrl?: string
  posterPhotoUrl?: string
  positionIds: number[]
  tacticalRoleIds?: number[]
  careers?: Omit<PlayerCareer, 'id' | 'sortOrder'>[]
}

export type UpdatePlayerPayload = Omit<CreatePlayerPayload, 'realName' | 'idNumber'>
  & Partial<Pick<CreatePlayerPayload, 'realName' | 'idNumber'>>

export type PlayerRegionFilter = { province: string; city?: string }

export interface PlayerFilterParams {
  hukouRegions?: string
  residenceRegions?: string
  regions?: string
  regionType?: 'hukou' | 'residence'
  page?: number
  pageSize?: number
  province?: string
  city?: string
  district?: string
  positionId?: number
  positionIds?: number[]
  matchType?: string
  matchTypes?: string[]
  careerStatus?: string
  availabilityType?: string
  availabilityTypes?: string[]
  keyword?: string
}
