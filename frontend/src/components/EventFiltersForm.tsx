import { useState } from 'react'
import { hasActiveFilters, type EventFilters } from '../api/events'
import { CATEGORY_LABELS, EVENT_CATEGORIES, type EventCategory } from '../api/types'
import { Button } from './Button'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

interface EventFiltersFormProps {
  value: EventFilters
  onChange: (filters: EventFilters) => void
}

/** The filters beyond name and category, which are tucked away until needed. */
function hasAdvancedFilters(filters: EventFilters): boolean {
  return Boolean(
    filters.venue?.trim() || filters.fromDate || filters.toDate || filters.minPrice?.trim() || filters.maxPrice?.trim(),
  )
}

export function EventFiltersForm({ value, onChange }: EventFiltersFormProps) {
  // Open from the start when a filter hidden in here is already in use, so it is never invisible.
  const [expanded, setExpanded] = useState(() => hasAdvancedFilters(value))
  const update = (changes: EventFilters) => onChange({ ...value, ...changes })

  return (
    <form
      role="search"
      aria-label="Filter events"
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4"
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr] lg:grid-cols-[2fr_1fr_auto]">
        <TextField
          label="Event name"
          type="search"
          value={value.name ?? ''}
          onChange={(event) => update({ name: event.target.value })}
        />
        <SelectField
          label="Category"
          value={value.category ?? ''}
          onChange={(event) => update({ category: event.target.value as EventCategory | '' })}
        >
          <option value="">All categories</option>
          {EVENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>
        {/* The label above the fields is about 28px tall, so the buttons are lowered to line up with the inputs. */}
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1 lg:mt-7">
          <Button
            variant="secondary"
            aria-expanded={expanded}
            aria-controls="more-event-filters"
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? 'Fewer filters' : 'More filters'}
          </Button>
          {hasActiveFilters(value) && (
            <Button variant="secondary" onClick={() => onChange({})}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <div id="more-event-filters" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <TextField label="Venue" value={value.venue ?? ''} onChange={(event) => update({ venue: event.target.value })} />
          <TextField
            label="From"
            type="date"
            value={value.fromDate ?? ''}
            onChange={(event) => update({ fromDate: event.target.value })}
          />
          <TextField
            label="To"
            type="date"
            value={value.toDate ?? ''}
            onChange={(event) => update({ toDate: event.target.value })}
          />
          <TextField
            label="Min price"
            type="number"
            min={0}
            inputMode="decimal"
            value={value.minPrice ?? ''}
            onChange={(event) => update({ minPrice: event.target.value })}
          />
          <TextField
            label="Max price"
            type="number"
            min={0}
            inputMode="decimal"
            value={value.maxPrice ?? ''}
            onChange={(event) => update({ maxPrice: event.target.value })}
          />
        </div>
      )}
    </form>
  )
}
