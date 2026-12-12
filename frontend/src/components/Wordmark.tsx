import { TicketIcon } from './icons'

/** The product name with a ticket mark. The mark is decoration, so it is hidden from screen readers. */
export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>
      <TicketIcon className={`size-6 ${light ? 'text-white' : 'text-accent'}`} />
      Event Booking
    </span>
  )
}
