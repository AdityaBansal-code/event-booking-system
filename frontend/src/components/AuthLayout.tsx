import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Wordmark } from './Wordmark'

/** Frame shared by the login and register pages: a photograph beside the form on wide screens. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-footer lg:block">
        <img src="/images/site/auth.jpg" alt="" decoding="async" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/40" />
        <div className="relative p-10">
          <Wordmark light />
        </div>
      </aside>

      <main className="flex flex-col px-4 py-8 sm:px-8">
        <Link to="/" aria-label="Event Booking home" className="w-fit lg:hidden">
          <Wordmark />
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="mb-8 font-display text-3xl font-semibold tracking-tight text-ink">{title}</h1>
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
