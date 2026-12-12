import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from './Button'
import { SearchIcon } from './icons'

/** The big search at the top of the home page. It opens the events page with the words filled in. */
function HeroSearch() {
  const navigate = useNavigate()
  const [text, setText] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = text.trim()
    navigate(trimmed ? `/events?name=${encodeURIComponent(trimmed)}` : '/events')
  }

  return (
    <form
      role="search"
      aria-label="Find events"
      onSubmit={handleSubmit}
      className="flex w-full max-w-xl items-center gap-2 rounded-xl bg-surface p-2 shadow-overlay"
    >
      <label className="relative flex-1">
        <span className="sr-only">Event name</span>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search by event name"
          className="h-12 w-full rounded-lg bg-transparent pl-10 pr-3 text-base text-ink placeholder:text-ink-muted focus:outline-none"
        />
      </label>
      <Button type="submit" size="lg">
        Search
      </Button>
    </form>
  )
}

interface HeroProps {
  title: string
  subtitle: string
  /** Extra content under the search, such as sign-up buttons. */
  children?: ReactNode
}

export function Hero({ title, subtitle, children }: HeroProps) {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-footer text-white">
      <img
        src="/images/site/hero.jpg"
        alt=""
        decoding="async"
        fetchPriority="high"
        className="absolute inset-0 -z-10 size-full object-cover"
      />
      {/* Keeps the headline readable on any part of the photograph. */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/55 to-black/20" />
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-20 sm:px-6 sm:py-28">
        <h1 id="hero-title" className="max-w-2xl font-display text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
          {title}
        </h1>
        <p className="max-w-xl text-lg text-white/80">{subtitle}</p>
        <HeroSearch />
        {children}
      </div>
    </section>
  )
}
