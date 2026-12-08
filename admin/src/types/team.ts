export interface TeamUser {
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

export interface TeamProfile {
  id: number
  userId: number
  teamName: string
  teamShortName: string | null
  formerNames?: unknown
  logoUrl?: string | null
  foundedYear?: number | null
  homeStadium?: string | null
  locationProvince: string | null
  locationCity: string | null
  locationDistrict?: string | null
  locationStreet?: string | null
  registrationTypes: unknown
  hasBusinessEntity: boolean | null
  businessLicenseUrl?: string | null
  competitions?: unknown
  competitionLocationProvince?: string | null
  competitionLocationCity?: string | null
  competitionName?: string | null
  description?: string | null
  socialQrUrl?: string | null
  galleryUrls?: string[] | null
  trophyWallUrls?: string[] | null
  isVerified: boolean
  auditStatus: number
  takedownReviewPending?: boolean
  rejectReason: string | null
  createdAt: string
  updatedAt?: string
  user: TeamUser
}
