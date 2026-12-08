import type { AvatarUser } from './user'

export interface TeamProfile {
  profileScore?: number
  id: number
  userId: number
  teamName: string
  teamShortName?: string
  formerNames?: string[] | string
  logoUrl?: string
  foundedYear?: number
  homeStadium?: string
  locationProvince: string
  locationCity?: string
  locationDistrict?: string
  locationStreet?: string
  registrationTypes: string[] | string
  hasBusinessEntity?: boolean
  businessLicenseUrl?: string
  competitions: any[] | string
  competitionNames?: string[]
  customCompetition?: string
  competitionLocationProvince?: string | null
  competitionLocationCity?: string | null
  competitionName?: string | null
  description?: string
  wechatId?: string | null
  socialQrUrl?: string
  galleryUrls?: string[] | string
  trophyWallUrls?: string[] | string | null
  isVerified: boolean
  auditStatus: number // 0=pending, 1=approved, 2=rejected, 3=taken down
  rejectReason?: string
  createdAt: string
  updatedAt: string
  user?: AvatarUser
}

export type TeamCardData = Pick<TeamProfile, 'id' | 'teamName' | 'teamShortName' | 'logoUrl' | 'isVerified'
  | 'locationProvince' | 'locationCity' | 'competitionName' | 'homeStadium' | 'registrationTypes' | 'hasBusinessEntity'>

export interface CreateTeamPayload {
  teamName: string
  teamShortName?: string
  formerNames?: string[]
  logoUrl?: string
  foundedYear?: number
  homeStadium?: string
  locationProvince?: string
  locationCity?: string
  locationDistrict?: string
  locationStreet?: string
  registrationTypes?: string[]
  hasBusinessEntity?: boolean
  businessLicenseUrl?: string
  competitions?: any[]
  customCompetition?: string
  competitionLocationProvince?: string | null
  competitionLocationCity?: string | null
  competitionName?: string | null
  description?: string
  wechatId?: string | null
  socialQrUrl?: string
  galleryUrls?: string[]
  trophyWallUrls?: string[]
}

export type UpdateTeamPayload = Partial<CreateTeamPayload>

export interface TeamFilterParams {
  page?: number
  pageSize?: number
  province?: string
  city?: string
  district?: string
  registrationType?: string
  registrationTypes?: string[]
  hasBusinessEntity?: boolean
  keyword?: string
}
