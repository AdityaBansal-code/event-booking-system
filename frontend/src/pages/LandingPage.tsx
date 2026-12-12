import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CategoryTiles } from '../components/CategoryTiles'
import { Container } from '../components/Container'
import { Hero } from '../components/Hero'
import { SearchIcon, SeatIcon, TicketIcon } from '../components/icons'
import { SectionHeading } from '../components/SectionHeading'
import { buttonClasses } from '../lib/buttonClasses'

function Step({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3">
      <span className="grid size-11 place-items-center rounded-lg bg-accent-soft text-accent">{icon}</span>
      <h3 className="font-display text-xl font-semibold tracking-tight text-ink">{title}</h3>
      <p className="text-ink-muted">{children}</p>
    </li>
  )
}

/** The home page of a visitor who is not logged in. Events are only shown after logging in. */
export function LandingPage() {
  return (
    <>
      <Hero title="Find your next live experience" subtitle="Concerts, sport, theatre and conferences, all in one place.">
        <div className="flex flex-wrap gap-3">
          <Link to="/register" className={buttonClasses('primary', 'lg')}>
            Create an account
          </Link>
          <Link
            to="/login"
            className="inline-flex h-12 items-center justify-center rounded-lg border border-white/40 px-6 text-base font-medium text-white transition-colors hover:bg-white/10"
          >
            Log in
          </Link>
        </div>
      </Hero>

      <Container className="flex flex-col gap-16 pt-14">
        <section aria-labelledby="categories-title">
          <SectionHeading id="categories-title" title="Browse by category" />
          <CategoryTiles />
        </section>

        <section aria-labelledby="how-title">
          <SectionHeading id="how-title" title="How it works" />
          <ol className="grid gap-8 md:grid-cols-3">
            <Step icon={<SearchIcon />} title="Browse">
              Search upcoming events by name, venue, category, date or price.
            </Step>
            <Step icon={<TicketIcon />} title="Book">
              Choose how many tickets you need and see the total before you confirm.
            </Step>
            <Step icon={<SeatIcon />} title="Manage">
              Review your bookings, and cancel any time before the event starts.
            </Step>
          </ol>
        </section>
      </Container>
    </>
  )
}
