import { get } from '@/utils/request'
import type { CardTemplate } from '@/types'

export function getCardTemplates(): Promise<CardTemplate[]> {
  return get<CardTemplate[]>('/card-templates')
}
