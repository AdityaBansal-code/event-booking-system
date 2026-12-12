import type { ReactNode } from 'react'

/** The page's content column: one width and one set of side margins everywhere. */
export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>
}
