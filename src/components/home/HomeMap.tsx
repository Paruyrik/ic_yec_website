'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  useMapContext,
} from 'react-simple-maps'
import { countryToISO } from '@/lib/countryIso'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

const GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'

// Fallback when no cities are configured in the CMS: show only the IC-YEC HQ
// (always real). Every other city must be added in Site Settings → Interactive
// Map to appear, so the map always reflects real CMS data.
const HQ_FALLBACK: MapCity[] = [
  { city: 'Yerevan', country: 'Armenia', lat: 40.18, lng: 44.51, isHome: true },
]

export interface MapCity {
  city: string
  country: string
  lat: number
  lng: number
  isHome?: boolean
}

export interface ProjectPoint {
  title: string
  slug: string
  city: string
  country: string
  lat: number
  lng: number
  type?: string | null
  description?: string | null
}

export interface HomeMapProps {
  activeCountries?: string[]
  cities?: MapCity[]
  activeCountryColor?: string
  homeCityColor?: string
  partnerCityColor?: string
  inactiveColor?: string
  backgroundColor?: string
  legend?: { active?: string; home?: string; city?: string }
  countryCounts?: Record<string, number>
  projectPoints?: ProjectPoint[]
  enableCountryLinks?: boolean
}

type Tooltip = { x: number; y: number; w: number; content: string } | null
type ProjectRef = { title: string; slug: string }
type PointGroup = {
  lat: number
  lng: number
  city: string
  country: string
  iso: string | null
  projects: ProjectRef[]
  /** order the route is drawn in (nearest to HQ first) */
  order: number
}
type Popup = { x: number; y: number; w: number; group: PointGroup } | null

const PROJECT_PIN_COLOR = '#F4B740'
// Active countries are drawn slightly see-through; the legend uses the same value.
const ACTIVE_ALPHA = 'cc'
// Pins closer to HQ than this (map units) are nudged away so both stay visible.
const HQ_CLEARANCE = 16
const SPOT_MS = 3800

// Timeline of the entrance, in seconds after the map scrolls into view.
const T_COUNTRIES = 0.15 // countries light up in a wave from HQ
const T_ROUTES = 0.7 // first route leaves Yerevan
const ROUTE_STAGGER = 0.14
const ROUTE_DRAW = 1.1

function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180)))
}

