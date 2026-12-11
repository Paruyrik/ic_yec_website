import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import { getPayloadClient } from '@/lib/payloadClient'
import { RegistrationForm } from '@/components/registration/RegistrationForm'
import type { FormFieldBlock } from '@/components/registration/types'
import { EligibilityChecker } from '@/components/open-calls/EligibilityChecker'
import { DeadlineCountdown } from '@/components/ui/DeadlineCountdown'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { CALL_TYPE_LABELS, callDateRange, daysUntil } from '@/components/open-calls/CallRow'

function fmt(d: string, opts?: Intl.DateTimeFormatOptions) {
  return new Date(d).toLocaleDateString('en-GB', opts ?? { day: 'numeric', month: 'long', year: 'numeric' })
}

function hasRichText(v: any) {
  return Boolean(v?.root?.children?.some((n: any) => n.children?.length || n.type !== 'paragraph'))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayloadClient()
  const { docs } = await payload.getCachedCollection<'open-calls'>({ collection: 'open-calls', where: { slug: { equals: slug } }, limit: 1 }).catch(() => ({ docs: [] as any[] }))
  const c: any = docs[0]
  if (!c) return {}
  return { title: `${c.title} - IC-YEC`, description: c.summary ?? undefined }
}

export default async function OpenCallDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload  = await getPayloadClient()

  const { docs } = await payload.getCachedCollection<'open-calls'>({
    collection: 'open-calls',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
  }).catch(() => ({ docs: [] as any[] }))

  if (!docs.length) notFound()
  const call = docs[0]

  const title    = typeof call.title    === 'string' ? call.title    : (call.title as any)?.en    ?? 'Untitled'
  const summary  = typeof call.summary  === 'string' ? call.summary  : (call.summary as any)?.en  ?? ''
  const location = typeof call.location === 'string' ? call.location : (call.location as any)?.en
  const deadline = call.deadline as string
  const days     = daysUntil(deadline)
  const isOpen   = call.status === 'open' && call.registrationEnabled !== false && days > 0
  const spots    = call.eligibility?.spotsAvailable ?? null
  const dateRange = callDateRange(call)
  const cover = call.coverImage as any
  const coverUrl: string | null = typeof cover === 'object' && cover?.url ? cover.url : null
  const content = (call as any).content

  const eligCountries = call.eligibility?.countries
    ?.map((c: any) => c.country)
    .filter(Boolean)
    .join(', ')

  const facts = [
    location  && { label: 'Where', value: location },
    dateRange && { label: 'When', value: dateRange },
    call.eligibility?.ageMin != null && { label: 'Age', value: `${call.eligibility.ageMin}–${call.eligibility.ageMax ?? 35} years` },
    eligCountries && { label: 'Open to', value: eligCountries },
    spots && { label: 'Places', value: `${spots} available` },
    { label: 'Deadline', value: fmt(deadline) },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Open calls', href: '/open-calls' }, { label: title }]}
        meta={
          <>
            <span className="pill-dark">{CALL_TYPE_LABELS[call.type ?? 'other'] ?? call.type}</span>
            {isOpen
              ? <span className={`pill-dark ${days <= 7 ? 'pill-dark--urgent' : 'pill-dark--ok'}`}>
                  {days <= 7 && <span className="dot dot--pulse" />}Open for applications
                </span>
              : <span className="pill-dark pill-dark--closed">Applications closed</span>}
          </>
        }
        title={title}
        lede={summary || undefined}
        actions={isOpen ? (
          <>
            <a href="#apply" className="btn btn-primary">Apply now <ArrowIcon /></a>
            <DeadlineCountdown deadline={deadline} />
          </>
        ) : undefined}
      />

      <section className="section section--paper" style={{ paddingTop: 56 }}>
        <div className="container layout-content-sidebar">
          <div className="stack">
            <dl className="fact-grid" data-reveal>
              {facts.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>

            {(coverUrl || hasRichText(content)) && (
              <article className="panel" data-reveal>
                {coverUrl && (
                  <div className="post-cover" style={{ '--poster': `url(${coverUrl})`, marginBottom: hasRichText(content) ? 32 : 0 } as React.CSSProperties}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={coverUrl} alt={cover?.alt || title} />
                  </div>
                )}
                {hasRichText(content) && (
                  <>
                    <h2 className="panel__title">About this call</h2>
                    <div className="rich-text"><RichText data={content} /></div>
                  </>
                )}
              </article>
            )}

            {isOpen && (
              <div className="panel" data-reveal>
                <h2 className="panel__title">Not sure you can apply?</h2>
                <p style={{ color: 'var(--muted)', marginBottom: 20 }}>Answer two quick questions to check your age and country.</p>
                <EligibilityChecker eligibility={{
                  ageMin: call.eligibility?.ageMin ?? null,
                  ageMax: call.eligibility?.ageMax ?? null,
                  countries: (call.eligibility?.countries as any) ?? null,
                }} />
              </div>
            )}

            {!isOpen && (
              <div className="empty-panel">
                <p>The deadline for this call has passed. New calls are announced on Instagram and in our newsletter.</p>
                <Link href="/open-calls" className="btn btn-outline-primary">See open calls</Link>
              </div>
            )}
          </div>

          {isOpen && (
            <aside id="apply" className="apply-card side-card--sticky">
              <div className="apply-card__head">
                <h2 className="apply-card__title">Apply</h2>
                {spots && <span className="apply-card__spots">{spots} places</span>}
              </div>
              <div className="apply-card__body">
                <RegistrationForm
                  openCallId={String(call.id)}
                  openCallTitle={title}
                  formFields={(call.formFields ?? []) as FormFieldBlock[]}
                  spotsAvailable={spots ?? undefined}
                />
              </div>
            </aside>
          )}
        </div>
      </section>
    </>
  )
}
