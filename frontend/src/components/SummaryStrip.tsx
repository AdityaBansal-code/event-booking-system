import type { EventSummary } from '../api/events'

const numberFormatter = new Intl.NumberFormat('en-IN')

function Figure({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-semibold tabular-nums tracking-tight text-ink">
        {value === null ? '—' : numberFormatter.format(value)}
      </dd>
    </div>
  )
}

/** The admin's overview of the events that have not started. Shows dashes until the figures arrive. */
export function SummaryStrip({ summary }: { summary: EventSummary | null }) {
  return (
    // The group carries the name: a role on the <dl> itself would hide its terms from screen readers.
    <div role="group" aria-label="Overview">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Upcoming events" value={summary?.upcomingEvents ?? null} />
        <Figure label="Seats available" value={summary?.seatsAvailable ?? null} />
        <Figure label="Almost full" value={summary?.almostFull ?? null} />
        <Figure label="Sold out" value={summary?.soldOut ?? null} />
      </dl>
    </div>
  )
}
