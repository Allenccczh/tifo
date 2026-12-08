import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import AuditRejectionNotice from './audit-rejection-notice'

describe('AuditRejectionNotice', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  function render(props: { auditStatus?: number; rejectReason?: string | null }) {
    act(() => root.render(<AuditRejectionNotice {...props} />))
  }

  it('shows the rejection reason only for rejected profiles', () => {
    render({ auditStatus: 2, rejectReason: '请补充球队证明材料' })

    expect(container.querySelector('.audit-rejection-notice')).not.toBeNull()
    expect(container.textContent).toContain('请补充球队证明材料')
  })

  it.each([
    [{ auditStatus: 0, rejectReason: '原因' }],
    [{ auditStatus: 1, rejectReason: '原因' }],
    [{ auditStatus: 3, rejectReason: '原因' }],
    [{ auditStatus: 2, rejectReason: '' }],
    [{ auditStatus: 2, rejectReason: '  ' }],
    [{ auditStatus: 2, rejectReason: null }],
  ])('hides the notice when there is no active rejection reason', (props) => {
    render(props)

    expect(container.querySelector('.audit-rejection-notice')).toBeNull()
  })
})
