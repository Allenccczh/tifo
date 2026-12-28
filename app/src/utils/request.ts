import { localRequest } from './local-request'
import Taro from '@tarojs/taro'
import { authStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import type { ApiResponse } from '@/types/api'
import { preserveReferralEntry } from './referral'
import { UPLOAD_MAX_SIZE_MB } from './labels'
import { ensureServerConfig, getApiBaseUrl, getServerUrl, isServerConfigReady } from './server-config'

/** Resolve a server-relative path (e.g. /uploads/xxx.jpeg) to a full URL */
export function resolveFileUrl(url?: string | null): string {
  if (!url) return ''
  if (process.env.TARO_APP_LOCAL_MOCK === '1') return /^https?:|^\/\//i.test(url) ? '' : url
  if (url.startsWith('http')) return url
  if (process.env.TARO_ENV === 'h5') return url
  return `${getServerUrl()}${url}`
}

/** Keep our own uploaded file URLs environment-independent when persisting them. */
export function toServerRelativeFileUrl(url: string): string {
  const serverOrigin = getServerUrl()
  const uploadOrigin = `${serverOrigin}/uploads/`
  return serverOrigin && url.startsWith(uploadOrigin) ? url.slice(serverOrigin.length) : url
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

const IMAGE_TOO_LARGE = `单张图片不能超过 ${UPLOAD_MAX_SIZE_MB}MB，请压缩后重试`
const MAX_IMAGE_BYTES = UPLOAD_MAX_SIZE_MB * 1024 * 1024

async function prepareTeamLogo(path: string) {
  const fs = Taro.getFileSystemManager()
  if (fs.statSync(path).size <= MAX_IMAGE_BYTES) return path

  // Keep the original dimensions on the first pass. Never flatten a transparent or animated logo.
  const { type, width, height } = await Taro.getImageInfo({ src: path })
  if (type === 'jpeg' || type === 'jpg') {
    const edge = Math.min(4096, Math.max(width, height))
    const resize = width >= height ? { compressedWidth: edge } : { compressedHeight: edge }
    for (const options of [{ quality: 90 }, { quality: 80, ...resize }]) {
      const result = await Taro.compressImage({ src: path, ...options }).catch(() => undefined)
      if (result?.tempFilePath && fs.statSync(result.tempFilePath).size <= MAX_IMAGE_BYTES) return result.tempFilePath
    }
  }
  throw new Error(IMAGE_TOO_LARGE)
}

function parseUploadResponse<T>(data: string): ApiResponse<T> | undefined {
  try {
    return JSON.parse(data)
  } catch {
    return undefined
  }
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  data?: any,
): Promise<T> {
  if (process.env.TARO_APP_LOCAL_MOCK === '1') return localRequest(method, url, data) as T
  if (!isServerConfigReady()) await ensureServerConfig()
  const fullUrl = url.startsWith('http') ? url : `${getApiBaseUrl()}${url}`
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
  if (!isServerConfigReady()) await ensureServerConfig()
  const epoch = getAuthSessionEpoch()
  const token = authStore.getState().token
  if (process.env.TARO_ENV === 'weapp' && purpose === 'logo') {
    filePath = await prepareTeamLogo(filePath)
    if (epoch !== getAuthSessionEpoch()) throw new Error('登录状态已变更，请重新上传')
  }
  if (process.env.TARO_APP_LOCAL_MOCK === '1') throw new Error('本地模拟环境已关闭上传')
  const res = await Taro.uploadFile({
    url: `${getApiBaseUrl()}/files/upload`,
    filePath,
    name: 'file',
    header: getAuthHeader(token),
    formData: purpose ? { purpose } : undefined,
  })

  if (res.statusCode === 413) throw new Error(IMAGE_TOO_LARGE)
  const body = parseUploadResponse<{ url: string; id?: number }>(res.data as string)
  checkUnauthorized(res.statusCode, epoch, body?.message, !!token)
  if (res.statusCode < 200 || res.statusCode >= 300 || body?.code !== 0 || !body.data?.url) {
    if (body?.message === `File size exceeds ${UPLOAD_MAX_SIZE_MB}MB limit`) throw new Error(IMAGE_TOO_LARGE)
    throw new Error(readableMessage(body?.message, '上传失败，请稍后重试'))
  }

  return body.data
}

export async function upload(filePath: string, purpose?: string): Promise<string> {
  return (await uploadRecord(filePath, purpose)).url
}
