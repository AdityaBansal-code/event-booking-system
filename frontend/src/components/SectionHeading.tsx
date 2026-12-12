import type { ReactNode } from 'react'

interface SectionHeadingProps {
  title: string
  /** Lets the section name itself for screen readers with aria-labelledby. */
  id?: string
  /** A link or control at the far end of the row. */
  children?: ReactNode
}

export function SectionHeading({ title, id, children }: SectionHeadingProps) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 id={id} className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {title}
      </h2>
      {children}
    </div>
  )
}
