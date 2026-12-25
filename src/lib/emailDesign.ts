/**
 * The look of a partner email: a plain letter, or a designed one with a coloured
 * banner, key details and a button. Used by the preview and by the server.
 */
import { escapeHtml, fillTemplate, hasUnfilled, letterHtml, letterText, signatureHtml, signatureText, SITE, webAddress, type Signature } from './partnerTemplate'

export const PICTURES = [
  { value: 'none', label: 'No picture' },
  { value: 'fireworks', label: 'New Year' },
  { value: 'routes', label: 'New project' },
  { value: 'rings', label: 'Partnership' },
  { value: 'documents', label: 'Documents' },
  { value: 'calendar', label: 'Meeting' },
  { value: 'heart', label: 'Thank you' },
  { value: 'people', label: 'Young people' },
  { value: 'own', label: 'Own picture' },
] as const
export type Picture = (typeof PICTURES)[number]['value']

export const COLORS = [
  { value: '#3D3785', label: 'Indigo' },
  { value: '#1C1947', label: 'Night' },
  { value: '#1F5FA8', label: 'Blue' },
  { value: '#1B5E6B', label: 'Teal' },
  { value: '#2C6A4C', label: 'Green' },
  { value: '#8E2F5C', label: 'Berry' },
  { value: '#A34526', label: 'Rust' },
] as const

export type EmailDesign = {
  style: 'plain' | 'designed'
  picture: Picture
  /** Address of an uploaded picture, used when picture is "own" */
  imageUrl: string
  color: string
  headline: string
  /** One per line: "Where: Yerevan" */
  details: string
  buttonLabel: string
  buttonLink: string
}

export const PLAIN: EmailDesign = {
  style: 'plain', picture: 'none', imageUrl: '', color: COLORS[0].value, headline: '', details: '', buttonLabel: '', buttonLink: '',
}

const PICTURE_VERSION = 1
/** The parts that may contain {{placeholders}} */
const TEXTS = ['headline', 'details', 'buttonLabel', 'buttonLink'] as const

/** Turns anything that was saved or sent into a complete, safe design. */
export function cleanDesign(input: unknown): EmailDesign {
  const d = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const str = (key: string, max: number) => (typeof d[key] === 'string' ? (d[key] as string).trim().slice(0, max) : '')
  const imageUrl = str('imageUrl', 1000)
  const color = str('color', 7)
  return {
    style: d.style === 'designed' ? 'designed' : 'plain',
    picture: PICTURES.find((p) => p.value === d.picture)?.value ?? 'none',
    imageUrl: /^(https?:\/\/|\/(?!\/))/i.test(imageUrl) ? imageUrl : '',
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : PLAIN.color,
    headline: str('headline', 200),
    details: str('details', 2000),
    buttonLabel: str('buttonLabel', 80),
    buttonLink: str('buttonLink', 1000),
  }
}

/** The design's texts, for finding placeholders. A plain letter uses none of them. */
export function designTexts(d: EmailDesign): string[] {
  return d.style === 'designed' ? TEXTS.map((key) => d[key]) : []
}

export function fillDesign(d: EmailDesign, values: Record<string, string | null | undefined>): EmailDesign {
  return { ...d, ...Object.fromEntries(TEXTS.map((key) => [key, fillTemplate(d[key], values)])) }
}

export function designUnfilled(d: EmailDesign): boolean {
  return designTexts(d).some(hasUnfilled)
}

/** Darkens a colour until white text on it is easy to read (contrast of at least 4.5). */
export function readableColor(hex: string): string {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const light = (c: number[]) => {
    const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  let c = rgb
  while (1.05 / (light(c) + 0.05) < 4.5) c = c.map((v) => Math.floor(v * 0.95))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** Splits "Where: Yerevan" into its two parts. A line without a colon has no label. */
export function readDetails(details: string): { label: string; value: string }[] {
  return details.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const [, label, value] = line.match(/^([^:]{1,40}):\s+(.+)$/) ?? []
    return label && value ? { label: label.trim(), value } : { label: '', value: line }
  })
}

const FONT = 'font-family:Arial,Helvetica,sans-serif'
const TABLE = 'cellpadding="0" cellspacing="0" border="0" role="presentation"'

/** Preview pages load pictures from the current site, emails from the live one. */
const address = (url: string, site: string) => (url.startsWith('/') ? site + url : url)

function pictureHtml(d: EmailDesign, site: string): string {
  const src = d.picture === 'own' ? d.imageUrl && address(d.imageUrl, site)
    : d.picture === 'none' ? '' : `${site}/email/pictures/${d.picture}.png?v=${PICTURE_VERSION}`
  return src ? `<img src="${escapeHtml(src)}" width="600" alt="" border="0" style="display:block;width:100%;max-width:600px;height:auto">` : ''
}

