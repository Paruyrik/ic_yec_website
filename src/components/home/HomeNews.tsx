import React from 'react'
import Link from 'next/link'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { CategoryBadge, type PostCardData } from '@/components/posts/PostCard'
import { formatPostDate } from '@/lib/posts'

/**
 * Homepage news: one lead story with a large photo, and the next few as a
 * compact list beside it, so the section reads like a front page rather than
 * three identical cards.
 */
export function HomeNews({ posts }: { posts: PostCardData[] }) {
  const [lead, ...rest] = posts
  if (!lead) return null

  return (
    <section className="section section--white home-news" aria-labelledby="home-news-title">
      <div className="container">
        <div className="section-header" data-reveal>
          <div>
            <h2 id="home-news-title" className="section-header__title">News from our projects</h2>
            <p className="section-header__lede">Stories, meet-ups and results from the people who took part.</p>
          </div>
          <Link href="/news" className="section-header__link">All news <ArrowIcon size={14} /></Link>
        </div>

        <div className="home-news__layout">
          <Link href={`/news/${lead.slug}`} className="home-news__lead" data-reveal>
            <span
              className={`home-news__lead-media${lead.coverUrl ? '' : ' home-news__lead-media--blank'}`}
              style={lead.coverUrl ? ({ '--poster': `url(${lead.coverUrl})` } as React.CSSProperties) : undefined}
            >
              {lead.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={lead.coverUrl} alt="" loading="lazy" />
              )}
            </span>
            <span className="home-news__lead-body">
              <span className="home-news__meta">
                <CategoryBadge category={lead.category} />
                <time dateTime={lead.publishedDate}>{formatPostDate(lead.publishedDate)}</time>
              </span>
              <span className="home-news__lead-title">{lead.title}</span>
              {lead.excerpt && <span className="home-news__lead-excerpt">{lead.excerpt}</span>}
              <span className="home-news__go">Read the story <ArrowIcon size={14} /></span>
            </span>
          </Link>

          {rest.length > 0 && (
            <ul className="home-news__list">
              {rest.map((p, i) => (
                <li key={p.id} data-reveal data-reveal-delay={i + 1}>
                  <Link href={`/news/${p.slug}`} className="home-news__item">
                    <span
                      className={`home-news__thumb${p.coverUrl ? '' : ' home-news__thumb--blank'}`}
                      style={p.coverUrl ? ({ backgroundImage: `url(${p.coverUrl})` } as React.CSSProperties) : undefined}
                      aria-hidden="true"
                    />
                    <span className="home-news__item-body">
                      <span className="home-news__meta">
                        <CategoryBadge category={p.category} />
                        <time dateTime={p.publishedDate}>{formatPostDate(p.publishedDate)}</time>
                      </span>
                      <span className="home-news__item-title">{p.title}</span>
                    </span>
                    <span className="home-news__arrow" aria-hidden="true"><ArrowIcon size={16} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
