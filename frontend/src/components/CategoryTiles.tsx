import { Link } from 'react-router-dom'
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '../api/types'
import { PosterImage } from './PosterImage'

/** A photograph per category, each leading to the events of that category. */
export function CategoryTiles() {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {EVENT_CATEGORIES.map((category) => (
        <li key={category}>
          <Link
            to={`/events?category=${category}`}
            className="group relative block overflow-hidden rounded-xl"
          >
            <PosterImage src={`/images/events/${category.toLowerCase()}-1.jpg`} className="aspect-[4/5]" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <span className="absolute inset-x-0 bottom-0 p-4 font-display text-xl font-semibold text-white">
              {CATEGORY_LABELS[category]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
