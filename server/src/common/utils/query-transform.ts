export function toStringArray(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => String(item).split(','))
      .map((item) => item.trim())
      .filter(Boolean)
  }

  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  }

  return undefined
}

export function toNumberArray(value: unknown): number[] | undefined {
  const items = toStringArray(value)
  if (!items?.length) return undefined

  return items
    .map((item) => Number(item))
    .filter((item) => !Number.isNaN(item))
}

export function toBooleanValue(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    if (value === 'true') return true
    if (value === 'false') return false
  }

  return undefined
}