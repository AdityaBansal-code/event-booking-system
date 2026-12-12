import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  /** Controls on the right, such as a "New event" button. */
  children?: ReactNode
}

/** The title row every page starts with, so headings look the same everywhere. */
export function PageHeader({ title, children }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
      {children}
    </div>
  )
}
