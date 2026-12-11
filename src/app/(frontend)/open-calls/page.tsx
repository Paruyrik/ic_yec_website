import Link from 'next/link'
import type { OpenCall } from '@/payload-types'
import { getPayloadClient } from '@/lib/payloadClient'
import { PageHero } from '@/components/ui/PageHero'
import { CallRow, CALL_TYPE_LABELS, daysUntil } from '@/components/open-calls/CallRow'

export const metadata = {
  title: 'Open calls - IC-YEC',
  description: 'Youth exchanges, training courses and ESC volunteering you can apply to right now.',
}

export default async function OpenCallsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams
  const payload = await getPayloadClient()
  const [{ docs: calls }, settings] = await Promise.all([
    payload.getCachedCollection<'open-calls'>({
      collection: 'open-calls',
      limit: 50,
      sort: 'deadline',
    }).catch(() => ({ docs: [] as OpenCall[] })),
    payload.getCachedGlobal({ slug: 'site-settings' as any }).catch(() => null),
  ])
  const urgentDays: number = (settings as any)?.badgeSettings?.urgentDaysThreshold ?? 7

  const isOpen = (c: OpenCall) => c.status === 'open' && daysUntil(c.deadline as string) >= 0
  const activeType = type && CALL_TYPE_LABELS[type] ? type : null
  const matches = (c: OpenCall) => !activeType || (c.type ?? 'other') === activeType

  const allOpen = calls.filter(isOpen)
  const open = allOpen.filter(matches)
  // Past calls: most recent first.
  const closed = calls.filter((c) => !isOpen(c) && matches(c)).reverse().slice(0, 12)

  // Only offer filters for types that currently have open calls.
  const typeCounts = new Map<string, number>()
  for (const c of allOpen) typeCounts.set(c.type ?? 'other', (typeCounts.get(c.type ?? 'other') ?? 0) + 1)

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Open calls' }]}
        title="Open calls"
        lede="Youth exchanges, training courses and volunteering you can apply to right now. Pick one, check you're eligible, and apply on its page."
        aside={
          <dl className="hero-stats">
            <div><dt>open now</dt><dd>{allOpen.length}</dd></div>
            {allOpen[0] && (
              <div>
                <dt>days to the next deadline</dt>
                <dd>{Math.max(0, daysUntil(allOpen[0].deadline as string))}</dd>
              </div>
            )}
          </dl>
        }
      />

      <section className="section section--paper" style={{ paddingTop: 56 }}>
        <div className="container">
          {typeCounts.size > 1 && (
            <nav aria-label="Filter by type" className="chips chips--scroll" style={{ marginBottom: 32 }}>
              <Link href="/open-calls" scroll={false} className={`filter-chip${!activeType ? ' filter-chip--active' : ''}`}>
                All <span className="count">{allOpen.length}</span>
              </Link>
              {[...typeCounts.entries()].map(([t, n]) => (
                <Link key={t} href={`/open-calls?type=${t}`} scroll={false} className={`filter-chip${activeType === t ? ' filter-chip--active' : ''}`}>
                  {CALL_TYPE_LABELS[t] ?? t} <span className="count">{n}</span>
                </Link>
              ))}
            </nav>
          )}

          {open.length === 0 ? (
            <div className="empty-panel">
              <p>
                {activeType
                  ? `No ${CALL_TYPE_LABELS[activeType].toLowerCase()} calls are open right now.`
                  : 'No calls are open right now. New ones are announced on Instagram and in our newsletter first.'}
              </p>
              {activeType
                ? <Link href="/open-calls" className="btn btn-outline-primary">Show all open calls</Link>
                : <Link href="/#newsletter" className="btn btn-outline-primary">Get the newsletter</Link>}
            </div>
          ) : (
            <ul className="call-list">
              {open.map((c, i) => <CallRow key={c.id} call={c} urgentDays={urgentDays} delay={i} />)}
            </ul>
          )}

          {closed.length > 0 && (
            <div style={{ marginTop: 96 }}>
              <h2 className="section-subtitle" data-reveal>Recently closed</h2>
              <ul className="call-list">
                {closed.map((c, i) => <CallRow key={c.id} call={c} muted delay={i} />)}
              </ul>
            </div>
          )}

          <aside className="help-strip" data-reveal>
            <div>
              <h2 className="help-strip__title">Already applied?</h2>
              <p>Check where your application is with the email you used.</p>
            </div>
            <div className="help-strip__actions">
              <Link href="/track" className="btn btn-indigo">Track my application</Link>
              <Link href="/faq" className="btn btn-outline-primary">Read the FAQ</Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
