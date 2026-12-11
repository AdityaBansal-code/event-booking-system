import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { destinationAfterLogin } from '../lib/navigation'

interface ProtectedRouteProps {
  requireAdmin?: boolean
}

/** Lets only logged-in users through, and for admin pages only admins. */
export function ProtectedRoute({ requireAdmin = false }: ProtectedRouteProps) {
  const { user, isAdmin } = useAuth()
  const location = useLocation()

  if (!user) {
    // Remember where they were going so login can send them back.
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

/** For login and register: a user who is already logged in has no reason to see them. */
export function PublicOnlyRoute() {
  const { user } = useAuth()
  const location = useLocation()

  if (user) {
    return <Navigate to={destinationAfterLogin(location.state)} replace />
  }

  return <Outlet />
}
