import { cleanSignature } from '@/lib/partnerTemplate'
import type { EmailSignature, Partner, PartnerApplication, PartnerEmail, PartnerEmailTemplate, Project, TeamMember } from '@/payload-types'

export type { Partner, PartnerApplication, PartnerEmailTemplate }

/** A request to the admin API. Throws an Error with a readable message when it fails. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const first = json?.errors?.[0]
    throw new Error(json?.error ?? first?.data?.errors?.[0]?.message ?? first?.message ?? `The server answered with error ${res.status}.`)
  }
  return json as T
}

/** Makes a picture small enough for email, adds it to the media library and returns its address. */
export async function uploadPicture(file: File): Promise<string> {
  const image = await createImageBitmap(file).catch(() => null)
  if (!image) throw new Error('Use a JPG, PNG or WebP picture.')
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(1200, image.width)
  canvas.height = Math.round((image.height * canvas.width) / image.width)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The picture could not be read.')
  // JPG has no transparency, so see-through parts become white instead of black
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  if (!blob) throw new Error('The picture could not be read.')

  const form = new FormData()
  form.append('_payload', JSON.stringify({ alt: 'Partner email picture' }))
  form.append('file', blob, `email-${file.name.replace(/\.\w+$/, '').replace(/[^\w-]+/g, '-').slice(0, 60) || 'picture'}.jpg`)
  const res = await fetch('/api/media', { method: 'POST', credentials: 'include', body: form })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.doc?.id) throw new Error(json?.errors?.[0]?.message ?? `The server answered with error ${res.status}.`)
  // The answer to an upload does not have the final address yet, the saved record does
  const { url } = await api<{ url?: string | null }>(`/media/${json.doc.id}?depth=0`)
  if (!url) throw new Error('The picture has no address.')
  return url
}

export const PARTNER_TYPES = [
  { value: 'partner', label: 'Partner' },
  { value: 'network', label: 'Network' },
  { value: 'funder', label: 'Funder' },
  { value: 'official-representative', label: 'Official representative' },
]

/** Partners are active unless someone switched them off. */
export const isActive = (p: Pick<Partner, 'active'>) => p.active !== false

type List<T> = { docs: T[]; totalDocs: number }

const DAY = 24 * 60 * 60 * 1000

export async function loadPartnerData() {
  const since = encodeURIComponent(new Date(Date.now() - DAY).toISOString())
  const [partners, templates, projects, applications, history, today, signature, team] = await Promise.all([
    api<List<Partner>>('/partners?limit=0&depth=0&sort=name'),
    api<List<PartnerEmailTemplate>>('/partner-email-templates?limit=0&depth=0&sort=id'),
    api<List<Project>>('/projects?limit=0&depth=0&select[title]=true'),
    api<List<PartnerApplication>>('/partner-applications?limit=0&depth=0&sort=-createdAt&where[status][not_equals]=declined'),
    api<List<PartnerEmail>>('/partner-emails?limit=1000&depth=0&sort=-sentAt&where[status][equals]=sent&select[to]=true&select[subject]=true&select[sentAt]=true'),
    api<List<PartnerEmail>>(`/partner-emails?limit=1&depth=0&where[status][not_equals]=failed&where[sentAt][greater_than]=${since}`),
    api<EmailSignature>('/globals/email-signature?depth=0'),
    api<List<TeamMember>>('/team-members?limit=0&depth=0&sort=order&select[name]=true&select[role]=true'),
  ])
  const lastEmail = new Map<string, { subject: string; sentAt: string }>()
  for (const e of history.docs) if (!lastEmail.has(e.to)) lastEmail.set(e.to, e)

  return {
    partners: partners.docs,
    templates: templates.docs,
    projectTitles: projects.docs.map((p) => p.title).filter(Boolean),
    applications: applications.docs,
    lastEmail,
    sentToday: today.totalDocs,
    signature: cleanSignature(signature),
    team: team.docs,
  }
}

export type PartnerData = Awaited<ReturnType<typeof loadPartnerData>>
