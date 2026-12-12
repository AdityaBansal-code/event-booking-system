import { Link } from 'react-router-dom'
import { Container } from '../components/Container'
import { CategoryTiles } from '../components/CategoryTiles'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { EventGrid, EventGridSkeleton } from '../components/EventGrid'
import { Hero } from '../components/Hero'
import { ArrowRightIcon } from '../components/icons'
import { SectionHeading } from '../components/SectionHeading'
import { useAuth } from '../context/useAuth'
import { useEvents } from '../hooks/useEvents'
import { useNow } from '../hooks/useNow'

const NO_FILTERS = {}
/** How many events each of the two rows on the home page shows. */
const ROW_SIZE = 3

const seeAllLinkClasses = 'inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline'

/** The home page of a logged-in visitor: a search, what is on soonest, and the categories. */
export function HomePage() {
  const { api, user } = useAuth()
  const { status, events, total, error, retry } = useEvents(api, NO_FILTERS)
  const now = useNow()
  const soonest = events.slice(0, ROW_SIZE)
  const more = events.slice(ROW_SIZE, ROW_SIZE * 2)

  return (
    <>
      <Hero title={`Hello, ${user?.name.split(' ')[0]}`} subtitle="Concerts, sport, theatre and conferences, all in one place." />

      <Container className="flex flex-col gap-16 pt-14">
        <section aria-labelledby="soon-title">
          <SectionHeading id="soon-title" title="Happening soon">
            {total > 0 && (
              <Link to="/events" className={seeAllLinkClasses}>
                See all {total} events
                <ArrowRightIcon className="size-4" />
              </Link>
            )}
          </SectionHeading>

          {status === 'error' && <ErrorPanel message={error} onRetry={retry} />}
          {status === 'loading' && events.length === 0 && <EventGridSkeleton count={ROW_SIZE} />}
          {status === 'success' && events.length === 0 && <EmptyState title="No upcoming events" />}
          {soonest.length > 0 && <EventGrid events={soonest} now={now} />}
        </section>

        <section aria-labelledby="categories-title">
          <SectionHeading id="categories-title" title="Browse by category" />
          <CategoryTiles />
        </section>

        {more.length > 0 && (
          <section aria-labelledby="more-title">
            <SectionHeading id="more-title" title="More to explore" />
            <EventGrid events={more} now={now} />
          </section>
        )}
      </Container>
    </>
  )
}
