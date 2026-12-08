let epoch = 0
const listeners = new Set<() => void>()

export function getAuthSessionEpoch() {
  return epoch
}

export function advanceAuthSession() {
  epoch += 1
  listeners.forEach((listener) => listener())
}

export function onAuthSessionChange(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
