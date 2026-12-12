import type { EventCategory } from '../api/types'

const CATEGORY_CLASSES: Record<EventCategory, string> = {
  CONCERT: 'cat-concert',
  CONFERENCE: 'cat-conference',
  SPORTS: 'cat-sports',
  THEATRE: 'cat-theatre',
  OTHER: 'cat-other',
}

/** The class that sets the category's colour, read by CategoryTag as `var(--cat)`. */
export function categoryClass(category: EventCategory): string {
  return CATEGORY_CLASSES[category]
}
