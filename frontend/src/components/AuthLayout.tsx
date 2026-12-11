import type { ReactNode } from 'react'
import { Wordmark } from './Wordmark'

/** Frame shared by the login and register pages. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-4 py-6 sm:px-6">
      <header>
        <Wordmark />
      </header>
      <main className="flex flex-1 items-start justify-center pt-10 sm:items-center sm:pt-0">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <h1 className="mb-6 font-display text-2xl font-semibold text-ink">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  )
}
