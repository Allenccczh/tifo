import { useState, useEffect, useCallback } from 'react'
import { View, Text, Image } from '@tarojs/components'
import { Button, Tag, Space } from '@nutui/nutui-react-taro'
import { authStore } from '@/stores/auth'
import { get, resolveFileUrl } from '@/utils/request'
import { getErrorMessage } from '@/utils/error'
import { APP_VERSION, BUILD_TIME } from '@/generated/version'
import './devinfo.scss'

const SERVER_URL = process.env.TARO_APP_SERVER_URL || '(not set)'
const API_PATH = process.env.TARO_APP_SERVER_API_PATH || '(not set)'

interface HealthData {
  status: string
  version?: string
  buildTime?: string
  uptime: number
  timestamp: string
  database: { status: string; latencyMs: number }
  memory: { rss: number; heapUsed: number; heapTotal: number; external: number }
  nodeVersion: string
  totalLatencyMs: number
}

interface WhoamiData {
  id: number
  openid: string
  phone?: string
  userType: number
  nickname?: string
  avatarUrl?: string
  createdAt: string
  updatedAt: string
}

type LoadingState = 'idle' | 'loading' | 'success' | 'error'

const USER_TYPE_MAP: Record<number, string> = {
  [-1]: 'Guest',
  0: 'Unselected',
  1: 'Player',
  2: 'Team',
  9: 'Admin',
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const parts: string[] = []
  if (d) parts.push(`${d}d`)
  if (h) parts.push(`${h}h`)
  if (m) parts.push(`${m}m`)
  parts.push(`${s}s`)
  return parts.join(' ')
}

