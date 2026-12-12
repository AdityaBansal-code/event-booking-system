import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  /** An action to offer, such as clearing filters. */
  children?: ReactNode
}

/** Shown where a list would be when it has nothing in it. */
export function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-field/50 px-6 py-12 text-center">
      <p className="font-medium text-ink">{title}</p>
      {children}
    </div>
  )
}
