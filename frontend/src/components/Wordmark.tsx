/** The product name with a small ticket mark. The mark is decoration, so it is hidden from screen readers. */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-semibold text-ink">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true" className="text-accent">
        <path
          d="M3 6.5A1.5 1.5 0 0 1 4.5 5h13A1.5 1.5 0 0 1 19 6.5V9a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 15.5V13a2 2 0 0 0 0-4V6.5Z"
          fill="currentColor"
        />
        <path d="M13 5.5v11" stroke="var(--color-surface)" strokeWidth="1.5" strokeDasharray="1.5 2" />
      </svg>
      Event Booking
    </span>
  )
}
