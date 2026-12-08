import { describe, it, expect } from 'vitest'
import { resolveInviteError } from './invite'

describe('resolveInviteError', () => {
  it('translates the duplicate/already-member server message', () => {
    expect(resolveInviteError(new Error('Already member or invited'))).toBe('该球员已是成员或已被邀请')
  })

  it('passes through other readable messages unchanged', () => {
    expect(resolveInviteError(new Error('Player not found'))).toBe('Player not found')
    expect(resolveInviteError({ message: '球队不存在' })).toBe('球队不存在')
  })

  it('falls back to 邀请失败 for empty or unknown errors', () => {
    expect(resolveInviteError(new Error(''))).toBe('邀请失败')
    expect(resolveInviteError(null)).toBe('邀请失败')
    expect(resolveInviteError(undefined)).toBe('邀请失败')
  })
})
