export type FavoriteTargetType = 'job' | 'player' | 'team'

export interface FavoriteTargetSummary {
  id: number
  title: string
  subtitle?: string | null
}

export interface FavoriteItem {
  id: number
  userId: number
  targetType: FavoriteTargetType
  targetId: number
  createdAt: string
  target: FavoriteTargetSummary
}
