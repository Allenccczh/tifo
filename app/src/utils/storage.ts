import Taro from '@tarojs/taro'

function isAbsent(value: unknown) {
  return value === undefined || value === null || value === ''
}

/**
 * Read the current key, falling back to a legacy key only when the current
 * key is absent. A successfully parsed legacy value is copied before removal.
 */
export function readStorageWithLegacy<T>(
  key: string,
  legacyKey: string,
  parse: (raw: unknown) => T | undefined,
  serialize: (value: T) => string,
): T | undefined {
  try {
    const current = Taro.getStorageSync(key)
    if (!isAbsent(current)) return parse(current)

    const legacy = parse(Taro.getStorageSync(legacyKey))
    if (legacy === undefined) return undefined

    Taro.setStorageSync(key, serialize(legacy))
    Taro.removeStorageSync(legacyKey)
    return legacy
  } catch {
    return undefined
  }
}