export default function DevInfoPage() {
  const [health, setHealth] = useState<HealthData | null>(null)
  const [healthState, setHealthState] = useState<LoadingState>('idle')
  const [healthError, setHealthError] = useState('')

  const [whoami, setWhoami] = useState<WhoamiData | null>(null)
  const [whoamiState, setWhoamiState] = useState<LoadingState>('idle')
  const [whoamiError, setWhoamiError] = useState('')

  const auth = authStore.getState()

  const fetchHealth = useCallback(async () => {
    setHealthState('loading')
    setHealthError('')
    try {
      const data = await get<HealthData>('/health')
      setHealth(data)
      setHealthState('success')
    } catch (e) {
      setHealthError(getErrorMessage(e, 'Request failed'))
      setHealthState('error')
    }
  }, [])

  const fetchWhoami = useCallback(async () => {
    if (!auth.token) {
      setWhoamiError('Not authenticated')
      setWhoamiState('error')
      return
    }
    setWhoamiState('loading')
    setWhoamiError('')
    try {
      const data = await get<WhoamiData>('/whoami')
      setWhoami(data)
      setWhoamiState('success')
    } catch (e) {
      setWhoamiError(getErrorMessage(e, 'Request failed'))
      setWhoamiState('error')
    }
  }, [auth.token])

  useEffect(() => {
    fetchHealth()
    fetchWhoami()
  }, [fetchHealth, fetchWhoami])

  return (
    <View className="devinfo">
      {/* Scanlines overlay */}
      <View className="devinfo__scanlines" />

      {/* Header */}
      <View className="devinfo__header">
        <View className="devinfo__header-top">
          <Text className="devinfo__logo">{'>'}_</Text>
          <Text className="devinfo__title">SYSTEM DIAGNOSTICS</Text>
        </View>
        <Text className="devinfo__subtitle">TiFo Runtime Inspector</Text>
      </View>

      {/* Build Info */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className="devinfo__dot devinfo__dot--cyan" />
          <Text className="devinfo__section-title">BUILD INFO</Text>
        </View>
        <View className="devinfo__card">
          <Row label="App Version" value={APP_VERSION} mono />
          <Row label="App Build" value={BUILD_TIME} mono />
          <Row
            label="Server Version"
            value={health?.version || (healthState === 'loading' ? '...' : '(unknown)')}
            mono
          />
          <Row
            label="Server Build"
            value={health?.buildTime || (healthState === 'loading' ? '...' : '(unknown)')}
            mono
          />
        </View>
      </View>

      {/* Server Connection */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className="devinfo__dot devinfo__dot--cyan" />
          <Text className="devinfo__section-title">SERVER CONNECTION</Text>
        </View>
        <View className="devinfo__card">
          <Row label="Server URL" value={SERVER_URL} mono />
          <Row label="API Path" value={API_PATH} mono />
          <Row label="Environment" value={process.env.NODE_ENV || 'unknown'} />
        </View>
      </View>

      {/* Health Check */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className={`devinfo__dot ${healthState === 'success' ? 'devinfo__dot--green' : healthState === 'error' ? 'devinfo__dot--red' : 'devinfo__dot--yellow'}`} />
          <Text className="devinfo__section-title">HEALTH CHECK</Text>
          <View className="devinfo__section-action">
            <Button
              type="default"
              size="mini"
              onClick={fetchHealth}
              loading={healthState === 'loading'}
            >
              REFRESH
            </Button>
          </View>
        </View>
        <View className="devinfo__card">
          {healthState === 'loading' && (
            <View className="devinfo__loading">
              <Text className="devinfo__loading-text">Pinging server...</Text>
            </View>
          )}
          {healthState === 'error' && (
            <View className="devinfo__error">
              <Text className="devinfo__error-label">ERROR</Text>
              <Text className="devinfo__error-text">{healthError}</Text>
            </View>
          )}
          {healthState === 'success' && health && (
            <>
              <Row label="Status">
                <Tag
                  type={health.status === 'healthy' ? 'success' : 'danger'}
                  round
                >{health.status?.toUpperCase()}</Tag>
              </Row>
              <Row label="Uptime" value={formatUptime(health.uptime)} />
              <Row label="Response" value={`${health.totalLatencyMs}ms`} />
              <Row label="Timestamp" value={health.timestamp} mono />

              <View className="devinfo__sub-header">
                <Text className="devinfo__sub-title">DATABASE</Text>
              </View>
              <Row label="Status">
                <Tag
                  type={health.database.status === 'healthy' ? 'success' : 'danger'}
                  round
                >{health.database?.status?.toUpperCase()}</Tag>
              </Row>
              <Row label="Latency" value={`${health.database.latencyMs}ms`} />

              <View className="devinfo__sub-header">
                <Text className="devinfo__sub-title">MEMORY</Text>
              </View>
              <Row label="RSS" value={formatBytes(health.memory.rss)} />
              <Row label="Heap Used" value={formatBytes(health.memory.heapUsed)} />
              <Row label="Heap Total" value={formatBytes(health.memory.heapTotal)} />
              <Row label="External" value={formatBytes(health.memory.external)} />

              <View className="devinfo__sub-header">
                <Text className="devinfo__sub-title">RUNTIME</Text>
              </View>
              <Row label="Node.js" value={health.nodeVersion} />
            </>
          )}
        </View>
      </View>

      {/* Auth State (Client) */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className={`devinfo__dot ${auth.token ? 'devinfo__dot--green' : 'devinfo__dot--yellow'}`} />
          <Text className="devinfo__section-title">AUTH STATE (CLIENT)</Text>
        </View>
        <View className="devinfo__card">
          <Row label="Token" value={auth.token ? `(set, ${auth.token.length} chars)` : '(none)'} mono />
          <Row label="User ID" value={auth.userId != null ? String(auth.userId) : '(none)'} />
          <Row label="User Type">
            <Space>
              <Text className="devinfo__val">{auth.userType}</Text>
              <Tag type="primary" round>{USER_TYPE_MAP[auth.userType] || `Unknown(${auth.userType})`}</Tag>
            </Space>
          </Row>
          <Row label="Is Guest" value={String(auth.isGuest)} />
          <Row label="Nickname" value={auth.nickname || '(not set)'} />
          <Row label="Phone" value={auth.phone || '(not set)'} />
          <Row label="Avatar URL" value={auth.avatarUrl || '(not set)'} mono />
        </View>
      </View>

      {/* Avatar Load Test */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className={`devinfo__dot ${auth.avatarUrl ? 'devinfo__dot--cyan' : 'devinfo__dot--yellow'}`} />
          <Text className="devinfo__section-title">AVATAR LOAD</Text>
        </View>
        <View className="devinfo__card">
          {auth.avatarUrl ? (
            <>
              <Row label="Source" value={auth.avatarUrl} mono />
              <Row label="Resolved" value={resolveFileUrl(auth.avatarUrl)} mono />
              <View className="devinfo__avatar-preview">
                <Image
                  className="devinfo__avatar-img"
                  src={resolveFileUrl(auth.avatarUrl)}
                  mode="aspectFill"
                />
              </View>
            </>
          ) : (
            <View className="devinfo__loading">
              <Text className="devinfo__loading-text">No avatar set</Text>
            </View>
          )}
        </View>
      </View>

      {/* Whoami (Server) */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className={`devinfo__dot ${whoamiState === 'success' ? 'devinfo__dot--green' : whoamiState === 'error' ? 'devinfo__dot--red' : 'devinfo__dot--yellow'}`} />
          <Text className="devinfo__section-title">WHOAMI (SERVER)</Text>
          <View className="devinfo__section-action">
            <Button
              type="default"
              size="mini"
              onClick={fetchWhoami}
              loading={whoamiState === 'loading'}
            >
              REFRESH
            </Button>
          </View>
        </View>
        <View className="devinfo__card">
          {whoamiState === 'loading' && (
            <View className="devinfo__loading">
              <Text className="devinfo__loading-text">Fetching identity...</Text>
            </View>
          )}
          {whoamiState === 'error' && (
            <View className="devinfo__error">
              <Text className="devinfo__error-label">ERROR</Text>
              <Text className="devinfo__error-text">{whoamiError}</Text>
            </View>
          )}
          {whoamiState === 'success' && whoami && (
            <>
              <Row label="ID" value={String(whoami.id)} />
              <Row label="OpenID" value={whoami.openid} mono />
              <Row label="Phone" value={whoami.phone || '(none)'} />
              <Row label="User Type">
                <Space>
                  <Text className="devinfo__val">{whoami.userType}</Text>
                  <Tag type="primary" round>{USER_TYPE_MAP[whoami.userType] || `Unknown(${whoami.userType})`}</Tag>
                </Space>
              </Row>
              <Row label="Nickname" value={whoami.nickname || '(not set)'} />
              <Row label="Avatar" value={whoami.avatarUrl || '(not set)'} mono />
              <Row label="Created" value={whoami.createdAt} mono />
              <Row label="Updated" value={whoami.updatedAt} mono />
            </>
          )}
        </View>
      </View>

      {/* System Info */}
      <View className="devinfo__section">
        <View className="devinfo__section-header">
          <View className="devinfo__dot devinfo__dot--cyan" />
          <Text className="devinfo__section-title">CLIENT INFO</Text>
        </View>
        <View className="devinfo__card">
          <Row label="Platform" value={process.env.TARO_ENV || 'unknown'} />
        </View>
      </View>

      {/* Footer */}
      <View className="devinfo__footer">
        <Text className="devinfo__footer-text">TiFo 踢否 · Dev Console v1.0</Text>
      </View>
    </View>
  )
}

/** A key-value row inside a card */
function Row({ label, value, mono, children }: {
  label: string
  value?: string
  mono?: boolean
  children?: React.ReactNode
}) {
  return (
    <View className="devinfo__row">
      <Text className="devinfo__label">{label}</Text>
      {children ?? (
        <Text className={`devinfo__val${mono ? ' devinfo__val--mono' : ''}`}>
          {value}
        </Text>
      )}
    </View>
  )
}
