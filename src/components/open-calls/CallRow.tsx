import React from 'react'
import Link from 'next/link'
import type { OpenCall } from '@/payload-types'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

export const CALL_TYPE_LABELS: Record<string, string> = {
  'youth-exchange':   'Youth exchange',
  'training-course':  'Training course',
  'esc-volunteering': 'ESC volunteering',
  'seminar':          'Seminar',
  'other':            'Other',
}

export function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000)
}

function formatDate(dateStr: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(dateStr).toLocaleDateString('en-GB', opts)
}

export function callDateRange(call: Pick<OpenCall, 'dates'>): string | null {
  if (!call.dates?.from) return null
  const from = formatDate(call.dates.from as string, { day: 'numeric', month: 'short' })
  return call.dates.to ? `${from} – ${formatDate(call.dates.to as string)}` : from
}

/** One open call as a list row: type, title, facts, deadline. Used on Home and /open-calls. */
export function CallRow({ call, urgentDays = 7, delay = 0, muted = false }: {
  call: OpenCall
  urgentDays?: number
  delay?: number
  muted?: boolean
}) {
  const title = typeof call.title === 'string' ? call.title : (call.title as any)?.en ?? 'Untitled'
  const location = call.location ? (typeof call.location === 'string' ? call.location : (call.location as any)?.en) : null
  const deadline = call.deadline as string
  const days = daysUntil(deadline)
  const closed = muted || call.status !== 'open' || days < 0
  const isUrgent = !closed && days <= urgentDays
  const e = call.eligibility
  const age = e?.ageMin != null ? `Ages ${e.ageMin}–${e.ageMax ?? 35}` : null
  const facts = [location, callDateRange(call), age].filter(Boolean).join(', ')
  const type = call.type ?? 'other'

  return (
    <li data-reveal data-reveal-delay={delay}>
      <Link href={`/open-calls/${call.slug}`} className={`call-row${closed ? ' call-row--closed' : ''}`}>
        <span className={`call-row__type call-type--${type}`}>{CALL_TYPE_LABELS[type] ?? type}</span>
        <span className="call-row__main">
          <span className="call-row__title">{title}</span>
          {facts && <span className="call-row__facts">{facts}</span>}
        </span>
        <span className="call-row__deadline">
          {closed ? (
            <span className="call-row__days">Closed</span>
          ) : (
            <span className={`call-row__days${isUrgent ? ' is-urgent' : ''}`}>
              {isUrgent && <span className="dot dot--pulse" />}
              {days <= 0 ? 'Closes today' : `${days} day${days === 1 ? '' : 's'} left`}
            </span>
          )}
          <span className="call-row__date">{closed ? 'Deadline was' : 'Apply by'} {formatDate(deadline)}</span>
        </span>
        <span className="call-row__go" aria-hidden="true"><ArrowIcon size={18} /></span>
      </Link>
    </li>
  )
}
