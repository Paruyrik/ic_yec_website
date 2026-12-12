'use client'

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useTransition, useState, useEffect, useRef } from 'react'

const STATUSES = [
  { label: 'Happening now', value: 'ongoing' },
  { label: 'Completed', value: 'completed' },
  { label: 'Upcoming',  value: 'upcoming' },
]

const ROLES = [
  { label: 'Coordinated by IC-YEC', value: 'coordinator' },
  { label: 'Partner project',       value: 'partner' },
]

const THEMES = [
  { label: 'Art',                    value: 'art' },
  { label: 'Sport',                  value: 'sport' },
  { label: 'Emotional intelligence', value: 'emotional-intelligence' },
  { label: 'Training',               value: 'training' },
  { label: 'Inclusion',              value: 'inclusion' },
  { label: 'Digital',                value: 'digital' },
  { label: 'Environment',            value: 'environment' },
]

interface Props {
  total: number
  currentStatus: string
  currentTheme: string
  currentRole: string
  currentQ: string
  currentCountry?: string
}

export function ProjectsFilterBar({ total, currentStatus, currentTheme, currentRole, currentQ, currentCountry }: Props) {
  const router    = useRouter()
  const pathname  = usePathname()
  const params    = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [q, setQ] = useState(currentQ)
  const debounce  = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep local search input in sync if the URL changes (e.g. browser back)
  useEffect(() => { setQ(currentQ) }, [currentQ])

  function push(updates: Record<string, string>) {
    const next = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v); else next.delete(k)
    }
    next.delete('page') // reset to page 1 on any filter change
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }))
  }

  function handleSearch(value: string) {
    setQ(value)
    if (debounce.current) clearTimeout(debounce.current)
    debounce.current = setTimeout(() => push({ q: value }), 380)
  }

  const hasAny = Boolean(currentStatus || currentTheme || currentRole || currentQ || currentCountry)

  return (
    <div className={`filters${isPending ? ' is-pending' : ''}`} aria-busy={isPending}>
      <div className="filters__row">
        <label className="search-field">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="sr-only">Search projects</span>
          <input type="search" value={q} onChange={(e) => handleSearch(e.target.value)} placeholder="Search projects" />
        </label>

        <select className="select" value={currentTheme} onChange={(e) => push({ theme: e.target.value })} aria-label="Filter by theme">
          <option value="">All themes</option>
          {THEMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>

        <select className="select" value={currentRole} onChange={(e) => push({ role: e.target.value })} aria-label="Filter by role">
          <option value="">Any role</option>
          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>

      <div className="filters__row">
        <div className="chips chips--scroll" role="group" aria-label="Filter by status">
          {[{ label: 'All', value: '' }, ...STATUSES].map((s) => (
            <button
              key={s.value || 'all'}
              type="button"
              className={`filter-chip${currentStatus === s.value ? ' filter-chip--active' : ''}`}
              aria-pressed={currentStatus === s.value}
              onClick={() => push({ status: s.value })}
            >
              {s.label}
            </button>
          ))}
          {currentCountry && (
            <button type="button" className="filter-chip filter-chip--active" onClick={() => push({ country: '' })} aria-label={`Remove country filter: ${currentCountry}`}>
              {currentCountry}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ marginLeft: 8 }}><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>

        <div className="filters__summary">
          <span aria-live="polite">{total} project{total !== 1 ? 's' : ''}</span>
          {hasAny && (
            <button type="button" className="link-button" onClick={() => { setQ(''); push({ status: '', theme: '', role: '', q: '', country: '' }) }}>
              Clear all
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
