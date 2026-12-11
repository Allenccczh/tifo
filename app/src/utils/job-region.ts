import { isMunicipality } from '@/components/location-picker/native-region-picker'
import type { Job } from '@/types/job'

export const NATIONWIDE_JOB_REGION = '全国'

export function formatJobRegion({ agentId, locationProvince, locationCity }: Pick<Job, 'agentId' | 'locationProvince' | 'locationCity'>) {
  if (locationCity || agentId != null) return locationCity ?? ''
  if (!locationProvince || locationProvince === NATIONWIDE_JOB_REGION) return locationProvince ?? ''
  return `${locationProvince}（${isMunicipality(locationProvince) ? '全市' : '全省'}）`
}
