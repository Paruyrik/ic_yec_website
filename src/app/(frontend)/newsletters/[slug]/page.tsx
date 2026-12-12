import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayloadClient } from '@/lib/payloadClient'
import { PageHero } from '@/components/ui/PageHero'

function fmt(d: string) {
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default async function NewsletterDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayloadClient()

  const { docs } = await payload
    .getCachedCollection<'newsletters'>({
      collection: 'newsletters',
      where: { slug: { equals: slug }, published: { equals: true } },
      limit: 1,
      depth: 1,
    })
    .catch(() => ({ docs: [] as any[] }))

  if (!docs.length) notFound()
  const nl = docs[0] as any

  const coverUrl: string | null = nl.coverImage?.url ?? null

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Newsletter', href: '/#newsletter' }, { label: nl.issueName ?? fmt(nl.publishedDate) }]}
        meta={nl.issueName ? <span className="pill-dark">{nl.issueName}</span> : undefined}
        title={nl.title}
        lede={fmt(nl.publishedDate)}
        narrow
      />

      {/* Body */}
      <section className="section section--white">
        <div className="container" style={{ maxWidth: 760 }}>
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt={nl.title}
              style={{ width: '100%', borderRadius: 'var(--radius-lg)', marginBottom: 32, display: 'block' }}
            />
          )}

          <p style={{ fontSize: 17, lineHeight: 1.8, color: 'var(--color-text)', whiteSpace: 'pre-line' }}>
            {nl.preview}
          </p>

          {nl.archiveUrl && (
            <div style={{ marginTop: 36 }}>
              <a
                href={nl.archiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  padding: '13px 28px', background: 'var(--color-primary)', color: 'white',
                  borderRadius: 10, fontWeight: 600, fontSize: 15, textDecoration: 'none',
                }}
              >
                Read the full update →
              </a>
            </div>
          )}

          <div style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid var(--color-border)' }}>
            <Link href="/#newsletter" style={{ color: 'var(--color-primary)', fontWeight: 500, textDecoration: 'none', fontSize: 14 }}>
              ← Back to newsletter
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
