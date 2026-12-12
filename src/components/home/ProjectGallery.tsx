import React from 'react'
import Link from 'next/link'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { PosterFallback } from '@/components/projects/PosterFallback'

export interface GalleryProject {
  id: string | number
  slug: string
  title: string
  summary?: string
  image?: string | null
  status: 'ongoing' | 'upcoming' | 'completed'
  where?: string
  when?: string
}

const STATUS_LABEL = { ongoing: 'Happening now', upcoming: 'Upcoming', completed: 'Completed' } as const

/**
 * Projects as a horizontal strip of posters. On wide screens the section pins
 * while vertical scroll moves the strip sideways (CSS scroll-driven animation,
 * no JS); everywhere else it is a swipeable, snapping row.
 */
export function ProjectGallery({ projects }: { projects: GalleryProject[] }) {
  return (
    <section className="hgallery" style={{ '--n': projects.length + 1 } as React.CSSProperties} aria-labelledby="hgallery-title">
      <div className="hgallery__pin">
        <div className="container hgallery__head">
          <div data-reveal>
            <h2 id="hgallery-title" className="section-header__title">What we&rsquo;re working on</h2>
            <p className="section-header__lede">Exchanges, trainings and local projects with partners across Europe.</p>
          </div>
          <Link href="/projects" className="section-header__link" data-reveal>All projects <ArrowIcon size={14} /></Link>
        </div>

        <ul className="hgallery__track">
          {projects.map((p, i) => (
            <li key={p.id} className="hgallery__item">
              <Link href={`/projects/${p.slug}`} className="gcard" style={{ '--i': i } as React.CSSProperties}>
                <span
                  className={`gcard__poster${p.image ? '' : ' gcard__poster--blank'}`}
                  style={p.image ? ({ '--poster': `url(${p.image})` } as React.CSSProperties) : undefined}
                >
                  {p.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={p.image} alt="" loading="lazy" />
                    : <PosterFallback title={p.title} />}
                  <span className={`gcard__status gcard__status--${p.status}`}>
                    {p.status === 'ongoing' && <span className="dot dot--pulse" />}
                    {STATUS_LABEL[p.status]}
                  </span>
                </span>
                <span className="gcard__body">
                  <span className="gcard__title">{p.title}</span>
                  {(p.where || p.when) && (
                    <span className="gcard__meta">
                      {p.where && <span>{p.where}</span>}
                      {p.when && <span>{p.when}</span>}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
          <li className="hgallery__item hgallery__item--end">
            <Link href="/projects" className="gcard gcard--end">
              <span className="gcard__end-title">See every project</span>
              <span className="gcard__end-go"><ArrowIcon size={22} /></span>
            </Link>
          </li>
        </ul>

        <div className="container" aria-hidden="true">
          <div className="hgallery__progress"><span /></div>
        </div>
      </div>
    </section>
  )
}
