export type ApplicationStatus = 'pending' | 'accepted' | 'rejected'

export interface Application {
  id: number
  playerId: number
  jobId: number | null
  teamId: number | null
  agent?: { id: number; name: string } | null
  resumeType: 'status_image' | 'profile_link'
  conversationId: string | null
  status: ApplicationStatus
  decidedAt: string | null
  decisionReason: string | null
  viewedByPlayer: boolean
  createdAt: string
  job?: { id: number; title: string } | null
  team?: { id: number; teamName: string; teamShortName?: string }
  player?: { id: number; userId: number; realName: string | null }
}

export interface CreateApplicationPayload {
  teamId: number
  jobId?: number
  resumeType: 'status_image' | 'profile_link'
  conversationId?: string
}