/** A curve that lifts away from the straight line, like a flight path. */
function arcD([x1, y1]: [number, number], [x2, y2]: [number, number]) {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  let nx = -dy / len
  let ny = dx / len
  if (ny > 0) { nx = -nx; ny = -ny }
  const lift = len * 0.24
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${(mx + nx * lift).toFixed(1)} ${(my + ny * lift).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

const MAP_W = 800
const MAP_H = 500
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
const invMercY = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90

/**
 * Frame the map around Europe and the Caucasus, widened as needed so every
 * pin from the CMS (Canary Islands, Nordics, Central Asia...) stays in view.
 */
function fitFrame(points: { lat: number; lng: number }[]) {
  let lngMin = -10, lngMax = 50, latMin = 36, latMax = 60
  for (const p of points) {
    lngMin = Math.min(lngMin, p.lng - 4)
    lngMax = Math.max(lngMax, p.lng + 4)
    latMin = Math.min(latMin, p.lat - 3)
    latMax = Math.max(latMax, p.lat + 3)
  }
  latMin = Math.max(latMin, -70)
  latMax = Math.min(latMax, 78)
  const yMin = mercY(latMin)
  const yMax = mercY(latMax)
  const scale = Math.min(MAP_W / (((lngMax - lngMin) * Math.PI) / 180), MAP_H / (yMax - yMin))
  return {
    scale: Math.round(scale),
    center: [(lngMin + lngMax) / 2, invMercY((yMin + yMax) / 2)] as [number, number],
  }
}

/** Sideways offset that moves a pin clear of the HQ marker, or [0, 0] if it already is. */
function nudgeFromHome(home: { lat: number; lng: number }, g: { lat: number; lng: number }, scale: number): [number, number] {
  const dx = ((g.lng - home.lng) * Math.PI * scale) / 180
  const dy = -(mercY(g.lat) - mercY(home.lat)) * scale
  const d = Math.hypot(dx, dy)
  if (d < 0.5 || d >= HQ_CLEARANCE) return [0, 0]
  // Sideways only, so it doesn't run into pins further north or south.
  const side = Math.sqrt(HQ_CLEARANCE ** 2 - dy ** 2)
  return [(dx < 0 ? -side : side) - dx, 0]
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return reduced
}

/** Routes from HQ to every project location, drawn inside the map's projection. */
function Routes({
  home,
  groups,
  hotIndex,
  hoverISO,
  live,
  comets,
}: {
  home: { lat: number; lng: number }
  groups: PointGroup[]
  hotIndex: number
  hoverISO: string | null
  live: boolean
  comets: boolean
}) {
  const { projection } = useMapContext()
  const from = projection([home.lng, home.lat]) as [number, number] | null
  if (!from) return null

  return (
    <g className="hm-routes" aria-hidden="true">
      {groups.map((g, i) => {
        const to = projection([g.lng, g.lat]) as [number, number] | null
        if (!to || Math.hypot(to[0] - from[0], to[1] - from[1]) < 6) return null
        const d = arcD(from, to)
        const id = `hm-route-${i}`
        const hot = i === hotIndex || (hoverISO !== null && g.iso === hoverISO)
        const dim = hoverISO !== null && g.iso !== hoverISO
        const delay = T_ROUTES + g.order * ROUTE_STAGGER
        return (
          <g key={id} className={`hm-route${hot ? ' is-hot' : ''}${dim ? ' is-dim' : ''}`}>
            <path id={id} d={d} pathLength={1} className="hm-route__glow" />
            <path
              d={d}
              pathLength={1}
              className={`hm-route__line${live ? ' is-live' : ''}`}
              style={{ animationDelay: `${delay}s` }}
            />
            {comets && (
              <circle r={2.2} className="hm-comet">
                <animateMotion dur="3.2s" begin={`${-(i * 0.53) % 3.2}s`} repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${id}`} />
                </animateMotion>
                <animate
                  attributeName="opacity"
                  values="0;1;1;0"
                  keyTimes="0;0.12;0.82;1"
                  dur="3.2s"
                  begin={`${-(i * 0.53) % 3.2}s`}
                  repeatCount="indefinite"
                />
              </circle>
            )}
          </g>
        )
      })}
    </g>
  )
}

export function HomeMap({
  activeCountries = [],
  cities,
  activeCountryColor = '#3D3785',
  homeCityColor = '#E8A0A0',
  partnerCityColor = '#8B85E8',
  inactiveColor = '#1e1d3a',
  backgroundColor = '#0f0e1a',
  legend,
  countryCounts,
  projectPoints = [],
  enableCountryLinks = false,
}: HomeMapProps) {
  const router = useRouter()
  const wrapRef = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const [tooltip, setTooltip] = useState<Tooltip>(null)
  const [hoveredCity, setHoveredCity] = useState<string | null>(null)
  const [hoverISO, setHoverISO] = useState<string | null>(null)
  const [popup, setPopup] = useState<Popup>(null)
  const [inView, setInView] = useState(false)
  const [settled, setSettled] = useState(false)
  const [paused, setPaused] = useState(false)
  const [spot, setSpot] = useState(0)

  const displayCities = cities && cities.length > 0 ? cities : HQ_FALLBACK
  const home = displayCities.find((c) => c.isHome) ?? HQ_FALLBACK[0]

  // Highlight countries strictly from the real partner-country list.
  const { activeISO, countByISO, nameByISO } = useMemo(() => {
    const activeISO = new Set<string>()
    const countByISO: Record<string, number> = {}
    const nameByISO: Record<string, string> = {}
    for (const name of activeCountries) {
      const iso = countryToISO(name)
      if (!iso) continue
      activeISO.add(iso)
      if (!nameByISO[iso]) nameByISO[iso] = name
      if (countryCounts && countryCounts[name]) countByISO[iso] = (countByISO[iso] ?? 0) + countryCounts[name]
    }
    return { activeISO, countByISO, nameByISO }
  }, [activeCountries, countryCounts])

  // Collapse projects at the same venue into one pin, then order the pins by
  // distance from HQ so the routes fan out from Yerevan.
  const groups: PointGroup[] = useMemo(() => {
    const m = new Map<string, Omit<PointGroup, 'order'>>()
    for (const p of projectPoints) {
      const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`
      const g = m.get(key)
      if (g) {
        if (!g.projects.some((x) => x.slug === p.slug)) g.projects.push({ title: p.title, slug: p.slug })
      } else {
        m.set(key, {
          lat: p.lat, lng: p.lng, city: p.city, country: p.country,
          iso: countryToISO(p.country), projects: [{ title: p.title, slug: p.slug }],
        })
      }
    }
    return [...m.values()]
      .sort((a, b) => distance(home, a) - distance(home, b))
      .map((g, order) => ({ ...g, order }))
  }, [projectPoints, home])

  // When does each active country light up? In a wave spreading out from HQ,
  // using the nearest project pin in that country (or its list position).
  const countryDelay = useMemo(() => {
    const out: Record<string, number> = {}
    const isoList = [...activeISO]
    isoList.forEach((iso, idx) => {
      const g = groups.find((x) => x.iso === iso)
      const km = g ? distance(home, g) : 10 + idx * 2
      out[iso] = T_COUNTRIES + km * 0.028
    })
    return out
  }, [activeISO, groups, home])

  const frame = useMemo(
    () => fitFrame([home, ...displayCities, ...groups]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, cities],
  )

  // A partner city only gets its own dot (and legend entry) where no project
  // pin already marks the place.
  const partnerCities = useMemo(
    () => displayCities.filter((c) => !c.isHome && !groups.some((g) => distance(c, g) < 0.15)),
    [displayCities, groups],
  )

  const lastRouteEnd = T_ROUTES + Math.max(0, groups.length - 1) * ROUTE_STAGGER + ROUTE_DRAW

  // Start the entrance once the map is on screen.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!inView) return
    if (reduced) { setSettled(true); return }
    const t = window.setTimeout(() => setSettled(true), lastRouteEnd * 1000)
    return () => window.clearTimeout(t)
  }, [inView, reduced, lastRouteEnd])

  // Auto tour: spotlight one project location after another.
  useEffect(() => {
    if (!settled || paused || reduced || groups.length < 2 || popup) return
    const t = window.setInterval(() => setSpot((s) => (s + 1) % groups.length), SPOT_MS)
    return () => window.clearInterval(t)
  }, [settled, paused, reduced, groups.length, popup])

  const spotGroup = settled && groups.length > 0 ? groups[spot % groups.length] : null

  function svgPos(e: React.MouseEvent) {
    const svg = (e.target as SVGElement).closest('svg')
    const rect = svg?.getBoundingClientRect()
    if (!rect) return null
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width }
  }

  function onCountryEnter(e: React.MouseEvent, iso: string, geoName: string) {
    if (!activeISO.has(iso)) return
    const pos = svgPos(e)
    if (!pos) return
    setHoverISO(iso)
    const count = countByISO[iso]
    const label = nameByISO[iso] ?? geoName
    setTooltip({
      x: pos.x, y: pos.y - 12, w: pos.w,
      content: count ? `${label}: ${count} project${count !== 1 ? 's' : ''}` : label,
    })
  }

  function onCountryClick(iso: string) {
    if (!enableCountryLinks || !activeISO.has(iso)) return
    const name = nameByISO[iso]
    if (name) router.push(`/projects?country=${encodeURIComponent(name)}#projects-grid`)
  }

  const playing = inView && !reduced
  const stateClass = reduced ? ' is-static' : inView ? ' is-playing' : ''

  return (
    <div className="hm-wrap">
      <div
        ref={wrapRef}
        className={`hm${stateClass}`}
        style={{ background: backgroundColor, ['--hm-active' as string]: activeCountryColor }}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => { setPaused(false); setHoverISO(null) }}
      >
        <ComposableMap
          width={MAP_W}
          height={MAP_H}
          projection="geoMercator"
          projectionConfig={frame}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <defs>
            <radialGradient id="hm-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={homeCityColor} stopOpacity="0.45" />
              <stop offset="100%" stopColor={homeCityColor} stopOpacity="0" />
            </radialGradient>
          </defs>

          <Geographies geography={GEO_URL}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const iso = geo.id as string
                const isActive = activeISO.has(iso)
                const lit = isActive && (inView || reduced)
                const clickable = isActive && enableCountryLinks
                const hovered = hoverISO === iso
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    className={`hm-country${isActive ? ' is-active' : ''}${lit ? ' is-lit' : ''}`}
                    fill={lit ? (hovered ? activeCountryColor : activeCountryColor + ACTIVE_ALPHA) : inactiveColor}
                    stroke={backgroundColor}
                    strokeWidth={0.6}
                    tabIndex={clickable ? 0 : -1}
                    aria-label={clickable ? `${nameByISO[iso] ?? geo.properties?.name}: show projects` : undefined}
                    onMouseEnter={(e: React.MouseEvent) => onCountryEnter(e, iso, geo.properties?.name)}
                    onMouseMove={(e: React.MouseEvent) => onCountryEnter(e, iso, geo.properties?.name)}
                    onMouseLeave={() => { setTooltip(null); setHoverISO(null) }}
                    onClick={() => onCountryClick(iso)}
                    onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') onCountryClick(iso) }}
                    style={{
                      default: {
                        outline: 'none',
                        opacity: isActive ? 1 : 0.7,
                        cursor: clickable ? 'pointer' : 'default',
                        transitionDelay: lit && !reduced && !settled ? `${countryDelay[iso] ?? 0}s` : '0s',
                      },
                      hover: { outline: 'none', fill: isActive && lit ? activeCountryColor : '#2d2b52', opacity: 1, cursor: clickable ? 'pointer' : 'default' },
                      pressed: { outline: 'none' },
                    }}
                  />
                )
              })
            }
          </Geographies>

          {/* Soft glow and sonar rings around HQ */}
          <Marker coordinates={[home.lng, home.lat]}>
            <circle r={46} fill="url(#hm-glow)" className="hm-hq-glow" />
            {!reduced && (
              <>
                <circle r={10} className="hm-sonar" style={{ stroke: homeCityColor }} />
                <circle r={10} className="hm-sonar hm-sonar--2" style={{ stroke: homeCityColor }} />
              </>
            )}
          </Marker>

          <Routes
            home={home}
            groups={groups}
            hotIndex={spotGroup ? spot % groups.length : -1}
            hoverISO={hoverISO}
            live={playing || reduced}
            comets={settled && !reduced}
          />

          {/* Project pins: each one lands as its route arrives */}
          {groups.map((g, i) => {
            const n = g.projects.length
            const isSpot = spotGroup === g
            const [nx, ny] = nudgeFromHome(home, g, frame.scale)
            const arrive = T_ROUTES + g.order * ROUTE_STAGGER + ROUTE_DRAW * 0.85
            return (
              <Marker
                key={`grp-${g.lat},${g.lng}-${i}`}
                coordinates={[g.lng, g.lat]}
                onMouseEnter={(e: React.MouseEvent) => {
                  const pos = svgPos(e)
                  if (pos) setTooltip({ x: pos.x, y: pos.y - 12, w: pos.w, content: n === 1 ? `${g.projects[0].title}, ${g.city}` : `${g.city}: ${n} projects` })
                  setSpot(i)
                }}
                onMouseLeave={() => setTooltip(null)}
                onClick={(e: React.MouseEvent) => {
                  const pos = svgPos(e)
                  if (pos) setPopup({ x: pos.x, y: pos.y, w: pos.w, group: g })
                  setTooltip(null)
                }}
                style={{ cursor: 'pointer' }}
              >
                <g className={`hm-pin${isSpot ? ' is-spot' : ''}`} transform={nx || ny ? `translate(${nx.toFixed(1)} ${ny.toFixed(1)})` : undefined}>
                  <g className="hm-pop" style={{ animationDelay: `${arrive}s` }}>
                    <circle r={n > 1 ? 7 : 4.5} className="hm-pin__ring" />
                    <circle r={n > 1 ? 7 : 4.5} fill={PROJECT_PIN_COLOR} stroke="#0f0e1a" strokeWidth={1.2} className="hm-pin__dot" />
                    {n > 1 ? (
                      <text textAnchor="middle" dominantBaseline="central" className="hm-pin__count">{n}</text>
                    ) : (
                      <circle r={1.6} fill="#0f0e1a" />
                    )}
                    {isSpot && (
                      <text textAnchor="middle" y={n > 1 ? -12 : -10} className="hm-label hm-label--spot">
                        {g.city}
                      </text>
                    )}
                  </g>
                </g>
              </Marker>
            )
          })}

          {/* Partner cities and HQ, last so project pins never cover HQ */}
          {[...partnerCities, home].map((city, i) => {
            const isHovered = hoveredCity === city.city
            const dotColor = city.isHome ? homeCityColor : partnerCityColor
            return (
              <Marker
                key={`city-${city.city}`}
                coordinates={[city.lng, city.lat]}
                onMouseEnter={(e: React.MouseEvent) => {
                  const pos = svgPos(e)
                  if (pos) setTooltip({ x: pos.x, y: pos.y - 12, w: pos.w, content: `${city.city}, ${city.country}` })
                  setHoveredCity(city.city)
                }}
                onMouseLeave={() => { setTooltip(null); setHoveredCity(null) }}
                style={{ cursor: 'pointer' }}
              >
                <g className="hm-pop" style={{ animationDelay: `${city.isHome ? 0.1 : T_ROUTES + i * 0.05}s` }}>
                  <circle
                    r={city.isHome ? 5.5 : 3.5}
                    fill={dotColor}
                    stroke={city.isHome ? '#fff' : activeCountryColor}
                    strokeWidth={city.isHome ? 1.6 : 1}
                  />
                  {(city.isHome || isHovered) && (
                    <text
                      textAnchor="middle"
                      y={city.isHome ? 17 : -8}
                      className={city.isHome ? 'hm-label hm-label--home' : 'hm-label'}
                      style={city.isHome ? { fill: homeCityColor } : undefined}
                    >
                      {city.city}
                    </text>
                  )}
                </g>
              </Marker>
            )
          })}
        </ComposableMap>

        {tooltip && (
          <div
            className="hm-tooltip"
            style={{
              top: tooltip.y,
              ...(tooltip.x > tooltip.w * 0.6 ? { right: tooltip.w - tooltip.x + 14 } : { left: tooltip.x + 14 }),
            }}
          >
            {tooltip.content}
          </div>
        )}

        {popup && (
          <div
            className="hm-popup"
            style={{
              top: Math.max(popup.y - 10, 8),
              ...(popup.x > popup.w * 0.55 ? { right: popup.w - popup.x + 14 } : { left: popup.x + 14 }),
            }}
          >
            <button className="hm-popup__close" onClick={() => setPopup(null)} aria-label="Close">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
            <p className="hm-popup__place">
              {popup.group.city}, {popup.group.country}
              {popup.group.projects.length > 1 && <span>{popup.group.projects.length} projects</span>}
            </p>
            <ul className="hm-popup__list">
              {popup.group.projects.map((pr) => (
                <li key={pr.slug}>
                  <a href={`/projects/${pr.slug}`} className="hm-popup__link">
                    <span>{pr.title}</span>
                    <ArrowIcon size={14} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Spotlight card that follows the auto tour */}
        {spotGroup && !popup && (
          <div className="hm-spot" aria-live="polite">
            <div key={`${spot}-${spotGroup.city}`} className="hm-spot__inner">
              <p className="hm-spot__route">
                <span className="hm-spot__from">{home.city}</span>
                <svg width="28" height="8" viewBox="0 0 28 8" aria-hidden="true"><path d="M1 4h24M21 1l4 3-4 3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span>{spotGroup.city}</span>
              </p>
              <p className="hm-spot__country">{spotGroup.country}</p>
              <a href={`/projects/${spotGroup.projects[0].slug}`} className="hm-spot__title">
                <span>{spotGroup.projects[0].title}</span>
                <ArrowIcon size={15} />
              </a>
              {spotGroup.projects.length > 1 && (
                <p className="hm-spot__more">and {spotGroup.projects.length - 1} more here</p>
              )}
            </div>
            {groups.length > 1 && !reduced && (
              <div className="hm-spot__meta">
                <span>{(spot % groups.length) + 1} of {groups.length}</span>
                <span className="hm-spot__bar">
                  <span key={`bar-${spot}`} className={paused ? 'is-paused' : ''} style={{ animationDuration: `${SPOT_MS}ms` }} />
                </span>
              </div>
            )}
          </div>
        )}

        <ul className="hm-legend">
          <li>
            <span className="hm-key hm-key--country" style={{ background: `linear-gradient(${activeCountryColor}${ACTIVE_ALPHA}, ${activeCountryColor}${ACTIVE_ALPHA}), ${backgroundColor}` }} />
            {legend?.active ?? 'Partner countries'}
          </li>
          <li>
            <span className="hm-key hm-key--home" style={{ background: homeCityColor }} />
            {legend?.home ?? 'IC-YEC headquarters'}
          </li>
          {groups.length > 0 && (
            <li>
              <span className="hm-key hm-key--pin" style={{ background: PROJECT_PIN_COLOR }} />
              Project locations{groups.some((g) => g.projects.length > 1) && ' (the number shows how many projects)'}
            </li>
          )}
          {partnerCities.length > 0 && (
            <li>
              <span className="hm-key" style={{ background: partnerCityColor }} />
              {legend?.city ?? 'Partner cities'}
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
