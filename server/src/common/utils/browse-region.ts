import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { IsArray, ValidateBy, ValidateIf } from 'class-validator';

export type BrowseRegion = { province: string; city?: string };

export function RegionFilters() {
  return applyDecorators(
    ValidateIf((_object, value) => value !== undefined),
    Type(() => Object),
    Transform(({ value }) => {
      if (typeof value !== 'string') return value;
      try { return JSON.parse(value); } catch { return value; }
    }),
    IsArray(),
    ValidateBy({ name: 'browseRegions', validator: {
      validate: (value: unknown) => Array.isArray(value) && value.every(region =>
        region && typeof region === 'object' && !Array.isArray(region)
        && typeof region.province === 'string' && !!region.province.trim()
        && (region.city === undefined || (typeof region.city === 'string' && !!region.city.trim()))
        && Object.keys(region).every(key => key === 'province' || key === 'city')),
      defaultMessage: () => '地区必须是省份及可选城市组成的数组',
    } }),
  );
}

export function browseRegionCity({ province, city }: BrowseRegion) {
  return ['北京市', '天津市', '上海市', '重庆市'].includes(province) ? undefined : city;
}

export function browseLocationWhere<T extends string | null>({ regions, province, city }: {
  regions?: BrowseRegion[];
  province?: string;
  city?: string;
}, emptyCities: T[]) {
  if (regions === undefined) {
    return { ...(province && { locationProvince: province }), ...(city && { locationCity: city }) };
  }
  if (!regions.length) return {};
  return { OR: [
    { locationProvince: '全国' },
    ...regions.map(region => {
      const city = browseRegionCity(region);
      return {
        locationProvince: region.province,
        ...(city && { OR: [city, ...emptyCities].map(locationCity => ({ locationCity })) }),
      };
    }),
  ] };
}
