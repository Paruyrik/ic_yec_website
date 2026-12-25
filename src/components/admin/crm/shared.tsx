'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { toCsv, toXlsx, type Column } from '@/lib/tableExport'
import '../partner-emails/partner-emails.css'
import './crm.css'

export const norm = (s: string) => s.trim().toLowerCase()
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const daysSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / 86_400_000
/** Private files need the login cookie, so open them on the domain the admin is open on. */
export const sameSite = (url: string) => new URL(url, window.location.origin).pathname
export const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * Filters that live in the address bar, so a refresh or the back button keeps
 * them. The "f-" prefix keeps them apart from Payload's own list parameters.
 */
export function useFilters<T extends Record<string, string>>(empty: T) {
  const params = useSearchParams()
  const [filters, setFilters] = useState<T>(() =>
    Object.fromEntries(Object.keys(empty).map((k) => [k, params.get(`f-${k}`) ?? empty[k]])) as T,
  )

  useEffect(() => {
    const url = new URL(window.location.href)
    for (const [k, v] of Object.entries(filters)) {
      if (v) url.searchParams.set(`f-${k}`, v)
      else url.searchParams.delete(`f-${k}`)
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
  }, [filters])

  const set = useCallback((change: Partial<T>) => setFilters((f) => ({ ...f, ...change })), [])
  return [filters, set] as const
}

export type Notice = { text: string; failed?: boolean } | null

export function useSelection(visibleIds: number[]) {
  const [ids, setIds] = useState<Set<number>>(new Set())
  const last = useRef<number | null>(null)
  const selected = visibleIds.filter((id) => ids.has(id))
  const all = visibleIds.length > 0 && selected.length === visibleIds.length

  /** With shift held down, everything since the last click is selected too. */
  function toggle(id: number, shift: boolean) {
    const from = last.current === null ? -1 : visibleIds.indexOf(last.current)
    const to = visibleIds.indexOf(id)
    setIds((prev) => {
      const next = new Set(prev)
      if (shift && from >= 0) visibleIds.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((x) => next.add(x))
      else if (!next.delete(id)) next.add(id)
      return next
    })
    last.current = id
  }
  return {
    /** Only what the filters still show: hidden rows are never acted on. */
    selected,
    has: (id: number) => ids.has(id),
    toggle,
    all,
    toggleAll: () => setIds(all ? new Set() : new Set(visibleIds)),
    clear: () => setIds(new Set()),
  }
}

function saveFile(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function exportRows<T>(format: 'xlsx' | 'csv', name: string, rows: T[], columns: Column<T>[]) {
  const file = `${name}-${new Date().toISOString().slice(0, 10)}.${format}`
  if (format === 'csv') saveFile(toCsv(rows, columns), 'text/csv;charset=utf-8', file)
  else saveFile(await toXlsx(rows, columns), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', file)
}

export async function copyEmails(emails: string[]): Promise<Notice> {
  const list = [...new Set(emails.map(norm).filter(Boolean))]
  if (!list.length) return { text: 'There are no email addresses to copy.', failed: true }
  try {
    await navigator.clipboard.writeText(list.join(', '))
    return { text: `${plural(list.length, 'email address', 'email addresses')} copied.` }
  } catch {
    return { text: 'The browser did not allow copying. Click the page once and try again.', failed: true }
  }
}

export function NoticeLine({ notice }: { notice: Notice }) {
  return <p className={`crm-notice ${notice?.failed ? 'pe-error' : 'pe-ok'}`} role="status">{notice?.text}</p>
}

export function Filter({ label, value, onChange, options }: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="crm-filter">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} data-on={value ? '' : undefined}>
        <option value="">Any</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

export function SortHeader({ id, sort, onSort, children }: {
  id: string
  sort: string
  onSort: (s: string) => void
  children: ReactNode
}) {
  const down = sort === `-${id}`
  const active = down || sort === id
  return (
    <th aria-sort={active ? (down ? 'descending' : 'ascending') : 'none'}>
      <button type="button" onClick={() => onSort(active && !down ? `-${id}` : id)}>
        {children}<span aria-hidden="true">{active ? (down ? ' ↓' : ' ↑') : ''}</span>
      </button>
    </th>
  )
}

/** A panel that slides in from the right. Escape and a click outside close it. */
export function SidePanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="pe crm-panel"
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="crm-panel__inner">
        <header className="crm-panel__head">
          <h2>{title}</h2>
          <button type="button" className="pe-btn pe-btn--small" onClick={onClose}>Close</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog ref={ref} className="pe pe-dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}
