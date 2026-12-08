import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

type ResidenceInput = { residenceProvince?: string | null; residenceCity?: string | null; residenceLocation?: string | null };

export function playerResidenceWhere(province: string, city?: string): Prisma.PlayerProfileWhereInput {
  const prefixes = city ? [province + city, `${province} ${city}`] : [province];
  return { OR: [
    { residenceProvince: province, ...(city ? { residenceCity: city } : {}) },
    { residenceProvince: null, residenceCity: null, OR: prefixes.map(prefix => ({ residenceLocation: { startsWith: prefix.replace(/[\\%_]/g, '\\$&') } })) },
  ] };
}

export function playerResidenceData(input: ResidenceInput, existing?: ResidenceInput) {
  if (input.residenceCity !== undefined && input.residenceProvince === undefined) {
    throw new BadRequestException('修改常住城市时请同时提交省份');
  }
  if (input.residenceProvince !== undefined) {
    const province = input.residenceProvince || null;
    const city = province ? input.residenceCity || null : null;
    return { residenceProvince: province, residenceCity: city, residenceLocation: [province, city === province ? null : city].filter(Boolean).join(' ') };
  }
  if (input.residenceLocation !== undefined && input.residenceLocation !== existing?.residenceLocation) {
    return { residenceProvince: null, residenceCity: null, residenceLocation: input.residenceLocation };
  }
  return {};
}
