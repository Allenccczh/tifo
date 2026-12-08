import { post, get, put, del } from '@/utils/request'
import type { LoginResponse, SetUserTypePayload, SetActiveRolePayload, Role, User } from '@/types'
import { clearPendingReferrer, getPendingReferrer } from '@/utils/referral'

async function login(path: string, credentials: Record<string, string>): Promise<LoginResponse> {
  const referrerId = getPendingReferrer()
  const result = await post<LoginResponse>(path, { ...credentials, ...(referrerId && { referrerId }) })
  if (referrerId && referrerId === getPendingReferrer()) clearPendingReferrer()
  return result
}

export function loginByWechat(code: string, phoneCode: string): Promise<LoginResponse> {
  return login('/auth/login/wechat', { code, phoneCode })
}

export function loginByPhone(phone: string, password: string): Promise<LoginResponse> {
  return login('/auth/login/phone', { phone, password })
}

export function getProfile(): Promise<User> {
  return get<User>('/auth/profile')
}

export function recordActivity(): Promise<void> {
  return post<void>('/auth/activity')
}

export function setUserType(payload: SetUserTypePayload): Promise<{ token: string; userType: number }> {
  return put<{ token: string; userType: number }>('/auth/user-type', payload)
}

export function setActiveRole(
  payload: SetActiveRolePayload,
): Promise<{ token: string; userType: number; roles: Role[]; activeRole: Role }> {
  return put('/auth/active-role', payload)
}

export function updateProfile(data: { nickname?: string; avatarUrl?: string }): Promise<User> {
  return put<User>('/auth/profile', data)
}

export function setPassword(phoneCode: string, password: string): Promise<{ success: boolean }> {
  return put<{ success: boolean }>('/auth/password', { phoneCode, password })
}

export function deleteAccount(): Promise<{ success: boolean }> {
  return del<{ success: boolean }>('/auth/account')
}

export function getUserRoles(userId: number): Promise<{ roles: string[] }> {
  return get<{ roles: string[] }>(`/auth/users/${userId}/roles`)
}
