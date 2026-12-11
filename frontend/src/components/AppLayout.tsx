import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { Button } from './Button'
import { Wordmark } from './Wordmark'

function NavItem({ to, end, children }: { to: string; end?: boolean; children: string }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          isActive ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
        }`
      }
    >
      {children}
    </NavLink>
  )
}

/** The frame around every page that needs a login: navigation, who is logged in, and Log out. */
export function AppLayout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <Wordmark />
          {/* On phones the navigation drops to its own full-width row; from `md` up it sits beside the logo. */}
          <nav aria-label="Main" className="order-last flex w-full items-center gap-1 md:order-none md:w-auto md:flex-1">
            <NavItem to="/" end>
              Events
            </NavItem>
            <NavItem to="/bookings">My bookings</NavItem>
            {isAdmin && <NavItem to="/admin">Admin</NavItem>}
          </nav>
          <div className="ml-auto flex items-center gap-3 md:ml-0">
            <span className="hidden text-sm text-ink-muted sm:inline">{user?.name}</span>
            <Button variant="secondary" onClick={handleLogout}>
              Log out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
