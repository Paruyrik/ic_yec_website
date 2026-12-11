import Link from 'next/link'
import { getPayloadClient } from '@/lib/payloadClient'
import { getLocale, localStr } from '@/lib/locale'
import { FaqAccordion } from '@/components/faq/FaqAccordion'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  'application-process': { label: 'Application Process',  icon: '📝' },
  'erasmus-plus':        { label: 'Erasmus+ Programme',   icon: '🇪🇺' },
  'esc-volunteering':    { label: 'ESC Volunteering',      icon: '🤝' },
  'youth-exchanges':     { label: 'Youth Exchanges',       icon: '✈️' },
  'training-courses':    { label: 'Training Courses',      icon: '🎓' },
  'general':             { label: 'General',               icon: '💬' },
}

export const metadata = {
  title: 'FAQ - IC-YEC',
  description: 'Frequently asked questions about IC-YEC programmes, Erasmus+, and how to apply.',
}

export default async function FaqPage() {
  const locale  = await getLocale()
  const payload = await getPayloadClient()

  const { docs } = await payload.getCachedCollection<'faqs'>({
    collection: 'faqs',
    where:  { published: { equals: true } },
    sort:   'order',
    limit:  200,
    locale,
  } as any).catch(() => ({ docs: [] as any[] }))

  // Group by category preserving the order defined in CATEGORY_META
  const grouped = new Map<string, typeof docs>()
  for (const cat of Object.keys(CATEGORY_META)) grouped.set(cat, [])
  for (const faq of docs) {
    const cat = (faq as any).category ?? 'general'
    if (!grouped.has(cat)) grouped.set(cat, [])
    grouped.get(cat)!.push(faq)
  }

  const nonEmpty = [...grouped.entries()].filter(([, items]) => items.length > 0)

  return (
    <>
      <PageHero
        crumbs={[{ label: 'FAQ' }]}
        title="Questions, answered"
        lede="How our programmes work, how to apply, and what to expect once you are selected."
        narrow
      />

      <section className="section section--white">
        <div className="container">
          {nonEmpty.length === 0 ? (
            <div className="empty-panel">
              <h2>No questions published yet</h2>
              <p>Ask us directly and we will get back to you.</p>
              <Link href="/contact" className="btn btn-indigo">Contact us</Link>
            </div>
          ) : (
            <div className="faq-layout">
              {/* Sticky sidebar navigation */}
              <nav className="faq-nav" aria-label="FAQ topics">
                <div className="faq-nav__links">
                  {nonEmpty.map(([cat]) => {
                    const meta = CATEGORY_META[cat] ?? { label: cat, icon: '❓' }
                    return (
                      <a
                        key={cat}
                        href={`#${cat}`}
                        className="faq-nav-link"
                      >
                        <span>{meta.icon}</span>
                        <span>{meta.label}</span>
                      </a>
                    )
                  })}
                </div>

                <div className="faq-help">
                  <p className="faq-help__title">Still have a question?</p>
                  <p>Write to us and a real person will answer.</p>
                  <Link href="/contact" className="btn btn-indigo">Contact us <ArrowIcon size={14} /></Link>
                </div>
              </nav>

              {/* FAQ sections */}
              <div className="faq-sections">
                {nonEmpty.map(([cat, items]) => {
                  const meta = CATEGORY_META[cat] ?? { label: cat, icon: '❓' }
                  return (
                    <section key={cat} id={cat} className="faq-section" data-reveal>
                      <h2 className="faq-section__title">
                        <span aria-hidden="true">{meta.icon}</span>{meta.label}
                        <span className="faq-section__count">{items.length} question{items.length === 1 ? '' : 's'}</span>
                      </h2>
                      <FaqAccordion
                        items={items.map((f: any) => ({
                          id:       f.id,
                          question: localStr(f.question, locale),
                          answer:   localStr(f.answer,   locale),
                        }))}
                      />
                    </section>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
