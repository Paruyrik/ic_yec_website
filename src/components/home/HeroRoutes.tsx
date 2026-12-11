import React from 'react'
import { GEO_COUNTRIES, GEO_W, GEO_H } from './heroGeo'
import { HOME, HOME_XY, arcPath, type RouteStop } from './routeGeometry'
import { RouteTicker } from './RouteTicker'
import { countryToISO } from '@/lib/countryIso'

/**
 * The first view: a dotted Europe that spreads out from Yerevan (the brand's
 * coral dot), then routes fly out to every place an open call or project
 * actually happens. A card below steps through them one by one.
 * The map is static SVG rendered on the server; only the card is client code.
 */
export function HeroRoutes({ stops, fallback }: { stops: RouteStop[]; fallback?: React.ReactNode }) {
  const hot = new Set<string>([HOME.iso])
  for (const s of stops) {
    const country = s.place.split(',').pop()?.trim()
    const iso = countryToISO(country)
    if (iso) hot.add(iso)
  }
  const [hx, hy] = HOME_XY

  return (
    <div className="routes" data-stops={stops.length}>
      <svg className="routes__svg" viewBox={`0 0 ${GEO_W} ${GEO_H}`} role="img" aria-label={stops.length
        ? `Map of routes from Yerevan to ${stops.map((s) => s.place).join('; ')}`
        : 'Map of Europe with Yerevan highlighted'}>
        <defs>
          <pattern id="hr-dots" width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="3.5" cy="3.5" r="1.3" fill="rgba(255,255,255,.26)" />
          </pattern>
          <pattern id="hr-dots-hot" width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="3.5" cy="3.5" r="1.6" fill="#F0918A" />
          </pattern>
          <radialGradient id="hr-feather">
            <stop offset="0.78" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </radialGradient>
          <mask id="hr-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width={GEO_W} height={GEO_H}>
            <circle className="routes__reveal" cx={hx} cy={hy} r="760" fill="url(#hr-feather)" />
          </mask>
          <radialGradient id="hr-edge-grad" cx="0.62" cy="0.55" r="0.62">
            <stop offset="0.55" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </radialGradient>
          <mask id="hr-edge" maskUnits="userSpaceOnUse" x="0" y="0" width={GEO_W} height={GEO_H}>
            <rect width={GEO_W} height={GEO_H} fill="url(#hr-edge-grad)" />
          </mask>
          <linearGradient id="hr-line" gradientUnits="objectBoundingBox" x1="1" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#F0918A" stopOpacity=".95" />
            <stop offset="1" stopColor="#fff" stopOpacity=".55" />
          </linearGradient>
        </defs>

        <g mask="url(#hr-edge)"><g mask="url(#hr-reveal)">
          {Object.entries(GEO_COUNTRIES).map(([id, c]) => (
            <path key={id} d={c.d} fill={hot.has(id) ? 'url(#hr-dots-hot)' : 'url(#hr-dots)'} className={hot.has(id) ? 'routes__land routes__land--hot' : 'routes__land'} />
          ))}
        </g></g>

        {stops.map((s, i) => (
          <g key={s.key} className="route" data-route={i} style={{ '--i': i } as React.CSSProperties}>
            <path className="route__line" d={arcPath(HOME_XY, [s.x, s.y])} pathLength={1} />
            <path className="route__comet" d={arcPath(HOME_XY, [s.x, s.y])} pathLength={1} />
            <circle className="route__halo" cx={s.x} cy={s.y} r="12" />
            <circle className="route__node" cx={s.x} cy={s.y} r="4" />
            <text
              className="route__label"
              x={Math.min(Math.max(s.x, 60), GEO_W - 60)}
              y={s.y < 40 ? s.y + 26 : s.y - 16}
              textAnchor="middle"
            >
              {s.place.split(',')[0]}
            </text>
          </g>
        ))}

        <g className="routes__home">
          <circle className="routes__ripple" cx={hx} cy={hy} r="9" />
          <circle className="routes__ripple routes__ripple--2" cx={hx} cy={hy} r="9" />
          <circle className="routes__home-dot" cx={hx} cy={hy} r="8" />
          <text className="routes__home-label" x={hx - 14} y={hy + 26} textAnchor="end">Yerevan</text>
        </g>
      </svg>

      {stops.length > 0 ? <RouteTicker stops={stops} /> : fallback}
    </div>
  )
}
