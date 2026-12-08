export interface PlayerUser {
  id: number
  openid: string
  unionid: string | null
  phone: string | null
  nickname: string | null
  avatarUrl: string | null
  userType: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface PlayerCareer {
  id: number
  startYear?: number | null
  endYear?: number | null
  teamName?: string | null
  achievement?: string | null
  sortOrder?: number
  [key: string]: unknown
}

export interface PlayerPositionRel {
  position?: { id: number; name: string; abbreviation: string }
}

export interface PlayerTacticalRoleRel {
  tacticalRole?: { id: number; name: string; groupName: string }
}

export interface PlayerProfile {
  id: number
  userId: number
  realName: string
  idNumber?: string | null
  gender: number | null
  birthDate: string | null
  height: number | null
  weight: number | null
  preferredFoot: string | null
  nationality: string | null
  hukouProvince: string | null
  hukouCity?: string | null
  hukouDistrict?: string | null
  hukouStreet?: string | null
  currentLocations?: unknown
  educationStatus?: string | null
  educationDetail?: string | null
  socialInsurance?: string | null
  insuranceLocation?: string | null
  propertyLocations?: unknown
  matchTypes?: unknown
  careerStatus: string | null
  lastContractEnd?: string | null
  contractProofUrl?: string | null
  playedLastYear?: boolean | null
  latestTeam?: string | null
  residenceProvince?: string | null
  residenceCity?: string | null
  residenceLocation: string | null
  nationalTeamExp?: unknown
  proLeagues?: unknown
  proHighlights?: string[]
  amateurHighlights?: string[]
  campusHighlights?: string[]
  availabilityTypes?: unknown
  socialQrUrl?: string | null
  isVerified: boolean
  auditStatus: number
  takedownReviewPending?: boolean
  rejectReason: string | null
  createdAt: string
  updatedAt?: string
  user: PlayerUser
  positions?: PlayerPositionRel[]
  tacticalRoles?: PlayerTacticalRoleRel[]
  careers?: PlayerCareer[]
}
