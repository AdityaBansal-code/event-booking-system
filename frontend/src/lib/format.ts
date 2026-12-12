// Change this one constant to show prices in another currency.
const CURRENCY = 'INR'

const priceFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: CURRENCY })

export function formatPrice(amount: number): string {
  return priceFormatter.format(amount)
}

/** Events are stored in UTC; by default they are shown in the visitor's own time zone. */
export function formatEventDay(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(new Date(iso))
}

export function formatEventTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(new Date(iso))
}

/** Same rule as the server: an event starting exactly now has started. */
export function hasStarted(iso: string, now: Date = new Date()): boolean {
  return new Date(iso).getTime() <= now.getTime()
}

/** The date filters are whole days in the visitor's time zone, sent to the server as UTC instants. */
export function dayStartIso(date: string): string {
  return new Date(`${date}T00:00:00`).toISOString()
}

export function dayEndIso(date: string): string {
  return new Date(`${date}T23:59:59.999`).toISOString()
}

/** Works in whole cents so 33.33 x 3 is exactly 99.99. The server calculates the real total; this is for display. */
export function totalPrice(unitPrice: number, quantity: number): number {
  return (Math.round(unitPrice * 100) * quantity) / 100
}

const pad = (value: number) => String(value).padStart(2, '0')

/** The value a datetime-local field expects: the instant in the visitor's own time zone. */
export function isoToLocalInput(iso: string): string {
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** What the visitor typed is their local time; the server stores UTC. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString()
}
