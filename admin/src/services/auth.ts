import request from './request'
import type { LoginResponse } from '@/types/user'

export async function login(phone: string, password: string): Promise<LoginResponse> {
  return request.post('/auth/login/phone', { phone, password })
}

export async function getProfile() {
  return request.get('/auth/profile')
}
