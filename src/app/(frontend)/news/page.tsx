import Link from 'next/link'
import type { Where } from 'payload'
import { getLocale } from '@/lib/locale'
import { POST_CATEGORIES } from '@/lib/posts'
import { findPosts, toPostCard } from '@/lib/postsQuery'
import { FeaturedPostCard, PostCard } from '@/components/posts/PostCard'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

export const metadata = {
  title: 'News - IC-YEC',
  description: 'Latest news, events and stories from IC-YEC projects in Armenia and across Europe.',
}

const LIMIT = 9

function pageHref(category: string, page: number) {
  const qs = new URLSearchParams()
  if (category) qs.set('category', category)
  if (page > 1) qs.set('page', String(page))
  const s = qs.toString()
  return s ? `/news?${s}` : '/news'
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const rawCategory = typeof sp.category === 'string' ? sp.category : ''
  const category = POST_CATEGORIES.some((c) => c.value === rawCategory) ? rawCategory : ''
  const page = Math.max(1, Number(sp.page) || 1)
  const locale = await getLocale()

  // On the unfiltered first page, lead with a big headline post: the most
  // recent one marked "featured", or simply the most recent post.
  const showHeadline = !category && page === 1
  const pinned = showHeadline
    ? (await findPosts({ locale, where: { featured: { equals: true } }, limit: 1 })).docs[0]
    : undefined

  const filters: Where[] = [
    ...(category ? [{ category: { equals: category } }] : []),
    ...(pinned ? [{ id: { not_equals: pinned.id } }] : []),
  ]
  const { docs, totalPages } = await findPosts({
    locale,
    limit: LIMIT,
    page,
    where: filters.length ? { and: filters } : undefined,
  })

  const headline = showHeadline ? (pinned ?? docs[0]) : undefined
  const grid = docs.filter((p) => p.id !== headline?.id).map((p) => toPostCard(p, locale))
  const isEmpty = !headline && grid.length === 0

  return (
    <>
      <PageHero
        crumbs={[{ label: 'News' }]}
        title="News and stories"
        lede="Project highlights, upcoming events and stories from young people across Armenia and Europe."
      />

      <section className="section section--paper" style={{ paddingTop: 48 }}>
        <div className="container">
          {/* ── Category filter ─────────────────────────────────────────── */}
          <nav aria-label="Filter by category" className="chips chips--scroll" style={{ marginBottom: 40 }}>
            {[{ value: '', label: 'All' }, ...POST_CATEGORIES].map((c) => (
              <Link
                key={c.value || 'all'}
                href={pageHref(c.value, 1)}
                className={`filter-chip${category === c.value ? ' filter-chip--active' : ''}`}
                aria-current={category === c.value ? 'page' : undefined}
              >
                {c.label}
              </Link>
            ))}
          </nav>

          {isEmpty ? (
            <div className="empty-panel">
              <h2>{category ? 'Nothing in this category yet' : 'No posts yet'}</h2>
              <p>{category ? 'Try another category, or see everything.' : 'Check back soon for news and stories.'}</p>
              {category && <Link href="/news" className="btn btn-indigo">See all posts</Link>}
            </div>
          ) : (
            <>
              {headline && (
                <div style={{ marginBottom: 32 }} data-reveal>
                  <FeaturedPostCard post={toPostCard(headline, locale)} />
                </div>
              )}

              {grid.length > 0 && (
                <div className="grid-3">
                  {grid.map((p) => <PostCard key={p.id} post={p} />)}
                </div>
              )}

              {/* ── Pagination ──────────────────────────────────────────── */}
              {totalPages > 1 && (
                <nav aria-label="Pagination" className="pager">
                  {page > 1 ? (
                    <Link href={pageHref(category, page - 1)} className="btn btn-outline-primary"><ArrowIcon direction="left" size={14} /> Newer
                    </Link>
                  ) : <span />}
                  <span className="pager__label">
                    Page {page} of {totalPages}
                  </span>
                  {page < totalPages ? (
                    <Link href={pageHref(category, page + 1)} className="btn btn-outline-primary">Older <ArrowIcon size={14} />
                    </Link>
                  ) : <span />}
                </nav>
              )}
            </>
          )}
        </div>
      </section>
    </>
  )
}
