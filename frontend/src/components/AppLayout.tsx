import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { buttonClasses } from '../lib/buttonClasses'
import { Button } from './Button'
import { CloseIcon, MenuIcon, SearchIcon } from './icons'
import { SiteFooter } from './SiteFooter'
import { Wordmark } from './Wordmark'

const navLinkClasses = ({ isActive }: { isActive: boolean }) =>
  `relative flex items-center py-4 text-sm font-medium transition-colors ${
    isActive
      ? 'text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-accent'
      : 'text-ink-muted hover:text-ink'
  }`

const mobileLinkClasses = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2.5 text-base font-medium ${isActive ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-page'}`

/** The search box in the header: sends the visitor to the events page with their words filled in. */
function HeaderSearch({ className = '', onSearched }: { className?: string; onSearched?: () => void }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = text.trim()
    navigate(trimmed ? `/events?name=${encodeURIComponent(trimmed)}` : '/events')
    setText('')
    onSearched?.()
  }

  return (
    <form role="search" aria-label="Search events" onSubmit={handleSubmit} className={className}>
      <label className="relative block">
        <span className="sr-only">Search events</span>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search events"
          className="h-10 w-full rounded-full border border-line bg-page pl-9 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
      </label>
    </form>
  )
}

/** The frame around every page: header, content and footer. What the header offers depends on who is logged in. */
export function AppLayout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  // A new page should start at the top, not wherever the previous one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  function handleLogout() {
    closeMenu()
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" aria-label="Event Booking home" className="py-3.5">
            <Wordmark />
          </Link>

          <nav aria-label="Main" className="hidden items-stretch gap-6 md:flex">
            <NavLink to="/events" className={navLinkClasses}>
              Events
            </NavLink>
            {user && (
              <NavLink to="/bookings" className={navLinkClasses}>
                My bookings
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClasses}>
                Admin
              </NavLink>
            )}
          </nav>

          <HeaderSearch className="ml-auto hidden w-64 md:block" />

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <span className="text-sm text-ink-muted">{user.name}</span>
                <Button variant="secondary" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className={buttonClasses('ghost')}>
                  Log in
                </Link>
                <Link to="/register" className={buttonClasses('primary')}>
                  Sign up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="ml-auto grid size-10 place-items-center rounded-lg text-ink hover:bg-page md:hidden"
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-menu" className="border-t border-line bg-surface px-4 pb-5 pt-4 md:hidden">
            <HeaderSearch onSearched={closeMenu} />
            <nav aria-label="Mobile" className="mt-3 flex flex-col gap-1">
              <NavLink to="/events" className={mobileLinkClasses} onClick={closeMenu}>
                Events
              </NavLink>
              {user && (
                <NavLink to="/bookings" className={mobileLinkClasses} onClick={closeMenu}>
                  My bookings
                </NavLink>
              )}
              {isAdmin && (
                <NavLink to="/admin" className={mobileLinkClasses} onClick={closeMenu}>
                  Admin
                </NavLink>
              )}
            </nav>
            <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
              {user ? (
                <>
                  <span className="flex-1 text-sm text-ink-muted">{user.name}</span>
                  <Button variant="secondary" onClick={handleLogout}>
                    Log out
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={closeMenu} className={`${buttonClasses('secondary')} flex-1`}>
                    Log in
                  </Link>
                  <Link to="/register" onClick={closeMenu} className={`${buttonClasses('primary')} flex-1`}>
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Keyed by path, so each page fades in as the route changes. */}
      <main key={location.pathname} className="animate-page-in flex-1">
        <Outlet />
      </main>

      <SiteFooter />
    </div>
  )
}
