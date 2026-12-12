import { getPayloadClient } from '@/lib/payloadClient'
import { getLocale, localStr } from '@/lib/locale'
import { PartnerApplicationForm } from '@/components/partners/PartnerApplicationForm'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

export const metadata = {
  title: 'Partner with us - IC-YEC',
  description: 'Become a partner organisation and collaborate on Erasmus+ youth exchange projects, training courses, and ESC volunteering with IC-YEC.',
}

const WHY_PARTNER = [
  { icon: '🌍', title: 'European network', desc: 'Join a growing network of youth organisations across Europe and the South Caucasus.' },
  { icon: '💶', title: 'Co-funded projects', desc: 'Access Erasmus+ grants together - all participant costs fully covered through project funding.' },
  { icon: '🎓', title: 'Non-formal expertise', desc: 'Benefit from IC-YEC\'s experience designing and facilitating intercultural non-formal education.' },
  { icon: '🤝', title: 'Long-term collaboration', desc: 'We build lasting partnerships - not one-off projects, but ongoing strategic relationships.' },
]

export default async function PartnersPage() {
  const locale = await getLocale()
  const payload = await getPayloadClient()

  const settings = await payload.getCachedGlobal({ slug: 'site-settings' as any }).catch(() => null)
  const portal   = (settings as any)?.partnerPortal ?? {}

  const types        = portal.types        ?? []
  const requirements = portal.requirements ?? []
  const pifUrl       = portal.pifUrl       ?? ''
  const contactEmail = portal.contactEmail ?? 'info@ic-yec.org'

  const process = [
    { title: 'Send the form', desc: 'Tell us about your organisation. It takes about five minutes.' },
    { title: 'We review it', desc: 'Our team reads every application and replies within 3 to 5 working days.' },
    { title: 'Intro call', desc: 'If it looks like a good match, we set up a call to talk through ideas.' },
    { title: 'Build it together', desc: 'We design the project side by side and apply for Erasmus+ funding.' },
  ]

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Partner with us' }]}
        meta={<span className="pill-dark pill-dark--ok"><span className="dot" />Open to new partnerships</span>}
        title="Partner with IC-YEC"
        lede="We work with youth organisations, schools, cultural centres and municipalities across Europe to run Erasmus+ projects that make a real difference for young people."
        actions={
          <>
            <a href="#apply" className="btn btn-primary">Apply to partner <ArrowIcon /></a>
            {pifUrl && <a href={pifUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline-white">Download our PIF</a>}
            <a href={`mailto:${contactEmail}`} className="btn btn-outline-white">{contactEmail}</a>
          </>
        }
      />

      <section className="section section--white">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">Why collaborate</div>
              <h2 className="section-header__title">What you gain by partnering with us</h2>
            </div>
          </div>
          <ul className="focus-grid focus-grid--4">
            {WHY_PARTNER.map(({ icon, title, desc }, i) => (
              <li key={title} data-reveal data-reveal-delay={i} style={{ background: 'var(--paper)', border: '1px solid var(--color-border)' }}>
                <span className="focus-grid__icon" aria-hidden="true">{icon}</span>
                <h3 className="focus-grid__title">{title}</h3>
                <p>{desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {types.length > 0 && (
        <section className="section section--tint">
          <div className="container">
            <div className="section-header" data-reveal>
              <div>
                <div className="section-header__label">Collaboration models</div>
                <h2 className="section-header__title">Ways to work together</h2>
              </div>
            </div>
            <ul className="focus-grid">
              {types.map((t: any, i: number) => (
                <li key={i} data-reveal data-reveal-delay={i % 3}>
                  {t.icon && <span className="focus-grid__icon" aria-hidden="true">{t.icon}</span>}
                  <h3 className="focus-grid__title">{localStr(t.title, locale)}</h3>
                  {t.description && <p>{localStr(t.description, locale)}</p>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {requirements.length > 0 && (
        <section className="section section--white">
          <div className="container about-story">
            <div data-reveal>
              <div className="section-header__label">Criteria</div>
              <h2 className="section-header__title">What we look for in partners</h2>
            </div>
            <ul className="outcomes outcomes--large" data-reveal>
              {requirements.map((r: any, i: number) => <li key={i}>{localStr(r.item, locale)}</li>)}
            </ul>
          </div>
        </section>
      )}

      <section className="section section--tint">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">What happens next</div>
              <h2 className="section-header__title">How a partnership starts</h2>
            </div>
          </div>
          <ol className="steps" style={{ '--steps': '4' } as React.CSSProperties}>
            {process.map((p, i) => (
              <li key={p.title} className="step" data-reveal data-reveal-delay={i}>
                <div className="step__marker"><span className="step__num" aria-hidden="true">{i + 1}</span></div>
                <h3 className="step__title">{p.title}</h3>
                <p className="step__desc">{p.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="apply" className="section section--paper" style={{ scrollMarginTop: 60 }}>
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">Apply</div>
              <h2 className="section-header__title">Start your partnership application</h2>
              <p className="section-header__lede">Fields marked * are required. We reply within 3 to 5 working days.</p>
            </div>
          </div>
          <div className="panel">
            <PartnerApplicationForm />
          </div>
        </div>
      </section>
    </>
  )
}
