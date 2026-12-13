import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayloadClient } from '@/lib/payloadClient'
import { deriveProjectStatus } from '@/lib/projects'
import { RichText } from '@payloadcms/richtext-lexical/react'
import { GalleryGrid } from '@/components/projects/GalleryGrid'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { PosterFallback } from '@/components/projects/PosterFallback'
import { ReelsStrip, toReels } from '@/components/reels/ReelsStrip'

function fmt(d: string, opts?: Intl.DateTimeFormatOptions) {
  return new Date(d).toLocaleDateString('en-GB', opts ?? { day: 'numeric', month: 'long', year: 'numeric' })
}

/**
 * The hero only needs the gist. Long summaries repeat in "About the project"
 * below, so keep the first sentence or two (about 200 characters).
 */
function heroLede(text: string, max = 200) {
  if (text.length <= max) return text
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [text]
  let out = ''
  for (const s of sentences) {
    if (out && (out + s).length > max) break
    out += s
  }
  return out.trim() || `${text.slice(0, max).replace(/\s+\S*$/, '')}…`
}

const STATUS_LABEL: Record<string, string> = { ongoing: 'Happening now', completed: 'Completed', upcoming: 'Upcoming' }

const THEME_LABELS: Record<string, string> = {
  'art':                    'Art',
  'sport':                  'Sport',
  'emotional-intelligence': 'Emotional intelligence',
  'training':               'Training',
  'inclusion':              'Inclusion',
  'digital':                'Digital',
  'environment':            'Environment',
}

