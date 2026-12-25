'use client'

import { useEffect, useRef, useState } from 'react'

const MARK = '/logo-mark.webp'
// Where each part sits in the 1200 x 1200 logo drawing: x, y, width, height
const LETTERS = [
  { key: 'Y', x: 235, y: 1010, w: 175, h: 180 },
  { key: 'E', x: 530, y: 1010, w: 140, h: 180 },
  { key: 'C', x: 790, y: 1010, w: 180, h: 180 },
]

/**
 * The logo, with its coral dot riding once around the ring and the letters hopping as it passes.
 * Plays when it is first seen and again when the link around it is hovered or focused.
 */
export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const play = () => setPlaying(true)
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { play(); seen.disconnect() }
    }, { threshold: 1 })
    seen.observe(el)
    const trigger = el.closest('a') ?? el
    trigger.addEventListener('pointerenter', play)
    trigger.addEventListener('focus', play)
    return () => {
      seen.disconnect()
      trigger.removeEventListener('pointerenter', play)
      trigger.removeEventListener('focus', play)
    }
  }, [])

  return (
    <svg
      ref={ref}
      viewBox="0 0 1200 1200"
      width={size}
      height={size}
      aria-hidden="true"
      className={`logo-mark${playing ? ' is-playing' : ''} ${className}`.trim()}
      // The last trailing dot finishes after everything else
      onAnimationEnd={(e) => { if ((e.target as Element).classList.contains('logo-mark__last')) setPlaying(false) }}
    >
      <svg x="0" y="0" width="1200" height="1000" viewBox="0 0 1200 1000"><image href={MARK} width="1200" height="1200" /></svg>
      {LETTERS.map(({ key, x, y, w, h }) => (
        <g key={key} className={`logo-mark__letter logo-mark__letter--${key.toLowerCase()}`}>
          <svg x={x} y={y} width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`}><image href={MARK} width="1200" height="1200" /></svg>
        </g>
      ))}
      {/* Trailing dots first, so the real dot covers them when at rest */}
      <g transform="translate(600.5 489)">
        {[4, 3, 2, 1, 0].map((i) => (
          <g key={i} className="logo-mark__orbit" style={{ animationDelay: `${i * 32}ms`, opacity: i ? 0.5 - i * 0.09 : 1 }}>
            <g transform="rotate(-54.63)">
              <circle className={`logo-mark__dot${i === 4 ? ' logo-mark__last' : ''}`} style={{ animationDelay: `${i * 32}ms` }} cx="490.5" cy="0" r={75.5 - i * 7} />
            </g>
          </g>
        ))}
      </g>
    </svg>
  )
}
