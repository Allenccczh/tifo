import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth'

export default function AuthGuard() {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)

  const isAdmin = user?.roles?.includes('admin') ?? user?.userType === 9
  if (!token || !isAdmin) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
