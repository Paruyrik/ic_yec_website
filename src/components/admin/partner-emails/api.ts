import { cleanSignature } from '@/lib/partnerTemplate'
import type { EmailSignature, Partner, PartnerApplication, PartnerEmail, PartnerEmailTemplate, Project } from '@/payload-types'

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

export const PARTNER_TYPES = [
  { value: 'partner', label: 'Partner' },
  { value: 'network', label: 'Network' },
  { value: 'funder', label: 'Funder' },
  { value: 'official-representative', label: 'Official representative' },
]

type List<T> = { docs: T[]; totalDocs: number }

const DAY = 24 * 60 * 60 * 1000

export async function loadPartnerData() {
  const since = encodeURIComponent(new Date(Date.now() - DAY).toISOString())
  const [partners, templates, projects, applications, history, today, signature] = await Promise.all([
    api<List<Partner>>('/partners?limit=0&depth=0&sort=name'),
    api<List<PartnerEmailTemplate>>('/partner-email-templates?limit=0&depth=0&sort=id'),
    api<List<Project>>('/projects?limit=0&depth=0&select[title]=true'),
    api<List<PartnerApplication>>('/partner-applications?limit=0&depth=0&sort=-createdAt&where[status][not_equals]=declined'),
    api<List<PartnerEmail>>('/partner-emails?limit=1000&depth=0&sort=-sentAt&where[status][equals]=sent&select[to]=true&select[subject]=true&select[sentAt]=true'),
    api<List<PartnerEmail>>(`/partner-emails?limit=1&depth=0&where[status][not_equals]=failed&where[sentAt][greater_than]=${since}`),
    api<EmailSignature>('/globals/email-signature?depth=0'),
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
  }
}

export type PartnerData = Awaited<ReturnType<typeof loadPartnerData>>
