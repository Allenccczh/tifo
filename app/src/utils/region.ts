export const isMunicipality = (province?: string) => ['北京市', '天津市', '上海市', '重庆市'].includes(province ?? '')
export const NATIONWIDE = '全国'

export type RegionLocation = { locationProvince?: string; locationCity?: string }

export function formatRegion({ locationProvince, locationCity }: RegionLocation, showProvince = false) {
  if (locationCity) return showProvince && locationProvince && locationProvince !== locationCity
    ? `${locationProvince} ${locationCity}` : locationCity
  if (!locationProvince || locationProvince === NATIONWIDE) return locationProvince ?? ''
  return `${locationProvince}（${isMunicipality(locationProvince) ? '全市' : '全省'}）`
}
