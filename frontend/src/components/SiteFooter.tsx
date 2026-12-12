import { Link } from 'react-router-dom'
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../api/types'
import { useAuth } from '../context/useAuth'
import { Wordmark } from './Wordmark'

const linkClasses = 'text-sm text-white/70 transition-colors hover:text-white'

export function SiteFooter() {
  const { user } = useAuth()

  return (
    <footer className="mt-20 bg-footer text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label="Event Booking home">
            <Wordmark light />
          </Link>
        </div>

        <nav aria-label="Explore">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/50">Explore</h2>
          <ul className="flex flex-col gap-2">
            <li>
              <Link to="/events" className={linkClasses}>
                All events
              </Link>
            </li>
            {user && (
              <li>
                <Link to="/bookings" className={linkClasses}>
                  My bookings
                </Link>
              </li>
            )}
          </ul>
        </nav>

        <nav aria-label="Categories">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/50">Categories</h2>
          <ul className="flex flex-col gap-2">
            {EVENT_CATEGORIES.map((category) => (
              <li key={category}>
                <Link to={`/events?category=${category}`} className={linkClasses}>
                  {CATEGORY_LABELS[category]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-white/50 sm:px-6">
          © 2026 Event Booking. Photography from Unsplash.
        </p>
      </div>
    </footer>
  )
}
