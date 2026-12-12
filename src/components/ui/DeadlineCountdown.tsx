'use client'

import React, { useEffect, useState } from 'react'

interface TimeLeft {
  days: number
  hours: number
  minutes: number
  seconds: number
  expired: boolean
}

function calc(deadline: string): TimeLeft {
  const diff = new Date(deadline).getTime() - Date.now()
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true }
  const d = Math.floor(diff / 86400000)
  const h = Math.floor((diff % 86400000) / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  return { days: d, hours: h, minutes: m, seconds: s, expired: false }
}

/** Live countdown to a deadline. Renders nothing until mounted, to avoid a hydration mismatch. */
export function DeadlineCountdown({ deadline }: { deadline: string }) {
  const [time, setTime] = useState<TimeLeft | null>(null)

  useEffect(() => {
    setTime(calc(deadline))
    const id = setInterval(() => setTime(calc(deadline)), 1000)
    return () => clearInterval(id)
  }, [deadline])

  if (!time || time.expired) return null

  const parts = time.days > 0
    ? [{ n: time.days, label: 'days' }, { n: time.hours, label: 'hours' }, { n: time.minutes, label: 'min' }]
    : [{ n: time.hours, label: 'hours' }, { n: time.minutes, label: 'min' }, { n: time.seconds, label: 'sec' }]

  return (
    <div className={`countdown${time.days < 3 ? ' is-urgent' : ''}`} role="timer" aria-label={`Closes in ${parts.map((p) => `${p.n} ${p.label}`).join(', ')}`}>
      <span className="countdown__label" aria-hidden="true">Closes in</span>
      {parts.map(({ n, label }) => (
        <span key={label} className="countdown__part" aria-hidden="true">
          <span className="countdown__n">{String(n).padStart(2, '0')}</span>
          <span className="countdown__u">{label}</span>
        </span>
      ))}
    </div>
  )
}
