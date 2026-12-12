import { CATEGORY_LABELS, type EventCategory } from '../api/types'
import { categoryClass } from '../lib/categoryClass'

/** The category name with a small dot in the category's colour. */
export function CategoryTag({ category }: { category: EventCategory }) {
  return (
    <span className={`${categoryClass(category)} inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted`}>
      <span aria-hidden="true" className="size-2 rounded-full bg-[var(--cat)]" />
      {CATEGORY_LABELS[category]}
    </span>
  )
}
