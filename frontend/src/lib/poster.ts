import type { EventCategory } from '../api/types'

/** How many photographs exist per category in `public/images/events`. */
const PHOTOS_PER_CATEGORY: Record<EventCategory, number> = {
  CONCERT: 4,
  CONFERENCE: 2,
  SPORTS: 3,
  THEATRE: 3,
  OTHER: 3,
}

/** A small, stable hash, so the same event code always lands on the same photograph. */
function hash(text: string): number {
  let value = 0
  for (const character of text) value = (value * 31 + character.charCodeAt(0)) >>> 0
  return value
}

/**
 * Events carry no image of their own, so each one is given a photograph from its category's set.
 * The choice depends only on the event code, so an event keeps the same picture on every screen.
 */
export function posterFor(event: { eventCode: string; category: EventCategory }): string {
  const number = (hash(event.eventCode) % PHOTOS_PER_CATEGORY[event.category]) + 1
  return `/images/events/${event.category.toLowerCase()}-${number}.jpg`
}
