import { BUSINESS_ENTITY_TYPE } from './labels'

/**
 * Parse JSON fields that may come as strings from MySQL JSON columns.
 */
export function parseJsonArray(v: unknown): string[] {
  if (Array.isArray(v)) return v as string[]
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * Merged registration subjects for a team: parsed `registrationTypes` plus the
 * `工商主体` subject derived from the legacy `hasBusinessEntity` boolean when set.
 */
export function getRegistrationSubjects(
  source: { registrationTypes?: unknown; hasBusinessEntity?: boolean | null },
): string[] {
  const subjects = parseJsonArray(source.registrationTypes)
  if (source.hasBusinessEntity && !subjects.includes(BUSINESS_ENTITY_TYPE)) {
    subjects.push(BUSINESS_ENTITY_TYPE)
  }
  return subjects
}

const AVATAR_COLORS = [
  '#1890FF', '#F5222D', '#FA8C16', '#52C41A',
  '#722ED1', '#13C2C2', '#EB2F96', '#2F54EB',
]

/**
 * Get a deterministic avatar background color based on a name string.
 */
export function getAvatarColor(name: string): string {
  if (!name) return AVATAR_COLORS[0]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

/**
 * Get the first character of a name for avatar display.
 */
export function getAvatarInitial(name: string): string {
  return Array.from(name || '')[0] || '?'
}

/**
 * Format a date string (YYYY-MM-DD or ISO) to display format.
 */
export function formatDate(dateStr?: string): string {
  if (!dateStr) return ''
  return dateStr.substring(0, 10)
}
