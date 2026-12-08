type ValidationResult = string | null

export function required(value: unknown, label: string): ValidationResult {
  if (value === undefined || value === null || value === '') {
    return `${label}不能为空`
  }
  if (Array.isArray(value) && value.length === 0) {
    return `请选择${label}`
  }
  return null
}

export function minLength(value: string | undefined, min: number, label: string): ValidationResult {
  if (!value || value.length < min) {
    return `${label}至少${min}个字符`
  }
  return null
}

export function maxLength(value: string | undefined, max: number, label: string): ValidationResult {
  if (value && value.length > max) {
    return `${label}不能超过${max}个字符`
  }
  return null
}

export function isPhone(value: string | undefined): ValidationResult {
  if (!value) return null
  if (!/^1[3-9]\d{9}$/.test(value)) {
    return '请输入正确的手机号'
  }
  return null
}

export function isIdNumber(value: string | undefined): ValidationResult {
  if (!value) return null
  if (!/^[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/.test(value)) {
    return '请输入正确的身份证号'
  }
  return null
}

/**
 * Run multiple validators and return the first error or null.
 */
export function validate(...results: ValidationResult[]): ValidationResult {
  for (const r of results) {
    if (r) return r
  }
  return null
}
