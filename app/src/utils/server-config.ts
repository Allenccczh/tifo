import Taro from '@tarojs/taro'
import { PRODUCT_VERSION } from '@/generated/version'

export interface ResolvedServerConfig {
  serverUrl: string
  apiBaseUrl: string
  wsBaseUrl: string
  adminUrl: string
  source: 'default' | 'remote'
}

type ServerConfigListener = (config: ResolvedServerConfig, defaultServerUrl: string) => void

const CONFIG_TIMEOUT_MS = 2500

const INITIAL_SERVER_URL = normalizeOrigin(process.env.TARO_APP_SERVER_URL)
const INITIAL_API_BASE = process.env.TARO_APP_SERVER_API_PATH || ''
const INITIAL_WS_URL = normalizeOrigin(process.env.TARO_APP_SERVER_WS_URL)
const INITIAL_ADMIN_URL = process.env.TARO_APP_ADMIN_URL || ''

let resolvedConfig: ResolvedServerConfig | null = null
let pendingPromise: Promise<ResolvedServerConfig> | null = null
const listeners = new Set<ServerConfigListener>()

function normalizeOrigin(url?: string | null): string {
  return (url ?? '').trim().replace(/\/+$/, '')
}

function getDefaultConfig(): ResolvedServerConfig {
  const serverUrl = normalizeOrigin(process.env.TARO_APP_SERVER_URL) || INITIAL_SERVER_URL
  const rawApiBase = process.env.TARO_APP_SERVER_API_PATH
    || INITIAL_API_BASE
    || (serverUrl ? `${serverUrl}/api/v1` : '/api/v1')
  const wsBaseUrl = normalizeOrigin(process.env.TARO_APP_SERVER_WS_URL)
    || INITIAL_WS_URL
    || (serverUrl ? serverUrl.replace(/^http/, 'ws') : '')
  const adminUrl = process.env.TARO_APP_ADMIN_URL
    || INITIAL_ADMIN_URL
    || (serverUrl ? `${serverUrl}/admin` : 'http://localhost:5173/admin')

  return {
    serverUrl,
    apiBaseUrl: rawApiBase,
    wsBaseUrl,
    adminUrl,
    source: 'default',
  }
}

function getDefaultApiSuffix(defaults: ResolvedServerConfig): string {
  if (defaults.serverUrl && defaults.apiBaseUrl.startsWith(defaults.serverUrl)) {
    return defaults.apiBaseUrl.slice(defaults.serverUrl.length) || '/api/v1'
  }
  if (defaults.apiBaseUrl.startsWith('/')) return defaults.apiBaseUrl
  return '/api/v1'
}

function getRemoteConfigUrl(): string {
  if (process.env.TARO_ENV === 'h5') return ''
  const base = normalizeOrigin(process.env.TARO_APP_CLIENT_CONFIG_URL)
  if (!base || !PRODUCT_VERSION) return ''
  return `${base}/config-${PRODUCT_VERSION}.json?_=${Date.now()}`
}

function getAllowedOrigins(defaultServerUrl: string): Set<string> {
  const allowed = new Set<string>()
  if (defaultServerUrl) allowed.add(defaultServerUrl)
  const raw = process.env.TARO_APP_ALLOWED_SERVER_URLS || ''
  for (const item of raw.split(',')) {
    const normalized = normalizeOrigin(item)
    if (normalized) allowed.add(normalized)
  }
  return allowed
}

function parseRemoteConfig(raw: unknown, defaults: ResolvedServerConfig): ResolvedServerConfig | null {
  let payload = raw
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload)
    } catch {
      return null
    }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null

  const record = payload as Record<string, unknown>
  if (typeof record.serverUrl !== 'string') return null
  const serverUrl = normalizeOrigin(record.serverUrl)
  if (!serverUrl.startsWith('https://')) return null

  const allowedOrigins = getAllowedOrigins(defaults.serverUrl)
  if (!allowedOrigins.has(serverUrl)) return null

  const apiSuffix = typeof record.apiPath === 'string' && record.apiPath.trim().startsWith('/')
    ? record.apiPath.trim().replace(/\/+$/, '')
    : getDefaultApiSuffix(defaults)
  const rawAdminUrl = typeof record.adminUrl === 'string' ? record.adminUrl.trim() : ''
  const adminUrl = rawAdminUrl.startsWith(`${serverUrl}/`) || rawAdminUrl === serverUrl
    ? rawAdminUrl
    : `${serverUrl}/admin`

  return {
    serverUrl,
    apiBaseUrl: `${serverUrl}${apiSuffix}`,
    wsBaseUrl: serverUrl.replace(/^http/, 'ws'),
    adminUrl,
    source: 'remote',
  }
}

function notifyListeners(config: ResolvedServerConfig, defaultServerUrl: string) {
  listeners.forEach((listener) => {
    try {
      listener(config, defaultServerUrl)
    } catch {
      // keep config resolution resilient
    }
  })
}

export function onServerConfigResolved(listener: ServerConfigListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isServerConfigReady(): boolean {
  return resolvedConfig !== null || !getRemoteConfigUrl()
}

export function getActiveServerConfig(): ResolvedServerConfig {
  return resolvedConfig ?? getDefaultConfig()
}

export function getServerUrl(): string {
  return getActiveServerConfig().serverUrl
}

export function getApiBaseUrl(): string {
  return getActiveServerConfig().apiBaseUrl
}

export function getWsBaseUrl(): string {
  return getActiveServerConfig().wsBaseUrl
}

export function getAdminUrl(): string {
  return getActiveServerConfig().adminUrl
}

export function ensureServerConfig(): Promise<ResolvedServerConfig> {
  if (resolvedConfig) return Promise.resolve(resolvedConfig)
  const defaults = getDefaultConfig()
  const configUrl = getRemoteConfigUrl()
  if (!configUrl) return Promise.resolve(defaults)
  if (pendingPromise) return pendingPromise

  let requestPromise: Promise<{ statusCode: number; data: unknown }>
  try {
    requestPromise = Promise.resolve(
      Taro.request({
        url: configUrl,
        method: 'GET',
        timeout: CONFIG_TIMEOUT_MS,
        header: { 'Cache-Control': 'no-cache' },
      }),
    )
  } catch (err) {
    requestPromise = Promise.reject(err)
  }

  pendingPromise = requestPromise
    .then((res) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const parsed = parseRemoteConfig(res.data, defaults)
        if (parsed) return parsed
      }
      return defaults
    })
    .catch(() => defaults)
    .then((config) => {
      resolvedConfig = config
      pendingPromise = null
      notifyListeners(config, defaults.serverUrl)
      return config
    })

  return pendingPromise
}

export function resetServerConfigForTest(): void {
  resolvedConfig = null
  pendingPromise = null
}
