'use client'

import { useState } from 'react'
import { parseContactList, type ContactRow as ListRow } from '@/lib/partnerTemplate'
import { api, type PartnerApplication, type Partner } from './api'

type ContactRow = ListRow & { role?: string; website?: string }

const norm = (s: string) => s.trim().toLowerCase()

/** Adds contacts to an existing organisation with the same name, or creates it. */
export async function saveContacts(rows: ContactRow[], partners: Partner[]) {
  const knownEmails = new Set(partners.flatMap((p) => p.contacts ?? []).map((c) => norm(c.email)))
  const byOrg = new Map<string, ContactRow[]>()
  let skipped = 0
  for (const row of rows) {
    if (knownEmails.has(norm(row.email))) { skipped++; continue }
    knownEmails.add(norm(row.email))
    byOrg.set(norm(row.organisation), [...(byOrg.get(norm(row.organisation)) ?? []), row])
  }

  let added = 0
  const errors: string[] = []
  for (const [key, group] of byOrg) {
    const contacts = group.map(({ firstName, lastName, email, role }) => ({ firstName, lastName, email, role }))
    const country = group.find((r) => r.country)?.country
    const existing = partners.find((p) => norm(p.name) === key)
    try {
      if (existing) {
        await api(`/partners/${existing.id}`, 'PATCH', {
          contacts: [...(existing.contacts ?? []), ...contacts],
          ...(!existing.country && country ? { country } : {}),
        })
      } else {
        await api('/partners', 'POST', { name: group[0]!.organisation, type: 'partner', country, contacts, website: group.find((r) => r.website)?.website })
      }
      added += contacts.length
    } catch (err) {
      errors.push(`${group[0]!.organisation}: ${(err as Error).message}`)
    }
  }
  return { added, skipped, errors }
}

export function fromApplication(a: PartnerApplication): ContactRow {
  const [firstName = '', ...rest] = a.contactName.trim().split(/\s+/)
  return { organisation: a.orgName, firstName, lastName: rest.join(' '), email: a.email, country: a.country, role: a.contactRole ?? undefined, website: a.website ?? undefined }
}

type Props = { partners: Partner[]; applications: PartnerApplication[]; onAdded: () => Promise<void> }

export function AddPartners({ partners, applications, onAdded }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState('')

  const { rows, badLines } = parseContactList(text)
  const known = new Set(partners.flatMap((p) => p.contacts ?? []).map((c) => norm(c.email)))
  const newApplications = applications.filter((a) => a.status === 'approved' && !known.has(norm(a.email)))

  async function add(list: ContactRow[], clearText: boolean) {
    setBusy(true)
    const { added, skipped, errors } = await saveContacts(list, partners)
    setResult([
      `${added} added.`,
      skipped ? `${skipped} already in your partners.` : '',
      errors.length ? `Not saved: ${errors.join('; ')}` : '',
    ].filter(Boolean).join(' '))
    if (clearText && !errors.length) setText(badLines.join('\n'))
    await onAdded()
    setBusy(false)
  }

  return (
    <section className="pe-panel" aria-label="Add many partners">
      <h2>Add many partners</h2>
      {newApplications.length > 0 && (
        <p>
          {newApplications.length === 1
            ? '1 approved partner application is not in your partners yet. '
            : `${newApplications.length} approved partner applications are not in your partners yet. `}
          <button type="button" className="pe-btn" disabled={busy} onClick={() => add(newApplications.map(fromApplication), false)}>
            Add from applications
          </button>
        </p>
      )}
      <label className="pe-field">
        <span>Paste rows from a spreadsheet: organisation, first name, last name, email, country</span>
        <textarea
          rows={5}
          value={text}
          onChange={(e) => { setText(e.target.value); setResult('') }}
          placeholder="Youth Lab, Anna, Rossi, anna@example.org, Italy"
        />
      </label>
      {badLines.length > 0 && (
        <p className="pe-warn">
          {badLines.length === 1 ? 'This line needs' : 'These lines need'} an organisation, a first name and a valid email: {badLines.slice(0, 5).join(' / ')}
        </p>
      )}
      <div className="pe-actions">
        <button type="button" className="pe-btn pe-btn--primary" disabled={busy || !rows.length} onClick={() => add(rows, true)}>
          {busy ? 'Adding…' : rows.length === 1 ? 'Add 1 contact' : `Add ${rows.length || ''} contacts`}
        </button>
        <span role="status">{result}</span>
      </div>
    </section>
  )
}
