import { BadRequestException } from '@nestjs/common';

export const HIGHLIGHT_FIELDS = ['proHighlights', 'amateurHighlights', 'campusHighlights'] as const;

export function playerHighlightsData(data: Partial<Record<typeof HIGHLIGHT_FIELDS[number], unknown>>) {
  return Object.fromEntries(HIGHLIGHT_FIELDS.filter((key) => data[key] !== undefined).map((key) => {
    const items = data[key];
    if (!Array.isArray(items) || items.some((item) => typeof item !== 'string')) {
      throw new BadRequestException(`${key} 必须为字符串数组`);
    }
    return [key, items.filter((item: string) => item.trim())];
  })) as Partial<Record<typeof HIGHLIGHT_FIELDS[number], string[]>>;
}
