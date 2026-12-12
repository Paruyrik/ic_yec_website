'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import type { RouteStop } from './routeGeometry'

const STEP_MS = 3600

function whenLabel(days: number) {
  if (days <= 0) return 'closes today'
  if (days === 1) return 'closes tomorrow'
  return `closes in ${days} days`
}

/**
 * Steps through the routes on the hero map: highlights one route at a time and
 * shows where it goes and what happens there. Waits for the intro (routes drawing
 * in), pauses while hovered or focused, and never auto-advances with reduced motion.
 */
export function RouteTicker({ stops }: { stops: RouteStop[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [ready, setReady] = useState(false)
  const paused = useRef(false)

  // Mark the active route on the map
  useEffect(() => {
    const root = ref.current?.closest('.routes')
    if (!root || !ready) return
    root.querySelectorAll<SVGGElement>('[data-route]').forEach((g) => {
      g.classList.toggle('is-active', g.dataset.route === String(active))
    })
  }, [active, ready])

  useEffect(() => {
    const root = ref.current?.closest('.routes') as HTMLElement | null
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // The intro draws every route first; start once that has finished.
    const introMs = reduce ? 0 : 1300 + stops.length * 120 + 700
    const start = window.setTimeout(() => setReady(true), introMs)

    const pause = () => { paused.current = true }
    const resume = () => { paused.current = false }
    root?.addEventListener('pointerenter', pause)
    root?.addEventListener('pointerleave', resume)
    root?.addEventListener('focusin', pause)
    root?.addEventListener('focusout', resume)

    let timer: number | undefined
    if (!reduce && stops.length > 1) {
      timer = window.setInterval(() => {
        if (paused.current || document.hidden) return
        setActive((a) => (a + 1) % stops.length)
      }, STEP_MS)
    }
    return () => {
      window.clearTimeout(start)
      if (timer) window.clearInterval(timer)
      root?.removeEventListener('pointerenter', pause)
      root?.removeEventListener('pointerleave', resume)
      root?.removeEventListener('focusin', pause)
      root?.removeEventListener('focusout', resume)
    }
  }, [stops.length])

  const s = stops[active]
  const body = (
    <>
      {s.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ticker__thumb" src={s.image} alt="" />
      )}
      <span className="ticker__text">
        <span className="ticker__kind">
          <span className={`dot${s.days !== undefined && s.days <= 7 ? ' dot--pulse' : ''}`} />
          {s.kind}{s.days !== undefined ? `, ${whenLabel(s.days)}` : ''}
        </span>
        <span className="ticker__route">
          Yerevan <ArrowIcon size={14} /> {s.place}
        </span>
        {s.title && <span className="ticker__title">{s.title}</span>}
        {s.href && <span className="ticker__go">{s.kind === 'Open call' ? 'Apply' : 'See project'} <ArrowIcon size={14} /></span>}
      </span>
    </>
  )

  return (
    <div ref={ref} className={`ticker${ready ? ' is-ready' : ''}`}>
      <div className="ticker__card" key={active} aria-live={ready ? 'polite' : 'off'}>
        {s.href ? <Link href={s.href} className="ticker__link">{body}</Link> : <div className="ticker__link">{body}</div>}
      </div>
      {stops.length > 1 && (
        <div className="ticker__pips" role="group" aria-label="Choose a route">
          {stops.map((st, i) => (
            <button
              key={st.key}
              type="button"
              className={`ticker__pip${i === active ? ' is-active' : ''}`}
              aria-label={st.place}
              aria-pressed={i === active}
              onClick={() => { setActive(i); setReady(true); paused.current = true }}
              style={i === active ? ({ '--step': `${STEP_MS}ms` } as React.CSSProperties) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  )
}
