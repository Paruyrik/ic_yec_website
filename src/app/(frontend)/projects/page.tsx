import Link from 'next/link'
import { Suspense } from 'react'
import type { Project } from '@/payload-types'
import { getPayloadClient } from '@/lib/payloadClient'
import { buildProjectWhere } from '@/lib/projects'
import { HomeMapClient as ProjectsMap } from '@/components/home/HomeMapClient'
import { ThemeImpactGrid } from '@/components/projects/ThemeImpactGrid'
import { ProjectsFilterBar } from '@/components/projects/ProjectsFilterBar'
import { ProjectsGrid } from '@/components/projects/ProjectsGrid'
import { PageHero } from '@/components/ui/PageHero'
import { withLiveProjectCount } from '@/lib/stats'

export const metadata = {
  title: 'Projects - IC-YEC',
  description: 'Youth exchanges, training courses and local initiatives run by IC-YEC and its partners.',
}

// ── helpers ────────────────────────────────────────────────────────────────────

function localStr(val: unknown): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  return (val as any)?.en ?? ''
}

const LIMIT = 12

// ── page ──────────────────────────────────────────────────────────────────────

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const currentStatus  = (sp.status  as string) ?? ''
  const currentTheme   = (sp.theme   as string) ?? ''
  const currentRole    = (sp.role    as string) ?? ''
  const currentQ       = (sp.q       as string) ?? ''
  const currentCountry = (sp.country as string) ?? ''

  const payload = await getPayloadClient()

  // ── build where clause for filtered query ──────────────────────────────────
  const where = buildProjectWhere({
    status:  currentStatus  || undefined,
    theme:   currentTheme   || undefined,
    role:    currentRole    || undefined,
    q:       currentQ       || undefined,
    country: currentCountry || undefined,
  })

  const hasFilter = currentStatus || currentTheme || currentRole || currentQ || currentCountry

  // ── two parallel queries ───────────────────────────────────────────────────
  const [
    { docs: allProjects },
    settings,
    siteSettings,
    { docs: projects, totalDocs, totalPages },
  ] = await Promise.all([
    // All projects: for map, stats, and country pills (unaffected by filters)
    payload.getCachedCollection<'projects'>({
      collection: 'projects',
      limit: 200,
      sort: 'order',
      depth: 1,
    }).catch(() => ({ docs: [] as Project[] })),

    payload.getCachedGlobal({ slug: 'projects-settings' as any }).catch(() => null),
    payload.getCachedGlobal({ slug: 'site-settings' as any }).catch(() => null),

    // Filtered + paginated: for the grid
    payload.getCachedCollection<'projects'>({
      collection: 'projects',
      limit: LIMIT,
      page: 1,
      sort: 'order',
      depth: 1,
      ...(where ? { where } : {}),
    }).catch(() => ({ docs: [] as Project[], totalDocs: 0, totalPages: 1 })),
  ])

  const ss = siteSettings as any

  // ── derive map data from ALL projects ─────────────────────────────────────
  const allCountries = Array.from(
    new Set(allProjects.flatMap((p) => (p.countries ?? []).map((c: any) => c.country).filter(Boolean)))
  ) as string[]

  // Projects per country (for the hover tooltip count)
  const countryCounts: Record<string, number> = {}
  for (const p of allProjects) {
    for (const c of (p.countries ?? []) as any[]) {
      if (c.country) countryCounts[c.country] = (countryCounts[c.country] ?? 0) + 1
    }
  }

  // Each project's specific map locations → clickable pins
  const projectPoints = allProjects.flatMap((p: any) =>
    (p.mapPoints ?? [])
      .filter((mp: any) => typeof mp.lat === 'number' && typeof mp.lng === 'number')
      .map((mp: any) => ({
        title: localStr(p.title) || 'Project',
        slug: p.slug as string,
        city: mp.city as string,
        country: mp.country as string,
        lat: mp.lat as number,
        lng: mp.lng as number,
        type: mp.type ?? null,
        description: mp.description ?? null,
      }))
  )

  const mapEnabled   = (settings as any)?.mapSection?.enabled !== false
  const mapTitle     = localStr((settings as any)?.mapSection?.title) || 'Where we work'
  const mapSubtitle  = localStr((settings as any)?.mapSection?.subtitle)
  const stats: any[] = (settings as any)?.impactStats?.stats ?? []

  const mapCfg             = ss?.mapConfig ?? {}
  const activeCountryColor = mapCfg.activeCountryColor  || '#3D3785'
  const homeCityColor      = mapCfg.homeCityColor        || '#E8A0A0'
  const partnerCityColor   = mapCfg.partnerCityColor     || '#8B85E8'
  const inactiveColor      = mapCfg.inactiveCountryColor || '#1e1d3a'
  const mapBackground      = mapCfg.backgroundColor      || '#0f0e1a'
  const mapLegend          = {
    active: localStr(mapCfg.legendActiveLabel) || 'Partner countries',
    home:   localStr(mapCfg.legendHomeLabel)   || 'IC-YEC headquarters',
    city:   localStr(mapCfg.legendCityLabel)   || 'Partner cities',
  }
  const configuredCities   = (mapCfg.cities ?? []) as { city: string; country: string; lat: number; lng: number; isHome?: boolean }[]

  const autoStats = stats.length ? withLiveProjectCount(stats, allProjects.length) : [
    { icon: '📋', value: String(allProjects.length),       label: 'Projects' },
    { icon: '🌍', value: String(allCountries.length),      label: 'Countries reached' },
    { icon: '👥', value: String(allProjects.reduce((s, p: any) => s + (p.participants ?? 0), 0) || '-'), label: 'Participants' },
  ]

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Projects' }]}
        title="Our projects"
        lede="Exchanges, trainings and local initiatives we run or join with partners across Europe, most of them co-funded by Erasmus+."
        aside={autoStats.length > 0 ? (
          <dl className="hero-stats">
            {autoStats.filter((s: any) => s.value && !['0', '-'].includes(String(s.value))).slice(0, 3).map((s: any, i: number) => (
              <div key={i}><dt>{localStr(s.label)}</dt><dd data-count>{s.value}</dd></div>
            ))}
          </dl>
        ) : undefined}
      />

      {/* Projects grid first: it's what people come here for */}
      <section id="projects-grid" className="section section--paper" style={{ paddingTop: 48, scrollMarginTop: 60 }}>
        <div className="container">
          <div style={{ marginBottom: 40 }}>
            <Suspense fallback={<div className="skeleton-card" style={{ height: 112, borderRadius: 24 }} />}>
              <ProjectsFilterBar
                total={totalDocs}
                currentStatus={currentStatus}
                currentTheme={currentTheme}
                currentRole={currentRole}
                currentQ={currentQ}
                currentCountry={currentCountry}
              />
            </Suspense>
          </div>

          <ProjectsGrid
            initialProjects={projects}
            initialTotalPages={totalPages}
            filters={{
              status:  currentStatus  || undefined,
              theme:   currentTheme   || undefined,
              role:    currentRole    || undefined,
              q:       currentQ       || undefined,
              country: currentCountry || undefined,
            }}
            hasFilter={Boolean(hasFilter)}
          />
        </div>
      </section>

      {mapEnabled && (
        <section className="map-section">
          <div className="container">
            <div className="section-header" data-reveal>
              <div>
                <h2 className="section-header__title" style={{ color: '#fff' }}>{mapTitle}</h2>
                <p className="section-header__lede" style={{ color: 'rgba(255,255,255,.68)' }}>
                  {mapSubtitle || 'Click a country to see the projects that took place there.'}
                </p>
              </div>
            </div>
            <div data-reveal>
              <ProjectsMap
                activeCountries={allCountries}
                cities={configuredCities.length > 0 ? configuredCities : undefined}
                activeCountryColor={activeCountryColor}
                homeCityColor={homeCityColor}
                partnerCityColor={partnerCityColor}
                inactiveColor={inactiveColor}
                backgroundColor={mapBackground}
                legend={mapLegend}
                countryCounts={countryCounts}
                projectPoints={projectPoints}
                enableCountryLinks
              />
            </div>
            {allCountries.length > 0 && (
              <nav aria-label="Projects by country" className="chips" style={{ marginTop: 28 }}>
                {[...allCountries].sort().map((c) => (
                  <Link key={c} href={`/projects?country=${encodeURIComponent(c)}#projects-grid`} className="country-chip">
                    {c}<span className="count">{countryCounts[c] ?? 0}</span>
                  </Link>
                ))}
              </nav>
            )}
          </div>
        </section>
      )}

      {(() => {
        const themes = ss?.themeImpact?.themes ?? []
        return themes.length > 0 ? <ThemeImpactGrid themes={themes} /> : null
      })()}
    </>
  )
}
