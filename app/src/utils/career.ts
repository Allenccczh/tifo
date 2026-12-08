import type { CreatePlayerPayload, PlayerCareer } from '@/types'

type CareerSaveResult =
  | { careers: NonNullable<CreatePlayerPayload['careers']>; message?: never }
  | { careers?: never; message: string }

type CareerEntrySaveResult =
  | { career: NonNullable<CreatePlayerPayload['careers']>[number]; message?: never }
  | { career?: never; message: string }

const CAREER_DATE_FIELDS = {
  startDate: '开始时间',
  endDate: '结束时间',
} as const

const CAREER_CATEGORY_LABELS: Record<string, string> = {
  professional: '职业履历',
  amateur: '业余履历',
  campus: '校园履历',
}

function normalizeCareerDate(value?: string): string | undefined | null {
  const input = value?.trim()
  if (!input) return undefined
  const match = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(input)
  if (!match) return null

  const month = match[2]?.padStart(2, '0') ?? '01'
  const day = match[3]?.padStart(2, '0') ?? '01'
  const monthNumber = Number(month)
  const dayNumber = Number(day)
  if (monthNumber < 1 || monthNumber > 12 || dayNumber < 1 || dayNumber > 31) return null

  const normalized = `${match[1]}-${month}-${day}`
  const parsed = new Date(`${normalized}T00:00:00Z`)
  return parsed.toISOString().slice(0, 10) === normalized ? normalized : null
}

export function normalizeCareerForSave(career: PlayerCareer, index = 0): CareerEntrySaveResult {
  const order = index + 1
  const careerLabel = `第 ${order} 条${career.category ? `（${CAREER_CATEGORY_LABELS[career.category] ?? '履历'}）` : ''}`
  const teamName = career.teamName?.trim()
  if (!teamName) return { message: `${careerLabel}请填写球队名称` }
  if (!career.category) return { message: `${careerLabel}类型异常，请删除后重新添加` }

  const startDate = normalizeCareerDate(career.startDate)
  const endDate = normalizeCareerDate(career.endDate)
  for (const [field, date] of Object.entries({ startDate, endDate }) as [keyof typeof CAREER_DATE_FIELDS, string | undefined | null][]) {
    if (date === null) return { message: `${careerLabel}的${CAREER_DATE_FIELDS[field]}格式不正确，请按 YYYY-MM 填写，例如 2024-03` }
  }
  if (startDate && endDate && endDate < startDate) return { message: `${careerLabel}的结束时间不能早于开始时间` }

  const appearances = career.appearances == null ? undefined : Number(career.appearances)
  if (appearances !== undefined && (!Number.isInteger(appearances) || appearances < 0)) {
    return { message: `${careerLabel}的出场次数请填写 0 或正整数` }
  }

  return {
    career: {
      category: career.category,
      teamName,
      startDate,
      endDate,
      appearances,
      honors: career.honors?.trim() || undefined,
    },
  }
}

export function normalizeCareersForSave(careers: PlayerCareer[] = []): CareerSaveResult {
  const normalized = [] as NonNullable<CreatePlayerPayload['careers']>

  for (const [index, career] of careers.entries()) {
    const result = normalizeCareerForSave(career, index)
    if (result.message) return { message: result.message }
    normalized.push(result.career)
  }

  return { careers: normalized }
}

export function sortCareersByRecency(careers: PlayerCareer[]): PlayerCareer[] {
  const key = (career: PlayerCareer): [number, string, string] => [
    career.startDate && !career.endDate ? 2 : career.endDate ? 1 : 0,
    career.endDate || career.startDate || '',
    career.startDate || '',
  ]

  return careers.map((career, index) => ({ career, index })).sort((a, b) => {
    const [aRank, aDate, aStart] = key(a.career)
    const [bRank, bDate, bStart] = key(b.career)
    return bRank - aRank || bDate.localeCompare(aDate) || bStart.localeCompare(aStart) || a.index - b.index
  }).map(({ career }) => career)
}

export function formatCareerPeriod(career: PlayerCareer): string {
  const start = career.startDate?.slice(0, 7)
  const end = career.endDate?.slice(0, 7)
  return start ? `${start}～${end || '至今'}` : end || '时间未填写'
}
