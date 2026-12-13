import Link from 'next/link'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { Project, OpenCall } from '@/payload-types'
import { getPayloadClient } from '@/lib/payloadClient'
import { deriveProjectStatus, notCompletedWhere } from '@/lib/projects'
import { getLocale, localStr } from '@/lib/locale'
import { ParticipantStories } from '@/components/stories/ParticipantStories'
import { ApplicationTimeline } from '@/components/home/ApplicationTimeline'
import { ErasmusExplainer } from '@/components/home/ErasmusExplainer'
import { NewsletterSection } from '@/components/home/NewsletterSection'
import { HeroRoutes } from '@/components/home/HeroRoutes'
import { ProjectGallery, type GalleryProject } from '@/components/home/ProjectGallery'
import { project as geoProject, countryPoint, spreadStops, type RouteStop } from '@/components/home/routeGeometry'

interface HeroDeadline { slug: string; title: string; days: number; type: string }
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { CallRow } from '@/components/open-calls/CallRow'
import { HomeMapClient as HomeMap } from '@/components/home/HomeMapClient'
import { HomeNews } from '@/components/home/HomeNews'
import { ReelsStrip, toReels } from '@/components/reels/ReelsStrip'
import { findPosts, toPostCard } from '@/lib/postsQuery'
import { withLiveProjectCount } from '@/lib/stats'

// ── helpers ──────────────────────────────────────────────────────────────────

function daysUntil(dateStr: string): number {
  const diff = new Date(dateStr).getTime() - Date.now()
  return Math.ceil(diff / 86_400_000)
}

// ── Hero ─────────────────────────────────────────────────────────────────────

const HERO_LINES = ['Empowering youth', 'across borders']

