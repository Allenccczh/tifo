export const isMunicipality = (province?: string) => ['北京市', '天津市', '上海市', '重庆市'].includes(province ?? '')
export const NATIONWIDE = '全国'

export type RegionLocation = { locationProvince?: string; locationCity?: string }

export function regionCity({ locationProvince, locationCity }: RegionLocation) {
  return locationProvince === NATIONWIDE || isMunicipality(locationProvince) ? undefined : locationCity || undefined
}

export function formatRegion(value: RegionLocation, showProvince = false) {
  const { locationProvince } = value
  const locationCity = regionCity(value)
  if (locationCity) return showProvince && locationProvince && locationProvince !== locationCity
    ? `${locationProvince} ${locationCity}` : locationCity
  if (!locationProvince || locationProvince === NATIONWIDE) return locationProvince ?? ''
  return `${locationProvince}（${isMunicipality(locationProvince) ? '全市' : '全省'}）`
}
