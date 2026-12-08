import type { APIRequestContext } from '@playwright/test'
import { ACCOUNTS, type Role } from './accounts'

// Lightweight REST helper for discovering seeded entity ids and for setup /
// assertions that are easier to drive through the API than the UI. Requests go
// through the H5 dev-server proxy (/api/v1 -> :3000), so the same baseURL works.

export interface ApiSession {
  token: string
  userId: number
  userType: number
  roles?: string[]
}

export async function apiLogin(request: APIRequestContext, role: Role): Promise<ApiSession> {
  const acc = ACCOUNTS[role]
  const res = await request.post('/api/v1/auth/login/phone', {
    data: { phone: acc.phone, password: acc.password },
  })
  const body = await res.json()
  return body.data as ApiSession
}

function authHeaders(session: ApiSession) {
  return { Authorization: `Bearer ${session.token}` }
}

export async function apiGet<T = any>(
  request: APIRequestContext,
  session: ApiSession,
  path: string,
): Promise<T> {
  const res = await request.get(path, { headers: authHeaders(session) })
  const body = await res.json()
  return body.data as T
}

export async function apiPost<T = any>(
  request: APIRequestContext,
  session: ApiSession,
  path: string,
  data: unknown,
): Promise<{ code: number; message: string; data: T }> {
  const res = await request.post(path, { headers: authHeaders(session), data })
  return res.json()
}

export async function apiPut<T = any>(
  request: APIRequestContext,
  session: ApiSession,
  path: string,
  data: unknown,
): Promise<{ code: number; message: string; data: T }> {
  const res = await request.put(path, { headers: authHeaders(session), data })
  return res.json()
}

export async function apiDel<T = any>(
  request: APIRequestContext,
  session: ApiSession,
  path: string,
): Promise<{ code: number; message: string; data: T }> {
  const res = await request.delete(path, { headers: authHeaders(session) })
  return res.json()
}

interface Paged<T> {
  items: T[]
  total: number
}

export async function firstJob(request: APIRequestContext, session: ApiSession) {
  const data = await apiGet<Paged<any>>(request, session, '/api/v1/jobs?page=1&pageSize=10')
  return data.items[0]
}

export async function firstPlayer(request: APIRequestContext, session: ApiSession) {
  const data = await apiGet<Paged<any>>(request, session, '/api/v1/players?page=1&pageSize=10')
  return data.items[0]
}

export async function firstTeam(request: APIRequestContext, session: ApiSession) {
  const data = await apiGet<Paged<any>>(request, session, '/api/v1/teams?page=1&pageSize=10')
  return data.items[0]
}