function detailsHtml(d: EmailDesign, color: string): string {
  const rows = readDetails(d.details)
  if (!rows.length) return ''
  const cell = 'padding:7px 0;font-size:15px;line-height:22px;vertical-align:top'
  return `<table ${TABLE} width="100%" style="border-collapse:separate;margin:8px 0 22px"><tr><td bgcolor="#f3f2fc" style="background:#f3f2fc;border-radius:10px;padding:12px 20px"><table ${TABLE} width="100%" style="${FONT};color:#17152e">${rows
    .map(({ label, value }) => {
      const text = escapeHtml(value)
      return label
        ? `<tr><td width="34%" style="${cell};padding-right:14px;color:${color};font-weight:bold">${escapeHtml(label)}</td><td style="${cell}">${text}</td></tr>`
        : `<tr><td colspan="2" style="${cell}">${text}</td></tr>`
    }).join('')}</table></td></tr></table>`
}

/** "hello@ic-yec.com" becomes an email link, everything else a web link. */
function buttonAddress(link: string): string {
  if (/^mailto:/i.test(link)) return link
  return /^[^\s@/]+@[^\s@/]+$/.test(link) ? `mailto:${link}` : webAddress(link)
}

function buttonHtml(d: EmailDesign): string {
  if (!d.buttonLabel || !d.buttonLink) return ''
  // Padding sits on the cell for Outlook, which ignores it on links
  return `<table ${TABLE} style="border-collapse:separate;margin:4px 0 24px"><tr><td bgcolor="#ff9c94" style="background:#ff9c94;border-radius:24px;padding:13px 26px"><a href="${escapeHtml(buttonAddress(d.buttonLink))}" style="${FONT};font-size:15px;line-height:20px;font-weight:bold;color:#1c1947;text-decoration:none;display:inline-block">${escapeHtml(d.buttonLabel)}</a></td></tr></table>`
}

/**
 * Splits off a closing such as "Best regards,\nAnna", so the details and the button come before it.
 * A closing is a last paragraph of a few short lines where the first one ends with a comma.
 */
export function splitClosing(body: string): [message: string, closing: string] {
  const at = body.trim().search(/\n{2,}[^\n]{2,60},[ \t]*(?:\n[^\n]{1,60}){1,4}$/)
  return at < 0 ? [body.trim(), ''] : [body.trim().slice(0, at), body.trim().slice(at).trim()]
}

type Email = { body: string; design: EmailDesign; signature: Signature }

/** The whole email. `site` is empty in the preview, so pictures load from the page's own address. */
export function emailHtml({ body, design: d, signature }: Email, site: string = SITE): string {
  const sign = signatureHtml(signature, `${site}/email/ic-yec-logo.gif?v=3`)
  if (d.style === 'plain') return letterHtml(body) + sign

  const color = readableColor(d.color)
  const [message, closing] = splitClosing(body)
  const letter = (text: string) => (text ? letterHtml(text, { size: 16, color: '#17152e', link: color }) : '')
  const picture = pictureHtml(d, site)
  const headline = d.headline
    ? `<div style="${FONT};font-size:28px;line-height:35px;font-weight:bold;color:#ffffff;padding:${picture ? 24 : 34}px 32px 30px">${escapeHtml(d.headline)}</div>`
    : ''
  const banner = picture || headline ? `<tr><td bgcolor="${color}" style="background:${color}">${picture}${headline}</td></tr>` : ''
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:0;background:#eeedf8"><table ${TABLE} width="100%" bgcolor="#eeedf8" style="background:#eeedf8"><tr><td align="center" style="padding:24px 12px">
<table ${TABLE} width="600" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border-collapse:separate">${banner}
<tr><td style="padding:30px 32px 32px;text-align:left">${letter(message)}${detailsHtml(d, color)}${buttonHtml(d)}${letter(closing)}${sign}</td></tr></table>
</td></tr></table></body></html>`
}

/** The same email for programs that show plain text only. */
export function emailText({ body, design: d, signature }: Email): string {
  const designed = d.style === 'designed'
  const [message, closing] = designed ? splitClosing(body) : [body, '']
  return [
    designed && d.headline,
    letterText(message),
    designed && readDetails(d.details).map(({ label, value }) => (label ? `${label}: ${value}` : value)).join('\n'),
    designed && d.buttonLabel && d.buttonLink && `${d.buttonLabel}: ${buttonAddress(d.buttonLink).replace(/^mailto:/i, '')}`,
    letterText(closing),
    `-- \n${signatureText(signature)}`,
  ].filter(Boolean).join('\n\n')
}
