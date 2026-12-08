import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const navigateToMock = vi.fn()
const getApplicationsByJobMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: navigateToMock },
  useLoad: (cb: () => unknown) => { React.useEffect(() => { cb?.() }, []) },
  useRouter: () => ({ params: { jobId: '5' } }),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Empty: (props: { title?: string }) => React.createElement('div', { 'data-testid': 'empty' }, props.title),
  Button: (props: { children?: React.ReactNode; onClick?: (e: unknown) => void }) =>
    React.createElement('button', { onClick: props.onClick }, props.children),
}))

vi.mock('@/services/application.service', () => ({
  getApplicationsByJob: (...args: unknown[]) => getApplicationsByJobMock(...args),
  decideApplication: vi.fn(),
}))

vi.mock('@/utils/guestGuard', () => ({
  useGuestGuard: () => ({ checkGuest: vi.fn().mockResolvedValue(false) }),
}))

const flush = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

describe('JobApplicantsPage', async () => {
  const { default: JobApplicantsPage } = await import('./job-applicants')
  let container: HTMLDivElement

  beforeEach(() => {
    navigateToMock.mockReset()
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => { document.body.removeChild(container) })

  it('shows a 查看资料 affordance and navigates to the applicant detail on tap', async () => {
    getApplicationsByJobMock.mockResolvedValue({
      items: [{
        id: 1, playerId: 7, jobId: 5, teamId: 3, resumeType: 'profile_link',
        conversationId: null, status: 'pending', decidedAt: null, decisionReason: null,
        viewedByPlayer: false, createdAt: '2026-01-01T00:00:00.000Z',
        player: { id: 7, userId: 70, realName: '张三' },
      }],
      total: 1,
    })

    await act(async () => {
      createRoot(container).render(React.createElement(JobApplicantsPage))
    })
    await flush()

    expect(container.textContent).toContain('查看资料')
    const row = container.querySelector('.job-applicants__row') as HTMLElement
    expect(row).toBeTruthy()

    await act(async () => { row.click() })
    expect(navigateToMock).toHaveBeenCalledWith({ url: '/pages/home/player-detail/detail?id=7' })
  })
})
