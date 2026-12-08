import { describe, it, expect } from 'vitest'
import { getErrorMessage } from './error'

describe('getErrorMessage', () => {
  it('returns the message of an Error', () => {
    expect(getErrorMessage(new Error('boom'), 'fallback')).toBe('boom')
  })

  it('returns the message of a plain object with a string message', () => {
    expect(getErrorMessage({ message: '出错了' }, 'fallback')).toBe('出错了')
  })

  it('falls back when message is empty', () => {
    expect(getErrorMessage(new Error(''), '操作失败')).toBe('操作失败')
  })

  it('falls back when message is missing or non-string', () => {
    expect(getErrorMessage({}, 'fallback')).toBe('fallback')
    expect(getErrorMessage({ message: 123 }, 'fallback')).toBe('fallback')
  })

  it('falls back for null/undefined/primitive errors', () => {
    expect(getErrorMessage(null, 'fallback')).toBe('fallback')
    expect(getErrorMessage(undefined, 'fallback')).toBe('fallback')
    expect(getErrorMessage('oops', 'fallback')).toBe('fallback')
  })

  it('uses the default fallback when none provided', () => {
    expect(getErrorMessage(null)).toBe('操作失败')
  })
})
