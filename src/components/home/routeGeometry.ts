import { GEO_COUNTRIES, GEO_PROJ, GEO_W, GEO_H } from './heroGeo'
import { countryToISO } from '@/lib/countryIso'

export type RouteKind = 'Open call' | 'Project' | 'Partner city'

export interface RouteStop {
  key: string
  x: number
  y: number
  /** "Lusevera, Italy" */
  place: string
  kind: RouteKind
  title?: string
  href?: string
  /** Days left to apply, for open calls */
  days?: number
  image?: string
}

export const HOME = { lat: 40.18, lng: 44.51, iso: '051' }

/** Mercator, same constants the map paths were generated with. */
export function project(lat: number, lng: number): [number, number] {
  const λ = (lng * Math.PI) / 180
  const φ = (lat * Math.PI) / 180
  return [
    Math.round((GEO_PROJ.tx + GEO_PROJ.k * λ) * 10) / 10,
    Math.round((GEO_PROJ.ty - GEO_PROJ.k * Math.log(Math.tan(Math.PI / 4 + φ / 2))) * 10) / 10,
  ]
}

export const HOME_XY = project(HOME.lat, HOME.lng)

export function countryPoint(country: string | null | undefined): [number, number] | null {
  const iso = countryToISO(country ?? '')
  const c = iso ? GEO_COUNTRIES[iso] : undefined
  return c ? c.c : null
}

export function inFrame([x, y]: [number, number]) {
  return x > 8 && x < GEO_W - 8 && y > 8 && y < GEO_H - 8
}

/** A curve that lifts away from the straight line, like a flight path. */
export function arcPath([x1, y1]: [number, number], [x2, y2]: [number, number]) {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  // normal pointing "up" the page
  let nx = -dy / len
  let ny = dx / len
  if (ny > 0) { nx = -nx; ny = -ny }
  const lift = len * 0.28
  const cx = Math.round((mx + nx * lift) * 10) / 10
  const cy = Math.round((my + ny * lift) * 10) / 10
  return `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`
}

/** Drops stops that sit on top of home or on top of each other. */
export function spreadStops(stops: RouteStop[], max = 9): RouteStop[] {
  const kept: RouteStop[] = []
  for (const s of stops) {
    if (!inFrame([s.x, s.y])) continue
    if (Math.hypot(s.x - HOME_XY[0], s.y - HOME_XY[1]) < 26) continue
    if (kept.some((k) => Math.hypot(k.x - s.x, k.y - s.y) < 14)) continue
    kept.push(s)
    if (kept.length >= max) break
  }
  return kept
}
