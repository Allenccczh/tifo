import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth'
import AuthGuard from './AuthGuard'

function renderWithRouter(initialEntry = '/protected') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<AuthGuard />}>
          <Route path="protected" element={<div>Protected Content</div>} />
        </Route>
        <Route path="login" element={<div>Login Page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('AuthGuard', () => {
  beforeEach(() => {
    useAuthStore.getState().logout()
    localStorage.clear()
  })

  it('renders children when user is authenticated admin (userType=9)', () => {
    useAuthStore.getState().setAuth({
      token: 'admin-token',
      userId: 1,
      userType: 9,
      nickname: 'Admin',
      avatarUrl: null,
      phone: '13800000001',
    })
    renderWithRouter()
    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('redirects to /login when no token', () => {
    renderWithRouter()
    expect(screen.getByText('Login Page')).toBeInTheDocument()
  })

  it('redirects to /login when user is not admin (userType !== 9)', () => {
    // Manually set state without going through setAuth (which would throw for non-admin)
    useAuthStore.setState({ token: 'player-token', user: { token: 'player-token', userId: 2, userType: 1, nickname: 'Player', avatarUrl: null, phone: '13800000002' } })
    renderWithRouter()
    expect(screen.getByText('Login Page')).toBeInTheDocument()
  })
})
