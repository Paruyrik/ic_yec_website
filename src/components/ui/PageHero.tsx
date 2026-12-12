import React from 'react'
import Link from 'next/link'

export type Crumb = { label: string; href?: string }

type Props = {
  /** Trail above the title. "Home" is added automatically. */
  crumbs?: Crumb[]
  title: React.ReactNode
  lede?: React.ReactNode
  /** Small row above the title: badges, status, category. */
  meta?: React.ReactNode
  /** Buttons or a countdown under the lede. */
  actions?: React.ReactNode
  /** Right-hand column on wide screens (e.g. stats, a cover image). */
  aside?: React.ReactNode
  /** Extra space under the hero, for content that overlaps it (e.g. a cover image). */
  overlap?: boolean
  narrow?: boolean
}

/** Shared night-indigo header for every inner page. */
export function PageHero({ crumbs = [], title, lede, meta, actions, aside, overlap, narrow }: Props) {
  const trail: Crumb[] = [{ label: 'Home', href: '/' }, ...crumbs]
  return (
    <section className={`page-hero${overlap ? ' page-hero--overlap' : ''}`}>
      <div className={`container page-hero__inner${aside ? ' page-hero__inner--aside' : ''}`} style={narrow ? { maxWidth: 920 } : undefined}>
        <div className="page-hero__copy">
          <nav aria-label="Breadcrumb" className="crumbs hero-in" style={{ '--d': 0 } as React.CSSProperties}>
            <ol>
              {trail.map((c, i) => {
                const last = i === trail.length - 1
                return (
                  <li key={`${c.label}-${i}`}>
                    {c.href && !last ? <Link href={c.href}>{c.label}</Link> : <span aria-current={last ? 'page' : undefined}>{c.label}</span>}
                  </li>
                )
              })}
            </ol>
          </nav>
          {meta && <div className="page-hero__meta hero-in" style={{ '--d': 1 } as React.CSSProperties}>{meta}</div>}
          <h1 className="page-hero__title hero-in" style={{ '--d': 1 } as React.CSSProperties}>{title}</h1>
          {lede && <p className="page-hero__lede hero-in" style={{ '--d': 2 } as React.CSSProperties}>{lede}</p>}
          {actions && <div className="page-hero__actions hero-in" style={{ '--d': 3 } as React.CSSProperties}>{actions}</div>}
        </div>
        {aside && <div className="page-hero__aside hero-in" style={{ '--d': 3 } as React.CSSProperties}>{aside}</div>}
      </div>
    </section>
  )
}
