/**
 * Draws the banner pictures for partner emails: node scripts/email-pictures.mjs
 * White and coral on a transparent background, so they sit on any banner colour.
 * Raise PICTURE_VERSION in src/lib/emailDesign.ts after a change: Gmail keeps its own copy of each address.
 */
import sharp from 'sharp'

const CORAL = '#FF9C94'
const W = 600, H = 200
const dot = (x, y, r, fill = '#fff', o = 1) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" opacity="${o}"/>`
const ring = (x, y, r, w, stroke = '#fff', o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}" opacity="${o}"/>`
const path = (d, attrs) => `<path d="${d}" ${attrs}/>`
const range = (n) => Array.from({ length: n }, (_, i) => i)

function burst(x, y, reach, rays, rows, color, turn = 0) {
  return range(rays).flatMap((i) => range(rows).map((k) => {
    const a = turn + (i * 2 * Math.PI) / rays
    const d = reach * (0.32 + (0.68 * k) / (rows - 1))
    return dot(x + d * Math.cos(a), y + d * Math.sin(a), 1.4 + k * 0.9, color, 0.45 + (0.55 * k) / (rows - 1))
  })).join('')
}

const pictures = {
  // New Year over the two peaks of Ararat
  fireworks: () => {
    const stars = [[40, 40], [92, 84], [150, 26], [246, 112], [330, 22], [372, 96], [470, 128], [520, 30], [566, 92], [24, 116]]
    return stars.map(([x, y], i) => dot(x, y, i % 3 ? 1.5 : 2.2, '#fff', 0.55)).join('') +
      burst(300, 72, 58, 14, 4, CORAL) + burst(172, 88, 40, 12, 4, '#fff', 0.13) + burst(434, 66, 46, 12, 4, '#fff', 0.26) +
      path('M0 200 L70 178 Q160 128 206 134 Q250 142 296 172 L330 178 Q380 168 414 158 Q440 152 466 164 Q530 188 600 194 L600 200Z', 'fill="#fff" opacity=".2"') +
      path('M156 148 Q186 128 206 134 Q232 138 256 152 L240 150 L228 157 L214 149 L198 158 L184 149 L170 155Z', 'fill="#fff" opacity=".85"')
  },
  // Routes leaving from the coral dot, as on the website's map
  routes: () => {
    const from = [430, 128]
    const to = [[74, 66], [176, 140], [236, 46], [330, 96], [544, 56]]
    const inMap = (x, y) => Math.sin(x / 47) + Math.cos(y / 24 + x / 90) + Math.sin((x + y) / 31) > -0.15
    const land = range(38).flatMap((i) => range(12).filter((j) => inMap(i * 16, j * 16)).map((j) => dot(12 + i * 16, 12 + j * 16, 1.7, '#fff', 0.2))).join('')
    return land + to.map(([x, y]) => {
      const mx = (x + from[0]) / 2, my = Math.min(y, from[1]) - Math.abs(x - from[0]) * 0.24
      return path(`M${from[0]} ${from[1]} Q${mx} ${my} ${x} ${y}`, 'fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 7"') + ring(x, y, 6.5, 4)
    }).join('') + dot(...from, 24, CORAL, 0.28) + dot(...from, 12, CORAL)
  },
  // Two rings holding each other
  rings: () => {
    const a = [252, 104], b = [348, 104], r = 62, w = 25
    return ring(300, 104, 128, 1.5, '#fff', 0.2) + ring(300, 104, 176, 1.5, '#fff', 0.14) + ring(300, 104, 226, 1.5, '#fff', 0.1) +
      ring(...a, r, w) +
      `<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="200"><rect width="600" height="200" fill="#fff"/><g clip-path="url(#top)">${ring(...a, r, w + 5, '#000')}</g></mask><clipPath id="top"><rect x="280" y="0" width="60" height="104"/></clipPath>` +
      `<g mask="url(#cut)">${ring(...b, r, w, CORAL)}</g>`
  },
  // A form, filled in and signed off
  documents: () => {
    const sheet = (x, y, turn, o) => `<g transform="rotate(${turn} 300 130)" opacity="${o}"><rect x="${x}" y="${y}" width="138" height="190" rx="8" fill="#fff"/></g>`
    const line = (x, y, w, o = 0.32) => `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="#3D3785" opacity="${o}"/>`
    return sheet(231, 30, -13, 0.22) + sheet(231, 28, 10, 0.32) + sheet(231, 26, -2, 1) +
      `<g transform="rotate(-2 300 130)">` + ring(258, 56, 9, 5.5, '#3D3785') + dot(269, 44, 3.4, CORAL) + line(280, 48, 66, 0.8) + line(280, 60, 42) +
      line(250, 88, 100) + line(250, 104, 84) + line(250, 120, 100) + line(250, 136, 62) + line(250, 158, 100) + line(250, 174, 74) + `</g>` +
      dot(376, 134, 27, CORAL) + path('M364 135 l8.5 8.5 L389 126', 'fill="none" stroke="#1C1947" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"')
  },
  // One day marked in the month
  calendar: () => {
    const days = range(7).flatMap((c) => range(4).map((r) => [c, r])).filter(([c, r]) => !(r === 0 && c < 2) && !(r === 3 && c > 4))
    const at = ([c, r]) => [216 + c * 28, 88 + r * 27]
    return `<rect x="184" y="34" width="232" height="190" rx="14" fill="#fff" opacity=".16"/><path d="M184 66 V48 a14 14 0 0 1 14 -14 H402 a14 14 0 0 1 14 14 V66Z" fill="#fff"/>` +
      [232, 300, 368].map((x) => `<rect x="${x - 4}" y="20" width="8" height="28" rx="4" fill="#fff"/><rect x="${x - 4}" y="38" width="8" height="10" rx="4" fill="#3D3785" opacity=".45"/>`).join('') +
      days.map((d) => (d[0] === 4 && d[1] === 1 ? '' : dot(...at(d), 6, '#fff', 0.75))).join('') + dot(...at([4, 1]), 19, CORAL, 0.3) + dot(...at([4, 1]), 11.5, CORAL)
  },
  // A heart made of many people's dots
  heart: () => range(29).flatMap((i) => range(19).map((j) => {
    const x = 146 + i * 11 + (j % 2) * 5.5, y = 8 + j * 9.6
    const u = (x - 300) / 72, v = (104 - y) / 70 + 0.12
    const f = (u * u + v * v - 1) ** 3 - u * u * v ** 3
    if (f <= 0) return dot(x, y, 4, (i * 7 + j * 5) % 6 === 0 ? CORAL : '#fff')
    return f < 1.6 ? dot(x, y, 2, '#fff', 0.35) : ''
  })).join(''),
  // A group standing together
  people: () => {
    const person = (x, h, s, fill, o) => {
      const top = 200 - h
      return `<g opacity="${o}">${dot(x, top, 17 * s, fill)}<path d="M${x - 33 * s} 200 V${top + 57 * s} a${33 * s} ${33 * s} 0 0 1 ${66 * s} 0 V200Z" fill="${fill}"/></g>`
    }
    return [[92, 92, 0.8], [172, 112, 0.85], [262, 118, 0.85], [346, 112, 0.85], [432, 118, 0.85], [510, 92, 0.8]].map(([x, h, s]) => person(x, h, s, '#fff', 0.3)).join('') +
      [[132, 92, 1], [218, 84, 1], [386, 88, 1], [470, 80, 1]].map(([x, h, s]) => person(x, h, s, '#fff', 1)).join('') + person(302, 98, 1.05, CORAL, 1)
  },
}

for (const [name, draw] of Object.entries(pictures)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}">${draw()}</svg>`
  await sharp(Buffer.from(svg)).png({ palette: true, colours: 64, effort: 10 }).toFile(`public/email/pictures/${name}.png`)
}