function getEmbedUrl(url: string): string | null {
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/)
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`
  const vmMatch = url.match(/vimeo\.com\/(\d+)/)
  if (vmMatch) return `https://player.vimeo.com/video/${vmMatch[1]}`
  return null
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayloadClient()
  const { docs } = await payload.getCachedCollection<'projects'>({ collection: 'projects', where: { slug: { equals: slug } }, limit: 1 }).catch(() => ({ docs: [] as any[] }))
  const p: any = docs[0]
  if (!p) return {}
  return { title: `${p.title} - IC-YEC`, description: p.summary ?? undefined }
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug }  = await params
  const payload   = await getPayloadClient()

  const { docs } = await payload.getCachedCollection<'projects'>({
    collection: 'projects',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
  }).catch(() => ({ docs: [] as any[] }))

  if (!docs.length) notFound()
  const project = docs[0]

  const title    = typeof project.title   === 'string' ? project.title   : (project.title as any)?.en   ?? 'Untitled'
  const summary  = typeof project.summary === 'string' ? project.summary : (project.summary as any)?.en ?? ''
  const status   = deriveProjectStatus(project.startDate, project.endDate)
  const themes   = Array.isArray(project.theme) ? project.theme as string[] : []
  const countries: string[] = project.countries?.map((c: any) => c.country).filter(Boolean) ?? []
  const gallery: any[]   =(project.gallery ?? []).map((g: any) => g.image).filter((img: any) => img?.url)
  const outcomes: string[] = (project.outcomes ?? []).map((o: any) => o.outcome).filter(Boolean)
  const testimonials: any[] = project.testimonials ?? []
  const embedUrl = project.videoUrl ? getEmbedUrl(project.videoUrl as string) : null

  const cover = project.coverImage as any
  const coverUrl: string | null = typeof cover === 'object' && cover?.url ? cover.url : null

  const { docs: others } = await payload.getCachedCollection<'projects'>({
    collection: 'projects',
    where: { slug: { not_equals: slug } },
    sort: 'order',
    limit: 3,
    depth: 1,
  }).catch(() => ({ docs: [] as any[] }))

  const facts = [
    project.startDate && { label: 'Starts', value: fmt(project.startDate as string) },
    project.endDate && { label: 'Ends', value: fmt(project.endDate as string) },
    (project.participants ?? 0) > 0 && { label: 'Participants', value: String(project.participants) },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Projects', href: '/projects' }, { label: title }]}
        meta={
          <>
            <span className={`pill-dark${status === 'ongoing' ? ' pill-dark--urgent' : ''}`}>
              {status === 'ongoing' && <span className="dot dot--pulse" />}{STATUS_LABEL[status]}
            </span>
            {themes.slice(0, 3).map((t) => <span key={t} className="pill-dark">{THEME_LABELS[t] ?? t}</span>)}
          </>
        }
        title={title}
        lede={summary ? heroLede(summary) : undefined}
        aside={coverUrl ? (
          <div className="detail-poster" style={{ '--poster': `url(${coverUrl})` } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={cover?.alt || title} />
          </div>
        ) : undefined}
      />

      <section className="section section--paper" style={{ paddingTop: 56 }}>
        <div className="container layout-content-sidebar">
          <div className="stack">
            {project.content && (
              <article className="panel rich-text" data-reveal>
                <RichText data={project.content as any} />
              </article>
            )}

            {outcomes.length > 0 && (
              <div className="panel" data-reveal>
                <h2 className="panel__title">What came out of it</h2>
                <ul className="outcomes">
                  {outcomes.map((o, i) => <li key={i}>{o}</li>)}
                </ul>
              </div>
            )}

            {gallery.length > 0 && (
              <div data-reveal>
                <h2 className="section-subtitle">Photos</h2>
                <GalleryGrid images={gallery} />
              </div>
            )}

            {embedUrl && (
              <div data-reveal>
                <h2 className="section-subtitle">Video</h2>
                <div className="video-frame">
                  <iframe
                    src={embedUrl}
                    title={`${title} video`}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>
            )}

            {testimonials.length > 0 && (
              <div data-reveal>
                <h2 className="section-subtitle">What participants say</h2>
                <div className="quote-list">
                  {testimonials.map((t: any, i: number) => (
                    <figure key={i} className="quote-card">
                      <blockquote><p>&ldquo;{t.quote}&rdquo;</p></blockquote>
                      <figcaption>
                        {t.photo?.url
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={t.photo.url} alt="" className="quote-card__photo" />
                          : <span className="stories__avatar" aria-hidden="true" style={{ width: 40, height: 40, fontSize: 14 }}>{String(t.author ?? '?').slice(0, 1)}</span>}
                        <span>
                          <span className="stories__name">{t.author}</span>
                          <span className="stories__from">{[t.role, t.country].filter(Boolean).join(', ')}</span>
                        </span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}

            {!project.content && !summary && outcomes.length === 0 && gallery.length === 0 && (
              <div className="empty-panel"><p>More about this project is coming soon.</p></div>
            )}
          </div>

          <aside className="side-card side-card--sticky">
            {facts.length > 0 && (
              <dl className="side-facts">
                {facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
              </dl>
            )}
            {countries.length > 0 && (
              <div style={{ marginTop: facts.length ? 20 : 0 }}>
                <h2 className="side-card__title">Countries</h2>
                <div className="chips">
                  {countries.map((c) => (
                    <Link key={c} href={`/projects?country=${encodeURIComponent(c)}#projects-grid`} className="badge badge--purple">{c}</Link>
                  ))}
                </div>
              </div>
            )}
            <div className="side-card__cta">
              <p>Want to join a project like this?</p>
              <Link href="/open-calls" className="btn btn-primary" style={{ width: '100%' }}>See open calls <ArrowIcon /></Link>
            </div>
          </aside>
        </div>
      </section>

      {toReels((project as any).reels).length > 0 && (
        <section className="section reels-section">
          <div className="container">
            <ReelsStrip
              reels={toReels((project as any).reels)}
              title="See it for yourself"
              lede="Short films from the project, made by the people who were there."
              label={title}
              tone="dark"
            />
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="section section--white">
          <div className="container">
            <div className="section-header" data-reveal>
              <h2 className="section-header__title">More projects</h2>
              <Link href="/projects" className="section-header__link">All projects <ArrowIcon size={14} /></Link>
            </div>
            <div className="grid-3">
              {others.map((o: any, i: number) => {
                const oc = o.coverImage?.url ?? null
                return (
                  <Link key={o.id} href={`/projects/${o.slug}`} className="card project-tile" data-reveal data-reveal-delay={i}>
                    <div className={`card__poster${oc ? ' card__poster--image' : ' project-tile__blank'}`} style={oc ? ({ '--poster': `url(${oc})` } as React.CSSProperties) : undefined}>
                      {!oc && <PosterFallback title={String(o.title)} place={o.countries?.[0]?.country} when={o.startDate ? new Date(o.startDate).getFullYear().toString() : undefined} />}
                    </div>
                    <div className="card__body">
                      <h3 className="card__title">{o.title}</h3>
                      <span className="card__link">Read about it <ArrowIcon size={14} /></span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
