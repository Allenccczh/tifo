import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ProfileActions from './profile-actions'

describe('profile moderation actions', () => {
  it.each([0, 1, 2])('allows taking down visible status %i directly', (auditStatus) => {
    render(<ProfileActions auditStatus={auditStatus} onAction={vi.fn()} onEdit={vi.fn()} onBack={vi.fn()} />)
    expect(screen.getByRole('button', { name: /下\s*架/ })).toBeTruthy()
  })

  it('only offers explicit restoration when a profile is taken down', () => {
    const onAction = vi.fn()
    render(<ProfileActions auditStatus={3} onAction={onAction} onEdit={vi.fn()} onBack={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /下\s*架/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /驳\s*回/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '重新上架' }))
    expect(onAction).toHaveBeenCalledWith('approve')
  })

  it('allows reviewing a hidden resubmission without losing its takedown state', () => {
    const onAction = vi.fn()
    render(<ProfileActions auditStatus={3} takedownReviewPending onAction={onAction} onEdit={vi.fn()} onBack={vi.fn()} />)
    expect(screen.getByRole('button', { name: /驳\s*回/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '通过并上架' }))
    expect(onAction).toHaveBeenCalledWith('approve')
  })

  it('uses one rejection action for an approved profile and requires a reason', () => {
    render(<ProfileActions auditStatus={1} onAction={vi.fn()} onEdit={vi.fn()} onBack={vi.fn()} />)
    expect(screen.queryByText('举报驳回')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /驳\s*回/ }))
    expect(screen.getByRole('button', { name: /OK/ }).hasAttribute('disabled')).toBe(true)
  })

  it('requires a nonblank reason for takedown', () => {
    render(<ProfileActions auditStatus={1} onAction={vi.fn()} onEdit={vi.fn()} onBack={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /下\s*架/ }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: /OK/ }).hasAttribute('disabled')).toBe(true)
  })
})
