export interface ProfileViewRow {
  viewerRole: 'player' | 'team'
  viewedAt: string
  team?: { id: number; teamName: string; teamShortName?: string }
  player?: { id: number; userId: number; realName?: string }
}

export interface ProfileViewsResponse {
  target: 'player' | 'team' | null
  items: ProfileViewRow[]
  total: number
}

export interface ProfileViewSettings {
  incognitoView: boolean
}

