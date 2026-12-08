export interface AdBanner {
  id: number
  imageUrl: string
  linkType: 'external' | 'job' | 'team' | 'page' | 'none'
  linkValue: string
  sortOrder: number
  enabled: boolean
  clickCount: number
  startAt?: string
  endAt?: string
  createdAt: string
}
