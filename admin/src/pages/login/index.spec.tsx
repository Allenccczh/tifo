import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import LoginPage from './index'

// Mock the auth service
vi.mock('@/services/auth', () => ({
  login: vi.fn(),
  getProfile: vi.fn(),
}))

// Mock useNavigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  function renderLogin() {
    return render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    )
  }

  it('renders phone and password inputs', () => {
    renderLogin()
    expect(screen.getByLabelText('手机号')).toBeInTheDocument()
    expect(screen.getByLabelText('密码')).toBeInTheDocument()
  })

  it('renders login button', () => {
    renderLogin()
    // antd Button inserts a space between CJK characters
    expect(screen.getByRole('button', { name: /登\s*录/ })).toBeInTheDocument()
  })

  it('renders TiFo admin title', () => {
    renderLogin()
    expect(screen.getByText('TiFo 管理后台')).toBeInTheDocument()
  })
})
