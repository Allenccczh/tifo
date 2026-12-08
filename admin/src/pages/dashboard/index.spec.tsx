import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/services/dashboard', () => ({
  getStats: vi.fn(),
}))

import { getStats } from '@/services/dashboard'
import DashboardPage from './index'

describe('DashboardPage', () => {
  it('shows loading spinner initially', () => {
    vi.mocked(getStats).mockReturnValue(new Promise(() => {})) // never resolves
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)
    expect(document.querySelector('.ant-spin')).toBeTruthy()
  })

  it('renders stat cards after data loads', async () => {
    vi.mocked(getStats).mockResolvedValue({
      totalUsers: 100, totalPlayers: 50, totalTeams: 20,
      pendingPlayerAudits: 5, pendingTeamAudits: 3, pendingAgentAudits: 2, todayNewUsers: 7,
    })
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('100')).toBeInTheDocument()
      expect(screen.getByText('50')).toBeInTheDocument()
      expect(screen.getByText('7')).toBeInTheDocument()
    })
  })

  it('shows error alert on API failure', async () => {
    vi.mocked(getStats).mockRejectedValue(new Error('Network error'))
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)
    await waitFor(() => {
      expect(screen.getByText('加载失败')).toBeInTheDocument()
    })
  })
})
