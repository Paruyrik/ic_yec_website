# IC-YEC design system

The site is for young people (18–30) deciding whether to apply to an Erasmus+ project, and for partner
organisations checking whether IC-YEC is serious. Its main job: get a young person from "what is this?"
to an open call they can apply to, and show the real people and places behind the work.

## The idea: the dot and its routes

The logo is an open ring with a coral dot. The dot carries the identity:

- **The route map** appears once, in the home hero. A dotted Europe spreads out from Yerevan (the coral
  dot), then routes draw out to every place a real open call or project happens, and a card steps
  through them. It is built only from CMS data (open-call locations, project countries and map points,
  map cities), so it is never decorative filler. It is the only illustration on the site.
- **The coral dot** means "here / now / act". It marks the current nav item, urgent deadlines, live
  projects and the primary call to action. If something is coral, it wants attention.

## Colour

| Token        | Hex       | Role                                                    |
|--------------|-----------|---------------------------------------------------------|
| Indigo       | `#3D3785` | Brand. Links, headings accents, focus rings.            |
| Night        | `#1C1947` | Hero, map, footer. A deepened brand indigo, not black.  |
| Coral        | `#F0918A` | The dot. CTAs (with Night text), urgency, "you are here".|
| Paper        | `#FAFAFF` | Page background. Cool white, never cream.               |
| Lilac        | `#E7E5FB` | Quiet surfaces, hovered rows, chips.                    |
| Ink / Muted  | `#17152E` / `#5C5A78` | Body text / secondary text.                 |

Coral never carries white text (contrast fails). Coral buttons use Night text.

## Type

- **Unbounded** (display): page and section headings only. Wide, round, youthful. Weights 500–700,
  tight tracking (-0.02em), never for body or labels.
- **Onest** (text + UI): everything else. 16–18px body, 1.65 line-height, lines under ~70ch.
- **Noto Sans Armenian** is the fallback in both stacks so the `hy` locale renders consistently.

No all-caps eyebrow labels, no middle-dot meta strings, no "→" glyphs in buttons (use the arrow icon).

## Motion

- One orchestrated moment: the home hero (headline rises word by word, the map spreads from Yerevan,
  routes draw one after another, the route card starts cycling). On scroll the hero eases back and the
  next section slides over it with rounded corners.
- Sections reveal once as they enter the viewport (short fade + 14px rise), and numbers count up once.
- Route changes cross-fade.
- The logo's coral dot rides once around the ring when the logo is first seen, and again on hover. It never loops on the site.
- Everything respects `prefers-reduced-motion`.

## Layout

- 1200px max content width, 24px gutters, sections 112px apart on desktop (64px mobile).
- Left-aligned text everywhere except short centred quotes.
- Open calls are a list (they are compared by deadline), projects are posters (they are browsed by image).
