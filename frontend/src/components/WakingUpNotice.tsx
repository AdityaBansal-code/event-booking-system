/** How long a login or sign-up may take before we explain that the server is waking up. */
export const WAKING_UP_AFTER_MS = 5000

/** Explains a long wait on the first request, while the API's free host wakes from sleep. */
export function WakingUpNotice({ show }: { show: boolean }) {
  // The live region is always present, so screen readers announce the text when it appears.
  return (
    <p role="status" aria-live="polite" className="min-h-5 text-center text-sm text-ink-muted">
      {show ? 'The server is waking up. This can take up to a minute.' : null}
    </p>
  )
}
