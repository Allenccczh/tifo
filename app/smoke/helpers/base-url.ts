const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export const smokeBaseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:10086/'

export function assertLocalSmokeTarget(value = smokeBaseURL) {
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || !LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error(`H5 smoke tests mutate fixtures and only run against loopback hosts, received: ${value}`)
  }
}
