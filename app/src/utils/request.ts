import Taro from '@tarojs/taro'
import { authStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import type { ApiResponse } from '@/types/api'
import { preserveReferralEntry } from './referral'

const BASE_URL = process.env.TARO_APP_SERVER_API_PATH
const SERVER_ORIGIN = process.env.TARO_APP_SERVER_URL || ''

/** Resolve a server-relative path (e.g. /uploads/xxx.jpeg) to a full URL */
export function resolveFileUrl(url?: string | null): string {
  if (!url) return ''
  if (url.startsWith('http')) return url
  if (process.env.TARO_ENV === 'h5') return url
  return `${SERVER_ORIGIN}${url}`
}

/** Keep our own uploaded file URLs environment-independent when persisting them. */
export function toServerRelativeFileUrl(url: string): string {
  const uploadOrigin = `${SERVER_ORIGIN}/uploads/`
  return SERVER_ORIGIN && url.startsWith(uploadOrigin) ? url.slice(SERVER_ORIGIN.length) : url
}

function getAuthHeader(token = authStore.getState().token): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function getHeaders(token = authStore.getState().token): Record<string, string> {
  return { 'Content-Type': 'application/json', ...getAuthHeader(token) }
}

function handleUnauthorized(epoch: number) {
  preserveReferralEntry(epoch)
  authStore.getState().clearAuth()
  Taro.reLaunch({ url: '/pages/profile/profile' })
}

function checkUnauthorized(statusCode: number, epoch: number, message: unknown, authenticated: boolean): void {
  if (statusCode !== 401) return
  if (authenticated && epoch === getAuthSessionEpoch()) handleUnauthorized(epoch)
  throw new Error(readableMessage(message, 'Unauthorized'))
}

function translateValidationMessage(message: string): string | undefined {
  const careerMatch = /^careers\.(\d+)\.(\w+) (.+)$/.exec(message)
  if (careerMatch) {
    const order = Number(careerMatch[1]) + 1
    const field = careerMatch[2]
    const rule = careerMatch[3]
    if ((field === 'startDate' || field === 'endDate') && rule.includes('valid ISO 8601 date string')) {
      return `第 ${order} 条履历的${field === 'startDate' ? '开始时间' : '结束时间'}格式不正确，请按 YYYY-MM 填写，例如 2024-03`
    }
    if (field === 'teamName' && (rule.includes('should not be empty') || rule.includes('must be a string'))) return `第 ${order} 条履历请填写球队名称`
    if (field === 'appearances' && rule.includes('integer')) return `第 ${order} 条履历的出场次数请填写整数`
    if (field === 'appearances' && rule.includes('not be less than 0')) return `第 ${order} 条履历的出场次数不能小于 0`
  }

  if (message.includes('lastContractEnd must be a valid ISO 8601 date string')) return '合同结束日期格式不正确，请重新选择'
  if (message.includes('birthDate must be a valid ISO 8601 date string')) return '出生日期格式不正确，请重新选择'
  return undefined
}

function readableMessage(message: unknown, fallback: string): string {
  const messages = (Array.isArray(message) ? message : [message]).filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
  return messages.map(translateValidationMessage).find(Boolean) ?? messages[0] ?? fallback
}

function parseUploadResponse<T>(data: string, statusCode: number): ApiResponse<T> | undefined {
  try {
    return JSON.parse(data)
  } catch (error) {
    if (statusCode === 401 && error instanceof SyntaxError) return undefined
    throw error
  }
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  data?: any,
): Promise<T> {
  const fullUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`
  const epoch = getAuthSessionEpoch()
  const token = authStore.getState().token

  const res = await Taro.request({
    url: fullUrl,
    method,
    data,
    header: { ...getHeaders(token), 'x-tifo-agent': '1' },
  })

  checkUnauthorized(res.statusCode, epoch, res.data?.message, !!token)

  if (res.statusCode < 200 || res.statusCode >= 300) {
    const msg = readableMessage(res.data?.message, `Request failed with status ${res.statusCode}`)
    throw Object.assign(new Error(msg), { statusCode: res.statusCode })
  }

  const body = res.data as ApiResponse<T>

  if (body.code !== 0) {
    throw new Error(readableMessage(body.message, 'Request failed'))
  }

  return body.data
}

export function get<T>(url: string, params?: object): Promise<T> {
  let fullUrl = url
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&')
    if (qs) fullUrl += `?${qs}`
  }
  return request<T>('GET', fullUrl)
}

export function post<T>(url: string, data?: any): Promise<T> {
  return request<T>('POST', url, data)
}

export function put<T>(url: string, data?: any): Promise<T> {
  return request<T>('PUT', url, data)
}

export function del<T>(url: string): Promise<T> {
  return request<T>('DELETE', url)
}

export async function uploadRecord(filePath: string, purpose?: string): Promise<{ url: string; id?: number }> {
  const epoch = getAuthSessionEpoch()
  const token = authStore.getState().token
  const res = await Taro.uploadFile({
    url: `${BASE_URL}/files/upload`,
    filePath,
    name: 'file',
    header: getAuthHeader(token),
    formData: purpose ? { purpose } : undefined,
  })

  const body = parseUploadResponse<{ url: string; id?: number }>(res.data as string, res.statusCode)
  checkUnauthorized(res.statusCode, epoch, body?.message, !!token)
  if (!body) throw new Error(`Request failed with status ${res.statusCode}`)

  if (body.code !== 0) {
    throw new Error(body.message || 'Upload failed')
  }

  return body.data
}

export async function upload(filePath: string, purpose?: string): Promise<string> {
  return (await uploadRecord(filePath, purpose)).url
}
