export interface AdBanner {
  id: number
  imageUrl: string
  linkType: 'none' | 'external' | 'job' | 'team' | 'page'
  linkValue: string
  sortOrder: number
  enabled: boolean
  clickCount: number
  startAt?: string
  endAt?: string
  createdAt: string
}
