'use client'

import { useEffect } from 'react'

/**
 * Site-wide scroll motion, driven by data attributes so server components can opt in:
 *
 *   data-reveal            fade + rise once when the element enters the viewport
 *   data-reveal-delay="2"  stagger step (x 70ms)
 *   data-count             count the element's number up once (e.g. "500+", "20+", "100%")
 *
 * Content is never hidden without JS: elements are only hidden once this runs, anything
 * already on screen is revealed in the same frame, and elements added later (route
 * changes, filters, infinite scroll) are picked up by a MutationObserver.
 */
export function RevealObserver() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || !('IntersectionObserver' in window)) return

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const el = e.target as HTMLElement
          if (el.hasAttribute('data-reveal')) el.setAttribute('data-in', '')
          if (el.hasAttribute('data-count')) countUp(el)
          io.unobserve(el)
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    )

    const scan = (root: ParentNode) => {
      const vh = window.innerHeight
      root.querySelectorAll<HTMLElement>('[data-reveal]:not([data-reveal-seen])').forEach((el) => {
        el.setAttribute('data-reveal-seen', '')
        const d = el.dataset.revealDelay
        if (d) el.style.setProperty('--reveal-delay', `${Number(d) * 70}ms`)
        if (el.getBoundingClientRect().top < vh * 0.92) el.setAttribute('data-in', '')
        else io.observe(el)
      })
      root.querySelectorAll<HTMLElement>('[data-count]:not([data-count-seen])').forEach((el) => {
        el.setAttribute('data-count-seen', '')
        io.observe(el)
      })
    }

    scan(document)
    document.documentElement.classList.add('reveal-ready')

    let queued = false
    const mo = new MutationObserver(() => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => { queued = false; scan(document) })
    })
    mo.observe(document.body, { childList: true, subtree: true })

    return () => { io.disconnect(); mo.disconnect() }
  }, [])

  return null
}

function countUp(el: HTMLElement) {
  const raw = el.textContent ?? ''
  const m = raw.match(/^(\D*)(\d[\d,]*)(.*)$/)
  if (!m) return
  const target = Number(m[2].replace(/,/g, ''))
  // Years read as labels, not quantities: leave them alone.
  if (!Number.isFinite(target) || target === 0 || (target >= 1900 && target <= 2100)) return
  const [, pre, , post] = m
  const dur = 1100
  const t0 = performance.now()
  const tick = (t: number) => {
    const p = Math.min(1, (t - t0) / dur)
    const eased = 1 - Math.pow(1 - p, 3)
    el.textContent = `${pre}${Math.round(target * eased).toLocaleString('en-US')}${post}`
    if (p < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