function Hero({ stops, deadline, stats }: {
  stops: RouteStop[]
  deadline: HeroDeadline | null
  stats: { label: string; value: string }[]
}) {
  let w = 0
  return (
    <section className="hero">
      <div className="container hero__grid">
        <div className="hero__copy">
          <p className="hero__kicker hero-in" style={{ '--d': 0 } as React.CSSProperties}>
            <span className="dot" /> Youth NGO in Yerevan, since 2018
          </p>
          <h1 className="hero__title" aria-label={HERO_LINES.join(' ')}>
            {HERO_LINES.map((line) => (
              <span key={line} className="hero__line" aria-hidden="true">
                {line.split(' ').map((word) => (
                  <span key={word} className="hero__word">
                    <span style={{ '--w': w++ } as React.CSSProperties}>{word}</span>
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <p className="hero__lede hero-in" style={{ '--d': 4 } as React.CSSProperties}>
            Art, sport, digital skills, intercultural dialogue. We design and run projects
            that create real change for young people in Armenia and across Europe.
          </p>
          <div className="hero__actions hero-in" style={{ '--d': 5 } as React.CSSProperties}>
            <Link href="/open-calls" className="btn btn-primary">See open calls <ArrowIcon /></Link>
            <Link href="/projects" className="btn btn-outline-white">Explore projects</Link>
          </div>
          <p className="hero__affil hero-in" style={{ '--d': 6 } as React.CSSProperties}>
            Official representative of{' '}
            <a href="https://masterpeace.org" target="_blank" rel="noopener noreferrer">Masterpeace</a>
          </p>
        </div>
        <div className="hero__visual">
          <HeroRoutes stops={stops} fallback={deadline ? <HeroDeadlineCard deadline={deadline} /> : null} />
        </div>
      </div>

      {stats.length > 0 && (
        <div className="container">
          <dl className="hero-band">
            {stats.map((st, i) => (
              <div key={st.label} className="hero-in" style={{ '--d': 7 + i } as React.CSSProperties}>
                <dt>{st.label}</dt>
                <dd data-count>{st.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  )
}

function HeroDeadlineCard({ deadline }: { deadline: HeroDeadline }) {
  return (
    <Link href={`/open-calls/${deadline.slug}`} className="hero-deadline">
      <span className="hero-deadline__when">
        <span className={`dot${deadline.days <= 7 ? ' dot--pulse' : ''}`} />
        {deadline.days <= 0 ? 'Closes today' : deadline.days === 1 ? 'Closes tomorrow' : `Closes in ${deadline.days} days`}
      </span>
      <span className="hero-deadline__title">{deadline.title}</span>
      <span className="hero-deadline__go">Apply <ArrowIcon size={14} /></span>
    </Link>
  )
}

// ── Project card ──────────────────────────────────────────────────────────────

function ProjectCard({ project, showLiveBadge, large = false, delay = 0 }: {
  project: Project
  showLiveBadge: boolean
  large?: boolean
  delay?: number
}) {
  const title = typeof project.title === 'string' ? project.title : (project.title as any)?.en ?? 'Untitled'
  const summary = typeof project.summary === 'string' ? project.summary : (project.summary as any)?.en ?? ''
  const status = deriveProjectStatus(project.startDate, project.endDate)
  const isLive = status === 'ongoing'
  const cover = project.coverImage as any
  const coverUrl: string | null = typeof cover === 'object' && cover?.url ? cover.url : null
  const limit = large ? 220 : 110

  return (
    <Link href={`/projects/${project.slug}`} className={`card project-card${large ? ' project-card--large' : ''}`} data-reveal data-reveal-delay={delay}>
      <div
        className={`card__poster${coverUrl ? ' card__poster--image' : ''}`}
        style={coverUrl ? ({ '--poster': `url(${coverUrl})` } as React.CSSProperties) : undefined}
      >
        {isLive && showLiveBadge && (
          <span className="project-card__live"><span className="dot dot--pulse" /> Happening now</span>
        )}
      </div>
      <div className="card__body">
        <div className="card__meta">
          <span className="badge badge--purple" style={{ textTransform: 'capitalize' }}>{status}</span>
          {project.fundingSource && <span className="badge badge--purple">{project.fundingSource}</span>}
        </div>
        <h3 className="card__title">{title}</h3>
        {summary && <p className="card__desc">{summary.slice(0, limit)}{summary.length > limit ? '…' : ''}</p>}
        <span className="card__link">Read about it <ArrowIcon size={14} /></span>
      </div>
    </Link>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function HomePage() {
  const locale = await getLocale()
  const payload = await getPayloadClient()

  const [projectsResult, openCallsResult, storiesResult, newslettersResult, settings, mapProjectsResult, postsResult, reelPostsResult] =
    await Promise.all([
      payload.getCachedCollection<'projects'>({
        collection: 'projects',
        limit: 3,
        depth: 1,
        where: notCompletedWhere(),
        sort: 'order',
      }).catch(() => ({ docs: [] as Project[] })),

      payload.getCachedCollection<'open-calls'>({
        collection: 'open-calls',
        limit: 5,
        where: { status: { equals: 'open' } },
        sort: 'deadline',
      }).catch(() => ({ docs: [] as OpenCall[] })),

      payload.getCachedCollection<'stories'>({
        collection: 'stories',
        where: { featured: { equals: true } },
        sort: 'order',
        limit: 8,
        locale,
      } as any).catch(() => ({ docs: [] })),

      payload.getCachedCollection<'newsletters'>({
        collection: 'newsletters',
        where: { published: { equals: true } },
        sort: '-publishedDate',
        limit: 3,
      }).catch(() => ({ docs: [] })),

      payload.getCachedGlobal({ slug: 'site-settings' as any }).catch(() => null),

      // All projects — for the map (countries + city pins), independent of the
      // 3 featured projects shown above.
      payload.getCachedCollection<'projects'>({
        collection: 'projects',
        limit: 200,
        depth: 1,
        sort: 'order',
      }).catch(() => ({ docs: [] as Project[] })),

      findPosts({ locale, limit: 4 }),

      // Reels attached to recent posts, for the "from our Instagram" row.
      findPosts({ locale, limit: 6, where: { 'reels.url': { exists: true } } }).catch(() => ({ docs: [] as any[] })),
    ])

  const projects = projectsResult.docs
  const mapProjects = mapProjectsResult.docs
  const openCalls = openCallsResult.docs
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = settings as any

  // Hero: the nearest open-call deadline (shown when there are no routes to draw).
  const nextCall = openCalls.find((c) => daysUntil(c.deadline as string) >= 0)
  const heroDeadline: HeroDeadline | null = nextCall
    ? {
        slug: nextCall.slug as string,
        title: typeof nextCall.title === 'string' ? nextCall.title : (nextCall.title as any)?.en ?? '',
        days: daysUntil(nextCall.deadline as string),
        type: nextCall.type ?? 'other',
      }
    : null

  const stories = storiesResult.docs.map((s: any) => ({
    id: s.id,
    quote: localStr(s.quote, locale),
    author: s.author,
    age: s.age,
    country: s.country,
    projectName: s.projectName,
  }))
  const newsletters = newslettersResult.docs
  // Newest reels across posts and projects, at most six.
  const homeReels = [
    ...(reelPostsResult.docs as any[]).flatMap((p) => toReels(p.reels).map((r) => ({ ...r, caption: r.caption || localStr(p.title, locale) }))),
    ...(mapProjects as any[]).flatMap((p) => toReels(p.reels).map((r) => ({ ...r, caption: r.caption || (typeof p.title === 'string' ? p.title : localStr(p.title, locale)) }))),
  ].filter((r, i, all) => all.findIndex((x) => x.url === r.url) === i).slice(0, 6)

  // Featured story leads, then the newest.
  const posts = [...postsResult.docs]
    .sort((a: any, b: any) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .map((p) => toPostCard(p, locale))
  const allCountries = Array.from(
    new Set(mapProjects.flatMap((p: any) => (p.countries ?? []).map((c: any) => c.country).filter(Boolean)))
  ) as string[]

  // Projects per country (for the hover tooltip count)
  const mapCountryCounts: Record<string, number> = {}
  for (const p of mapProjects as any[]) {
    for (const c of (p.countries ?? []) as any[]) {
      if (c.country) mapCountryCounts[c.country] = (mapCountryCounts[c.country] ?? 0) + 1
    }
  }

  // City pins from every project's mapPoints (deduped by coordinate in the map)
  const mapProjectPoints = mapProjects.flatMap((p: any) =>
    (p.mapPoints ?? [])
      .filter((mp: any) => typeof mp.lat === 'number' && typeof mp.lng === 'number')
      .map((mp: any) => ({
        title: localStr(p.title, locale) || 'Project',
        slug: p.slug as string,
        city: mp.city as string,
        country: mp.country as string,
        lat: mp.lat as number,
        lng: mp.lng as number,
        type: mp.type ?? null,
        description: mp.description ?? null,
      }))
  )
  const urgentDays: number = s?.badgeSettings?.urgentDaysThreshold ?? 7
  const showLiveBadge: boolean = s?.badgeSettings?.showLiveBadge ?? true

  const timeline = s?.timeline
  const erasmus  = s?.erasmusExplainer
  const nl       = s?.newsletter

  const aboutCfg = s?.aboutSection ?? {}
  const aboutLabel   = aboutCfg.label   || 'Who we are'
  const aboutHeading = aboutCfg.heading || 'More than an NGO - a community of doers'
  const aboutIntro   = aboutCfg.intro   || 'Founded in 2018 in Yerevan, IC-YEC brings together young people, educators, and organisations around a shared belief: that hands-on, intercultural learning changes lives. From street-art workshops in Armenia to sport-based inclusion projects in Portugal, every initiative we run is designed to leave a lasting impact.'
  const aboutBody    = aboutCfg.body    ?? null
  const aboutCtaLabel = aboutCfg.ctaLabel || 'Learn more about us →'
  const aboutCtaUrl   = aboutCfg.ctaUrl   || '/about'
  const aboutFocusAreas: { icon?: string; label: string }[] = aboutCfg.focusAreas?.length
    ? aboutCfg.focusAreas
    : [
        { icon: '🎨', label: 'Art & Culture' },
        { icon: '⚽', label: 'Sport & Health' },
        { icon: '🌿', label: 'Environment' },
        { icon: '💻', label: 'Digital Skills' },
        { icon: '🤝', label: 'Social Inclusion' },
        { icon: '🎓', label: 'Non-formal Education' },
      ]
  const aboutStats: { value: string; label: string; icon?: string }[] = withLiveProjectCount(aboutCfg.stats?.length
    ? aboutCfg.stats
    : [
        { value: '2018', label: 'Year founded',      icon: '📅' },
        { value: '20+',  label: 'Partner countries', icon: '🌍' },
        { value: '500+', label: 'Young participants', icon: '👥' },
        { value: '15+',  label: 'Projects completed', icon: '📋' },
        { value: '6',    label: 'Focus themes',       icon: '🎯' },
        { value: '100%', label: 'Non-profit & free',  icon: '🎁' },
      ], mapProjects.length)

  const mapCfg             = s?.mapConfig ?? {}
  const mapActiveColor     = mapCfg.activeCountryColor || '#3D3785'
  const mapHomeCityColor   = mapCfg.homeCityColor      || '#E8A0A0'
  const mapPartnerColor    = mapCfg.partnerCityColor   || '#8B85E8'
  const mapCities          = (mapCfg.cities ?? []) as { city: string; country: string; lat: number; lng: number; isHome?: boolean }[]

  // Hero routes: every real place an open call or project happens, from Yerevan.
  const tStr = (v: any) => (typeof v === 'string' ? v : localStr(v, locale)) || ''
  const candidates: RouteStop[] = []
  for (const c of openCalls as any[]) {
    const days = daysUntil(c.deadline as string)
    if (c.status !== 'open' || days < 0) continue
    const loc = tStr(c.location)
    const country = loc.split(',').pop()?.trim()
    const pt = countryPoint(country)
    if (!pt) continue
    candidates.push({ key: `call-${c.id}`, x: pt[0], y: pt[1], place: loc, kind: 'Open call', title: tStr(c.title), href: `/open-calls/${c.slug}`, days })
  }
  for (const p of mapProjects as any[]) {
    const image = typeof p.coverImage === 'object' ? p.coverImage?.url : undefined
    const title = tStr(p.title)
    for (const mp of (p.mapPoints ?? []) as any[]) {
      if (typeof mp.lat !== 'number' || typeof mp.lng !== 'number') continue
      const [x, y] = geoProject(mp.lat, mp.lng)
      candidates.push({ key: `pt-${p.id}-${mp.city}`, x, y, place: [mp.city, mp.country].filter(Boolean).join(', '), kind: 'Project', title, href: `/projects/${p.slug}`, image })
    }
    for (const c of (p.countries ?? []) as any[]) {
      const pt = countryPoint(c.country)
      if (pt) candidates.push({ key: `pc-${p.id}-${c.country}`, x: pt[0], y: pt[1], place: c.country, kind: 'Project', title, href: `/projects/${p.slug}`, image })
    }
  }
  for (const c of mapCities) {
    if (c.isHome || typeof c.lat !== 'number') continue
    const [x, y] = geoProject(c.lat, c.lng)
    candidates.push({ key: `city-${c.city}`, x, y, place: [c.city, c.country].filter(Boolean).join(', '), kind: 'Partner city' })
  }
  const heroStops = spreadStops(candidates)

  // Projects gallery: what's on now and next first, then the most recent finished ones.
  const RANK = { ongoing: 0, upcoming: 1, completed: 2 } as const
  const monthYear = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : ''
  const galleryProjects: GalleryProject[] = (mapProjects as any[])
    .map((p) => {
      const status = deriveProjectStatus(p.startDate, p.endDate) as GalleryProject['status']
      const where = [
        ...((p.mapPoints ?? []) as any[]).map((m) => m.city),
        ...((p.countries ?? []) as any[]).map((c) => c.country),
      ].filter(Boolean).slice(0, 2).join(', ')
      return {
        id: p.id,
        slug: p.slug,
        title: tStr(p.title) || 'Project',
        image: typeof p.coverImage === 'object' ? p.coverImage?.url ?? null : null,
        status,
        where,
        when: monthYear(p.startDate),
        _start: p.startDate ? new Date(p.startDate).getTime() : 0,
      }
    })
    .sort((a, b) => RANK[a.status] - RANK[b.status] || (a.status === 'completed' ? b._start - a._start : a._start - b._start))
    .slice(0, 10)
    .map(({ _start, ...g }) => g)

  const openNow = (openCalls as any[]).filter((c) => c.status === 'open' && daysUntil(c.deadline as string) >= 0).length
  const heroStats = [
    { label: 'open calls right now', value: String(openNow) },
    { label: 'countries in our projects', value: String(allCountries.length) },
    { label: 'projects delivered', value: String(mapProjects.length) },
    heroDeadline ? { label: 'days until the next deadline', value: String(Math.max(heroDeadline.days, 0)) } : null,
  ].filter((x): x is { label: string; value: string } => Boolean(x) && x!.value !== '0')

  return (
    <>
      <Hero stops={heroStops} deadline={heroDeadline} stats={heroStats} />

      {/* Open calls: the main reason most visitors come */}
      <section className="section section--paper" id="open-calls">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <h2 className="section-header__title">Open calls</h2>
              <p className="section-header__lede">
                Youth exchanges, training courses and volunteering you can apply to right now.
              </p>
            </div>
            <Link href="/open-calls" className="section-header__link">All open calls <ArrowIcon size={14} /></Link>
          </div>

          {openCalls.length === 0 ? (
            <div className="calls-empty" data-reveal>
              <div className="calls-empty__text">
                <h2>Nothing open right now</h2>
                <p>New calls open a few times a year and fill up fast. They are announced on Instagram and in our newsletter first.</p>
              </div>
              <div className="calls-empty__actions">
                <a href="https://www.instagram.com/ic.yec/" target="_blank" rel="noopener noreferrer" className="btn btn-indigo">
                  Follow on Instagram <ArrowIcon size={15} direction="up-right" />
                </a>
                <Link href="#newsletter" className="btn btn-outline-primary">Get the newsletter</Link>
              </div>
            </div>
          ) : (
            <ul className="call-list">
              {openCalls.map((c, i) => <CallRow key={c.id} call={c} urgentDays={urgentDays} delay={i} />)}
            </ul>
          )}
        </div>
      </section>

      {/* Projects: a gallery that moves sideways as you scroll */}
      {galleryProjects.length >= 3 ? (
        <ProjectGallery projects={galleryProjects} />
      ) : projects.length > 0 && (
        <section className="section section--white">
          <div className="container">
            <div className="section-header" data-reveal>
              <div>
                <h2 className="section-header__title">What we&rsquo;re working on</h2>
                <p className="section-header__lede">Current and upcoming projects with partners across Europe.</p>
              </div>
              <Link href="/projects" className="section-header__link">All projects <ArrowIcon size={14} /></Link>
            </div>
            <div className={`project-feature project-feature--${Math.min(projects.length, 3)}`}>
              {projects.map((p, i) => (
                <ProjectCard key={p.id} project={p} showLiveBadge={showLiveBadge} large={i === 0 && projects.length > 1} delay={i} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* About IC-YEC */}
      <section className="section section--paper about-home">
        <div className="container about-home__grid">
          <div data-reveal>
            <div className="section-header__label">{aboutLabel}</div>
            <h2 className="about-home__title">{aboutHeading}</h2>
            <p className="about-home__intro">{aboutIntro}</p>
            {aboutBody ? (
              <div className="rich-text about-home__body"><RichText data={aboutBody as any} /></div>
            ) : (
              <p className="about-home__body">
                We are accredited by the Erasmus+ programme, but our work goes far beyond it:
                local community projects, national youth initiatives, and long-term partnerships
                with organisations across Europe and the South Caucasus.
              </p>
            )}
            <ul className="focus-chips">
              {aboutFocusAreas.map(({ icon, label }) => (
                <li key={label}>{icon && <span aria-hidden="true">{icon}</span>}{label}</li>
              ))}
            </ul>
            <Link href={aboutCtaUrl} className="btn btn-indigo" style={{ marginTop: 36 }}>
              {aboutCtaLabel.replace(/\s*→\s*$/, '')} <ArrowIcon />
            </Link>
          </div>

          <dl className="stat-grid">
            {aboutStats.map(({ value, label }, i) => (
              <div key={label} className="stat" data-reveal data-reveal-delay={i}>
                <dt className="stat__label">{label}</dt>
                <dd className="stat__value" data-count>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Interactive map */}
      <section className="map-section">
        <div className="container">
          <div className="section-header" data-reveal>
            <div>
              <h2 className="section-header__title" style={{ color: '#fff' }}>Where we make an impact</h2>
              <p className="section-header__lede" style={{ color: 'rgba(255,255,255,0.68)' }}>
                Based in Yerevan, working with partner organisations across Europe and the South Caucasus.
                Hover a country to see its projects.
              </p>
            </div>
            <dl className="map-stats">
              <div><dt>countries</dt><dd data-count>{`${allCountries.length || 20}+`}</dd></div>
              <div><dt>projects</dt><dd data-count>{`${mapProjects.length}`}</dd></div>
            </dl>
          </div>
          <div data-reveal>
            <HomeMap
              activeCountries={allCountries}
              cities={mapCities.length > 0 ? mapCities : undefined}
              activeCountryColor={mapActiveColor}
              homeCityColor={mapHomeCityColor}
              partnerCityColor={mapPartnerColor}
              projectPoints={mapProjectPoints}
              countryCounts={mapCountryCounts}
            />
          </div>
        </div>
      </section>

      {/* Participant stories */}
      {stories.length > 0 && (
        <section className="voices-section">
          <div className="container">
            <h2 className="voices-section__label" data-reveal><span className="dot" style={{ background: 'var(--night)' }} /> In their words</h2>
            <ParticipantStories stories={stories} />
          </div>
        </section>
      )}

      {/* Latest news */}
      <HomeNews posts={posts} />

      {/* Reels: played from Instagram only when someone presses play */}
      {homeReels.length > 0 && (
        <section className="section reels-section">
          <div className="container">
            <ReelsStrip
              reels={homeReels}
              title="Straight from our Instagram"
              lede="Short films from exchanges and meet-ups, made by the young people who were there."
              tone="dark"
            />
          </div>
        </section>
      )}

      {/* Application timeline */}
      {timeline?.enabled && timeline.steps?.length > 0 && (
        <ApplicationTimeline
          title={localStr(timeline.title, locale) || 'What happens after you apply'}
          steps={(timeline.steps as any[]).map((s: any) => ({
            icon: s.icon,
            title: localStr(s.title, locale),
            description: localStr(s.description, locale),
            duration: s.duration,
          }))}
        />
      )}

      {/* Erasmus+ explainer */}
      {erasmus?.enabled && erasmus.items?.length > 0 && (
        <ErasmusExplainer
          title={localStr(erasmus.title, locale) || 'New to Erasmus+?'}
          subtitle={localStr(erasmus.subtitle, locale)}
          items={(erasmus.items as any[]).map((item: any) => ({
            question: localStr(item.question, locale),
            answer:   localStr(item.answer, locale),
          }))}
        />
      )}


      {/* Newsletter */}
      {nl?.enabled !== false && (
        <NewsletterSection
          title={localStr(nl?.title, locale) || 'Stay in the loop'}
          subtitle={localStr(nl?.subtitle, locale)}
          signupUrl={nl?.signupUrl}
          buttonLabel={localStr(nl?.buttonLabel, locale) || 'Subscribe'}
          showArchive={nl?.showArchive !== false}
          recentNewsletters={newsletters.map((n: any) => ({
            id: n.id,
            slug: n.slug,
            title: n.title,
            issueName: n.issueName,
            publishedDate: n.publishedDate,
            preview: n.preview,
            archiveUrl: n.archiveUrl,
          }))}
        />
      )}
    </>
  )
}
