import Link from 'next/link'
import { getPayloadClient } from '@/lib/payloadClient'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { withLiveProjectCount } from '@/lib/stats'

export const metadata = {
  title: 'About - IC-YEC',
  description: 'IC-YEC is a youth NGO in Yerevan running Erasmus+ exchanges, trainings and local projects since 2018.',
}

const AVATAR_COLORS = ['#3D3785', '#1C1947', '#4A43A0', '#26225C']
function avatarColor(name: string) {
  const code = (name.charCodeAt(0) ?? 0) + (name.charCodeAt(1) ?? 0)
  return AVATAR_COLORS[code % AVATAR_COLORS.length]
}

// ── Fallback static content ───────────────────────────────────────────────────

const DEFAULT_TIMELINE = [
  { year: '2018', label: 'Founded',       desc: 'IC-YEC established in Yerevan with a focus on Erasmus+ youth exchanges.' },
  { year: '2019', label: 'First projects', desc: 'Launched our first cross-border youth projects in Armenia and Georgia.' },
  { year: '2020', label: 'Adapting',       desc: 'Pivoted to online non-formal education during the global pandemic.' },
  { year: '2021', label: 'Accreditation',  desc: 'Received Erasmus+ accreditation, unlocking long-term programme access.' },
  { year: '2022', label: 'Growing',        desc: 'Expanded partnerships to 15+ European countries; first ESC volunteering project.' },
  { year: '2023', label: 'Masterpeace',    desc: 'Became the official representative of Masterpeace in Armenia.' },
  { year: '2024', label: 'Impact',         desc: '500+ young participants reached across art, sport, digital, and inclusion themes.' },
]

const DEFAULT_PAGE_STATS = [
  { value: '500+', label: 'Young people reached',  icon: '👥', sub: 'across all projects' },
  { value: '20+',  label: 'Partner countries',     icon: '🌍', sub: 'in Europe & South Caucasus' },
  { value: '15+',  label: 'Projects delivered',    icon: '📋', sub: 'youth exchanges, trainings & ESC' },
  { value: '6',    label: 'Core themes',            icon: '🎯', sub: 'art, sport, digital & more' },
  { value: '7+',   label: 'Years active',          icon: '🏅', sub: 'continuous operations since 2018' },
  { value: '2018', label: 'Founded in Yerevan',    icon: '📅', sub: 'operating continuously since' },
]

const DEFAULT_HOW_WE_WORK = [
  { step: '01', title: 'Identify needs',      desc: 'We listen to youth workers, community leaders, and young people to find where non-formal education can have the most impact.' },
  { step: '02', title: 'Build partnerships',  desc: 'Every project connects organisations from multiple countries. We curate partnerships where each side brings unique expertise and perspective.' },
  { step: '03', title: 'Design for learning', desc: 'Our activities are grounded in non-formal education methodology - experiential, participatory, and focused on transferable competences.' },
  { step: '04', title: 'Deliver & document',  desc: 'We run intensive residential programmes and follow up with tools that participants can take home and apply in their own communities.' },
]

const DEFAULT_FOCUS_AREAS = [
  { icon: '🎨', label: 'Art & Culture',          desc: 'Visual art, street art, theatre, and creative storytelling as vehicles for self-expression and intercultural dialogue.' },
  { icon: '⚽', label: 'Sport & Inclusion',       desc: 'Sport as a universal language - building teamwork, respect, and resilience while breaking down social barriers.' },
  { icon: '🧠', label: 'Emotional Intelligence',  desc: 'Workshops on empathy, self-awareness, conflict resolution, and mental health literacy for young people and youth workers.' },
  { icon: '💻', label: 'Digital Skills',          desc: 'Digital literacy, online safety, creative media, and tools that empower youth in a fast-changing world.' },
  { icon: '🌿', label: 'Environment',             desc: 'Eco-activism, climate education, and sustainable living as part of responsible European citizenship.' },
  { icon: '🤝', label: 'Social Inclusion',        desc: 'Projects that amplify marginalised voices and build bridges between communities with different backgrounds.' },
]

const DEFAULT_HERO_STATS = [
  { value: '2018', label: 'Est.' },
  { value: '20+',  label: 'Countries' },
  { value: '500+', label: 'Participants' },
  { value: '15+',  label: 'Projects' },
  { value: '100%', label: 'Free' },
]

