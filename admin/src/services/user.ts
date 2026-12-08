import request from './request'
import type { PaginatedResult } from '@/types/api'
import type { User } from '@/types/user'

export function getUsers(params?: Record<string, any>): Promise<PaginatedResult<User>> {
  return request.get('/admin/users', { params })
}

export function getUserDetail(id: number): Promise<User> {
  return request.get(`/admin/users/${id}`)
}

export function editUser(id: number, data: Record<string, any>) {
  return request.put(`/admin/users/${id}`, data)
}

export function setRoleVerification(id: number, role: 'team' | 'agent', isVerified: boolean) {
  return request.put(`/admin/users/${id}/verifications/${role}`, { isVerified })
}

export function grantRole(id: number, role = 'admin'): Promise<{ roles: string[] }> {
  return request.post(`/admin/users/${id}/roles`, { role })
}

export function revokeRole(id: number, role = 'admin'): Promise<{ roles: string[] }> {
  return request.delete(`/admin/users/${id}/roles/${role}`)
}