const DEFAULT_ERASMUS_BENEFITS = [
  { icon: '✈️', label: 'Travel covered' },
  { icon: '🏠', label: 'Accommodation included' },
  { icon: '🍽️', label: 'Meals provided' },
  { icon: '📜', label: 'Youthpass certificate' },
]

const DEFAULT_CTA_CARDS = [
  { icon: '🚀', title: 'Apply for a project', desc: 'Check our open calls and apply for a youth exchange, training course, or volunteering opportunity.', href: '/open-calls', linkLabel: 'View open calls →' },
  { icon: '🤝', title: 'Partner with us',     desc: 'We are always looking for organisations in Europe and beyond who share our values and want to co-create projects.', href: '/partners', linkLabel: 'Become a partner →' },
]


// ── Page ──────────────────────────────────────────────────────────────────────

// Partners also hold private contacts, PIFs and notes, so only ever load these.
const PUBLIC_PARTNER_FIELDS = {
  name: true, type: true, website: true, logo: true, representativeRole: true, description: true,
} as const

export default async function AboutPage() {
  const payload = await getPayloadClient()

  const [teamResult, affiliationsResult, partnersResult, settingsResult, projectCountResult] = await Promise.all([
    payload.getCachedCollection<'team-members'>({ collection: 'team-members', limit: 20, sort: 'order', depth: 1 }).catch(() => ({ docs: [] as any[] })),
    payload.getCachedCollection<'partners'>({ collection: 'partners', where: { type: { equals: 'official-representative' }, showOnWebsite: { equals: true }, active: { equals: true } }, select: PUBLIC_PARTNER_FIELDS, limit: 10, depth: 1 }).catch(() => ({ docs: [] as any[] })),
    payload.getCachedCollection<'partners'>({ collection: 'partners', where: { type: { in: ['partner', 'funder', 'network'] }, showOnWebsite: { equals: true }, active: { equals: true } }, select: PUBLIC_PARTNER_FIELDS, limit: 20, depth: 1 }).catch(() => ({ docs: [] as any[] })),
    payload.getCachedGlobal({ slug: 'site-settings' as any }).catch(() => null),
    payload.getCachedCollection<'projects'>({ collection: 'projects', limit: 0, depth: 0 }).catch(() => ({ totalDocs: 0 })),
  ])
  const projectCount = (projectCountResult as { totalDocs?: number }).totalDocs ?? 0

  const team         = teamResult.docs
  const affiliations = affiliationsResult.docs
  const partners     = partnersResult.docs
  const s            = settingsResult as any
  const ap           = s?.aboutPage ?? {}

  // Resolve values with fallbacks
  const heroTitle      = ap.heroTitle    || 'International Center for Youth Empowerment Cooperation'
  const heroSubtitle   = ap.heroSubtitle || 'We are an Armenian youth NGO dedicated to creating spaces where young people from different countries meet, learn from each other, and return home with the skills and motivation to drive change in their own communities.'
  const storyHeading   = ap.storyHeading   || 'From a small team in Yerevan to a European network'
  const storyP1        = ap.storyParagraph1 || 'IC-YEC was founded in 2018 by a group of young Armenians who had participated in Erasmus+ exchanges and came back with a conviction: that non-formal learning across borders is one of the most powerful tools for personal growth that exists. They wanted to make that experience available to more young people in Armenia - and to put Armenian youth on the European map.'
  const storyP2        = ap.storyParagraph2 || 'Over the following years we built a network of partner organisations across Europe and the South Caucasus, obtained Erasmus+ accreditation, and ran projects on themes ranging from street art and graphic facilitation to sport inclusion and digital literacy. Each project brought together young people who would never otherwise have met, and sent them home with new friends, new skills, and a wider sense of what is possible.'
  const missionBody    = ap.missionBody  || 'To support the personal development of young people through high-quality non-formal education programmes that transcend borders and build European citizenship.'
  const visionBody     = ap.visionBody   || 'A Europe where every young person has access to transformative learning experiences regardless of their background, geography, or financial situation.'
  const valuesBody     = ap.valuesBody   || 'Inclusivity · Empathy · Collaboration · Curiosity · Respect for diversity and the environment.'
  const erasmusTitle   = ap.erasmusTitle || 'Erasmus+ - what it means for participants'
  const erasmusBody    = ap.erasmusBody  || 'IC-YEC is an active Erasmus+ partner organisation. All of our youth exchanges and training courses are co-funded through Erasmus+ project grants, which means participation costs are fully covered for selected participants - travel, accommodation, meals, and programme activities. No financial barrier should stand between a young person and a life-changing experience.'
  const ctaHeading     = ap.ctaHeading   || 'Get involved with IC-YEC'
  const ctaBody        = ap.ctaBody      || 'Whether you\'re a young person looking to join a project, an organisation wanting to partner with us, or someone who believes in our work - there\'s a place for you here.'
  const timeline       = ap.timeline?.length       ? ap.timeline       : DEFAULT_TIMELINE
  const pageStats      = withLiveProjectCount(ap.pageStats?.length ? ap.pageStats : DEFAULT_PAGE_STATS, projectCount)
  const howWeWork      = ap.howWeWork?.length      ? ap.howWeWork      : DEFAULT_HOW_WE_WORK
  const focusAreas          = ap.focusAreas?.length ? ap.focusAreas : DEFAULT_FOCUS_AREAS
  const showPartnersSection = ap.showPartnersSection === true

  // Section eyebrow labels & titles
  const heroBadge          = ap.heroBadge          || 'Youth NGO · Yerevan, Armenia · Est. 2018'
  const storyLabel         = ap.storyLabel         || 'Our story'
  const storyExtra         = ap.storyExtra ?? ''
  const missionVisionLabel = ap.missionVisionLabel || 'What drives us'
  const missionVisionTitle = ap.missionVisionTitle || 'Mission, Vision & Values'
  const impactLabel        = ap.impactLabel        || 'By the numbers'
  const impactTitle        = ap.impactTitle        || 'Our impact since 2018'
  const howWeWorkLabel     = ap.howWeWorkLabel     || 'Our approach'
  const howWeWorkTitle     = ap.howWeWorkTitle     || 'How we work'
  const focusAreasLabel    = ap.focusAreasLabel    || 'Our programmes'
  const focusAreasTitle    = ap.focusAreasTitle    || 'What we work on'
  const erasmusBadge       = ap.erasmusBadge       || '🇪🇺 Erasmus+ Partner Organisation'
  const affiliationsLabel  = ap.affiliationsLabel  || 'Affiliations'
  const affiliationsTitle  = ap.affiliationsTitle  || 'Official representation'
  const partnersLabel      = ap.partnersLabel      || 'Network'
  const partnersTitle      = ap.partnersTitle      || 'Our partners'
  const teamLabel          = ap.teamLabel          || 'The people'
  const teamTitle          = ap.teamTitle          || 'Meet our team'
  const ctaLabel           = ap.ctaLabel           || 'Join us'

  // Repeatable content
  const heroStats       = withLiveProjectCount(ap.heroStats?.length ? ap.heroStats : DEFAULT_HERO_STATS, projectCount)
  const erasmusBenefits = ap.erasmusBenefits?.length ? ap.erasmusBenefits : DEFAULT_ERASMUS_BENEFITS
  const ctaCards        = ap.ctaCards?.length        ? ap.ctaCards        : DEFAULT_CTA_CARDS

  const missionCards = [
    { icon: ap.missionIcon || '🎯', heading: ap.missionHeading || 'Mission', body: missionBody },
    { icon: ap.visionIcon  || '👁️', heading: ap.visionHeading  || 'Vision',  body: visionBody },
    { icon: ap.valuesIcon  || '💛', heading: ap.valuesHeading  || 'Values',  body: valuesBody },
  ]
  const noArrow = (t: string) => String(t ?? '').replace(/\s*[→↗]\s*$/, '')

  return (
    <>
      <PageHero
        crumbs={[{ label: 'About' }]}
        meta={<span className="pill-dark"><span className="dot" />{heroBadge.replace(/\s*·\s*/g, ', ')}</span>}
        title={heroTitle}
        lede={heroSubtitle}
        aside={
          <dl className="hero-stats hero-stats--grid">
            {heroStats.slice(0, 4).map(({ value, label }: any) => (
              <div key={label}><dt>{label}</dt><dd data-count>{value}</dd></div>
            ))}
          </dl>
        }
      />

      {/* Story + timeline */}
      <section className="section section--white">
        <div className="container about-story">
          <div data-reveal>
            <div className="section-header__label">{storyLabel}</div>
            <h2 className="section-header__title" style={{ marginBottom: 28 }}>{storyHeading}</h2>
            <div className="prose-muted">
              <p>{storyP1}</p>
              <p>{storyP2}</p>
              {storyExtra && <p>{storyExtra}</p>}
            </div>
          </div>
          <ol className="year-line">
            {timeline.map((item: any, i: number) => (
              <li key={`${item.year}-${i}`} data-reveal data-reveal-delay={Math.min(i, 4)}>
                <span className="year-line__year">{item.year}</span>
                <div>
                  <h3 className="year-line__label">{item.label}</h3>
                  {item.desc && <p className="year-line__desc">{item.desc}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Mission / Vision / Values */}
      <section className="section section--tint">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">{missionVisionLabel}</div>
              <h2 className="section-header__title">{missionVisionTitle}</h2>
            </div>
          </div>
          <div className="mvv">
            {missionCards.map((card, i) => (
              <div key={card.heading} className="mvv__item" data-reveal data-reveal-delay={i}>
                <span className="mvv__icon" aria-hidden="true">{card.icon}</span>
                <h3 className="mvv__title">{card.heading}</h3>
                <p>{card.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Impact */}
      <section className="map-section">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label" style={{ color: 'rgba(255,255,255,.75)' }}>{impactLabel}</div>
              <h2 className="section-header__title" style={{ color: '#fff' }}>{impactTitle}</h2>
            </div>
          </div>
          <dl className="impact-grid">
            {pageStats.map((stat: any, i: number) => (
              <div key={stat.label} data-reveal data-reveal-delay={i % 3}>
                <dt>
                  <span className="impact-grid__label">{stat.label}</span>
                  {stat.sub && <span className="impact-grid__sub">{stat.sub}</span>}
                </dt>
                <dd data-count>{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* How we work: a real sequence, so numbered */}
      <section className="section section--white">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">{howWeWorkLabel}</div>
              <h2 className="section-header__title">{howWeWorkTitle}</h2>
            </div>
          </div>
          <ol className="steps" style={{ '--steps': String(Math.min(howWeWork.length, 4)) } as React.CSSProperties}>
            {howWeWork.map((item: any, i: number) => (
              <li key={item.step ?? i} className="step" data-reveal data-reveal-delay={i}>
                <div className="step__marker"><span className="step__num" aria-hidden="true">{i + 1}</span></div>
                <h3 className="step__title">{item.title}</h3>
                <p className="step__desc">{item.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Focus areas */}
      <section className="section section--tint">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">{focusAreasLabel}</div>
              <h2 className="section-header__title">{focusAreasTitle}</h2>
            </div>
            <Link href="/projects" className="section-header__link">See the projects <ArrowIcon size={14} /></Link>
          </div>
          <ul className="focus-grid">
            {focusAreas.map((area: any, i: number) => (
              <li key={area.label} data-reveal data-reveal-delay={i % 3}>
                {area.icon && <span className="focus-grid__icon" aria-hidden="true">{area.icon}</span>}
                <h3 className="focus-grid__title">{area.label}</h3>
                {area.desc && <p>{area.desc}</p>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Erasmus+ */}
      <section className="section section--white">
        <div className="container">
          <div className="erasmus-band" data-reveal>
            <div>
              <span className="pill-dark" style={{ marginBottom: 20 }}>{erasmusBadge}</span>
              <h2 className="erasmus-band__title">{erasmusTitle}</h2>
              <p className="erasmus-band__body">{erasmusBody}</p>
            </div>
            <ul className="erasmus-band__list">
              {erasmusBenefits.map(({ icon, label }: any) => (
                <li key={label}>{icon && <span aria-hidden="true">{icon}</span>}{label}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Official representation */}
      {affiliations.length > 0 && (
        <section className="section section--tint">
          <div className="container">
            <div className="section-header" data-reveal>
              <div>
                <div className="section-header__label">{affiliationsLabel}</div>
                <h2 className="section-header__title">{affiliationsTitle}</h2>
              </div>
            </div>
            <div className="stack" style={{ maxWidth: 820 }}>
              {affiliations.map((aff: any) => {
                const logoUrl: string | null = aff.logo?.url ?? null
                let host = ''
                try { host = aff.website ? new URL(aff.website).hostname : '' } catch { host = '' }
                return (
                  <div key={aff.id} className="affil" data-reveal>
                    {logoUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={logoUrl} alt="" className="affil__logo" />
                      : <span className="affil__logo affil__logo--blank" aria-hidden="true">{String(aff.name).slice(0, 1)}</span>}
                    <div>
                      {aff.representativeRole && <p className="affil__role">{aff.representativeRole}</p>}
                      <h3 className="affil__name">{aff.name}</h3>
                      {aff.description && <p className="affil__desc">{aff.description}</p>}
                      {aff.website && (
                        <a href={aff.website} target="_blank" rel="noopener noreferrer" className="card__link" style={{ marginTop: 14 }}>
                          Visit {host || 'website'} <ArrowIcon size={14} direction="up-right" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Partners */}
      {showPartnersSection && partners.length > 0 && (
        <section className="section section--white">
          <div className="container">
            <div className="section-header" data-reveal>
              <div>
                <div className="section-header__label">{partnersLabel}</div>
                <h2 className="section-header__title">{partnersTitle}</h2>
              </div>
              <Link href="/partners" className="section-header__link">Become a partner <ArrowIcon size={14} /></Link>
            </div>
            <ul className="partner-wall">
              {partners.map((p: any) => {
                const logoUrl: string | null = p.logo?.url ?? null
                const inner = (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {logoUrl ? <img src={logoUrl} alt="" /> : null}
                    <span>{p.name}</span>
                  </>
                )
                return (
                  <li key={p.id}>
                    {p.website
                      ? <a href={p.website} target="_blank" rel="noopener noreferrer">{inner}</a>
                      : <div>{inner}</div>}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Team - hidden until profiles are added in the admin */}
      {team.length > 0 && (
      <section id="team" className="section section--tint" style={{ scrollMarginTop: 60 }}>
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <div className="section-header__label">{teamLabel}</div>
              <h2 className="section-header__title">{teamTitle}</h2>
            </div>
          </div>
          {(
            <ul className="team-grid">
              {team.map((member: any, i: number) => {
                const initials = member.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()
                const photoUrl: string | null = member.photo?.url ?? null
                return (
                  <li key={member.id} className="person" data-reveal data-reveal-delay={i % 4}>
                    <div className="person__photo" style={{ background: photoUrl ? undefined : avatarColor(member.name) }}>
                      {photoUrl
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={photoUrl} alt="" />
                        : <span aria-hidden="true">{initials}</span>}
                    </div>
                    <h3 className="person__name">{member.name}</h3>
                    {member.role && <p className="person__role">{member.role}</p>}
                    {member.bio && <p className="person__bio">{member.bio}</p>}
                    {(member.email || member.linkedin) && (
                      <div className="person__links">
                        {member.email && <a href={`mailto:${member.email}`}>Email</a>}
                        {member.linkedin && <a href={member.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
      )}

      {/* Get involved */}
      <section className="section section--white">
        <div className="container involve">
          <div data-reveal>
            <div className="section-header__label">{ctaLabel}</div>
            <h2 className="section-header__title" style={{ marginBottom: 16 }}>{ctaHeading}</h2>
            <p style={{ color: 'var(--muted)', fontSize: 17, maxWidth: 46 + 'ch' }}>{ctaBody}</p>
          </div>
          {ctaCards.map((card: any, i: number) => (
            <Link key={card.title} href={card.href} className={`involve__card${i === 0 ? ' involve__card--primary' : ''}`} data-reveal data-reveal-delay={i + 1}>
              {card.icon && <span className="involve__icon" aria-hidden="true">{card.icon}</span>}
              <h3 className="involve__title">{card.title}</h3>
              {card.desc && <p>{card.desc}</p>}
              <span className="involve__link">{noArrow(card.linkLabel)} <ArrowIcon size={16} /></span>
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}
