'use client'

import { useEffect, useRef, useState } from 'react'
import type { Document, PartnerEmail } from '@/payload-types'
import { api, isActive, PARTNER_TYPES, type Partner } from '../partner-emails/api'
import { startPartnerEmail } from '../partner-emails/handoff'
import { formatDay, message, norm, NoticeLine, sameSite, SidePanel, type Notice } from './shared'

type Contact = NonNullable<Partner['contacts']>[number]
type Draft = Pick<Partner, 'name' | 'type' | 'country' | 'website' | 'oid' | 'pifDate' | 'notes' | 'active' | 'showOnWebsite' | 'doNotEmail'> & { contacts: Contact[] }

const MAX_PIF = 4 * 1024 * 1024 // Vercel refuses larger uploads
const relId = (v: Partner['pif']) => (v && typeof v === 'object' ? v.id : v)

function toDraft(p?: Partner): Draft {
  return {
    name: p?.name ?? '',
    type: p?.type ?? 'partner',
    country: p?.country ?? '',
    website: p?.website ?? '',
    oid: p?.oid ?? '',
    pifDate: p?.pifDate ?? null,
    notes: p?.notes ?? '',
    active: p?.active ?? true,
    showOnWebsite: p?.showOnWebsite ?? false,
    doNotEmail: p?.doNotEmail ?? false,
    contacts: p?.contacts ?? [],
  }
}

type Props = { partner?: Partner; onClose: () => void; onSaved: (id: number, text: string) => Promise<void> }

export function PartnerPanel({ partner, onClose, onSaved }: Props) {
  const [saved, setSaved] = useState(() => toDraft(partner))
  const [draft, setDraft] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [pif, setPif] = useState<Document | null>(null)
  const [history, setHistory] = useState<PartnerEmail[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const pifId = relId(partner?.pif)

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const change = (c: Partial<Draft>) => setDraft((d) => ({ ...d, ...c }))
  const setContact = (i: number, c: Partial<Contact>) =>
    change({ contacts: draft.contacts.map((x, j) => (i === j ? { ...x, ...c } : x)) })

  useEffect(() => {
    if (!pifId) return
    api<Document>(`/documents/${pifId}?depth=0`).then(setPif, () => setPif(null))
  }, [pifId])

  const emails = (partner?.contacts ?? []).map((c) => encodeURIComponent(norm(c.email))).join(',')
  useEffect(() => {
    if (!emails) return
    api<{ docs: PartnerEmail[] }>(`/partner-emails?limit=20&depth=0&sort=-sentAt&where[to][in]=${emails}`)
      .then((r) => setHistory(r.docs), () => setHistory(null))
  }, [emails])

  function close() {
    if (dirty && !confirm('Close without saving your changes?')) return
    onClose()
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      const { doc } = partner
        ? await api<{ doc: Partner }>(`/partners/${partner.id}?depth=0`, 'PATCH', draft)
        : await api<{ doc: Partner }>('/partners?depth=0', 'POST', draft)
      setSaved(toDraft(doc))
      setDraft(toDraft(doc))
      setNotice({ text: 'Saved.' })
      await onSaved(doc.id, `${doc.name} saved.`)
    } catch (err) {
      setNotice({ text: `Not saved. ${message(err)}`, failed: true })
    }
    setBusy(false)
  }

  /** Saved straight away, so the file can't be left behind by closing the panel. */
  async function uploadPif(file: File | undefined) {
    if (!file || !partner) return
    if (file.size > MAX_PIF) {
      setNotice({ text: 'This file is larger than 4 MB. Save a smaller version and try again.', failed: true })
      return
    }
    setBusy(true)
    setNotice({ text: 'Uploading the PIF…' })
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('_payload', JSON.stringify({ alt: `PIF of ${partner.name}` }))
      const res = await fetch('/api/documents', { method: 'POST', credentials: 'include', body: form })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.errors?.[0]?.message ?? `The server answered with error ${res.status}.`)
      const pifDate = new Date().toISOString()
      await api(`/partners/${partner.id}`, 'PATCH', { pif: json.doc.id, pifDate })
      change({ pifDate })
      setSaved((s) => ({ ...s, pifDate }))
      setNotice({ text: 'PIF saved.' })
      await onSaved(partner.id, `PIF of ${partner.name} saved.`)
    } catch (err) {
      setNotice({ text: `The PIF was not saved. ${message(err)}`, failed: true })
    }
    if (fileRef.current) fileRef.current.value = ''
    setBusy(false)
  }

  function email(askForPif: boolean) {
    if (dirty && !confirm('Leave without saving your changes?')) return
    startPartnerEmail({ partnerIds: [partner!.id], pif: askForPif })
  }
  const canEmail = Boolean(partner?.contacts?.length && isActive(partner) && !partner.doNotEmail)

  return (
    <SidePanel title={partner?.name ?? 'New partner'} onClose={close}>
      {partner && (
        <div className="pe-actions">
          <button type="button" className="pe-btn pe-btn--primary" disabled={!canEmail} onClick={() => email(false)}>Email</button>
          <button type="button" className="pe-btn" disabled={!canEmail} onClick={() => email(true)}>Ask for PIF</button>
          <a className="pe-btn" href={`/admin/collections/partners/${partner.id}`}>Logo and website text</a>
        </div>
      )}

      <form onSubmit={save}>
        <section>
          <h3>Organisation</h3>
          <label className="pe-field"><span>Name</span><input type="text" required value={draft.name} onChange={(e) => change({ name: e.target.value })} /></label>
          <div className="crm-pair">
            <label className="pe-field"><span>Type</span>
              <select value={draft.type} onChange={(e) => change({ type: e.target.value as Partner['type'] })}>
                {PARTNER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <label className="pe-field"><span>Country</span><input type="text" value={draft.country ?? ''} onChange={(e) => change({ country: e.target.value })} /></label>
            <label className="pe-field"><span>OID number</span><input type="text" value={draft.oid ?? ''} onChange={(e) => change({ oid: e.target.value })} /></label>
            <label className="pe-field"><span>Website</span><input type="text" value={draft.website ?? ''} onChange={(e) => change({ website: e.target.value })} /></label>
          </div>
        </section>

        <section>
          <h3>Contacts</h3>
          {draft.contacts.map((c, i) => (
            <div key={c.id ?? `new-${i}`} className="crm-contact">
              <div className="crm-pair">
                <label className="pe-field"><span>First name</span><input type="text" required value={c.firstName} onChange={(e) => setContact(i, { firstName: e.target.value })} /></label>
                <label className="pe-field"><span>Last name</span><input type="text" value={c.lastName ?? ''} onChange={(e) => setContact(i, { lastName: e.target.value })} /></label>
                <label className="pe-field"><span>Email</span><input type="email" required value={c.email} onChange={(e) => setContact(i, { email: e.target.value })} /></label>
                <label className="pe-field"><span>Role</span><input type="text" value={c.role ?? ''} onChange={(e) => setContact(i, { role: e.target.value })} /></label>
              </div>
              <div className="pe-actions">
                <button type="button" className="pe-btn pe-btn--small" onClick={() => change({ contacts: draft.contacts.filter((_, j) => j !== i) })}>Remove {c.firstName || 'contact'}</button>
              </div>
            </div>
          ))}
          <div className="pe-actions">
            <button type="button" className="pe-btn" onClick={() => change({ contacts: [...draft.contacts, { firstName: '', lastName: '', email: '', role: '' }] })}>Add contact</button>
          </div>
        </section>

        <section>
          <h3>PIF</h3>
          {partner ? (
            <>
              <p>{pifId ? <a href={pif?.url ? sameSite(pif.url) : undefined} target="_blank" rel="noreferrer">{pif?.filename ?? 'PIF file'}</a> : 'No PIF yet.'}</p>
              <div className="crm-pair">
                <label className="pe-field"><span>{pifId ? 'Replace with a newer PIF' : 'Upload the PIF'}</span>
                  <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,image/*" disabled={busy} onChange={(e) => uploadPif(e.target.files?.[0])} />
                </label>
                <label className="pe-field"><span>Received on</span>
                  <input type="date" value={draft.pifDate?.slice(0, 10) ?? ''} onChange={(e) => change({ pifDate: e.target.value ? `${e.target.value}T12:00:00.000Z` : null })} />
                </label>
              </div>
            </>
          ) : <p className="pe-muted">Save the partner first, then you can upload their PIF.</p>}
        </section>

        <section>
          <h3>Notes and settings</h3>
          <label className="pe-field"><span>Internal notes</span><textarea rows={4} value={draft.notes ?? ''} onChange={(e) => change({ notes: e.target.value })} /></label>
          <label className="crm-tick"><input type="checkbox" checked={isActive(draft)} onChange={(e) => change({ active: e.target.checked })} />Active partner</label>
          {!isActive(draft) && <p className="pe-muted">Not emailed and not shown on the website while inactive.</p>}
          <label className="crm-tick"><input type="checkbox" checked={Boolean(draft.showOnWebsite)} onChange={(e) => change({ showOnWebsite: e.target.checked })} />Show on the website</label>
          <label className="crm-tick"><input type="checkbox" checked={Boolean(draft.doNotEmail)} onChange={(e) => change({ doNotEmail: e.target.checked })} />Do not email</label>
        </section>

        {partner && history && (
          <section>
            <h3>Emails sent</h3>
            {history.length === 0 && <p className="pe-muted">None yet.</p>}
            <ul className="pe-list">
              {history.map((h) => (
                <li key={h.id} className="pe-row">
                  <a href={`/admin/collections/partner-emails/${h.id}`}>{h.subject}</a>
                  <span className="pe-muted pe-count">{h.status === 'sent' ? formatDay(h.sentAt) : 'Not sent'}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="crm-save">
          <button type="submit" className="pe-btn pe-btn--primary" disabled={busy || !dirty}>{busy ? 'Saving…' : partner ? 'Save changes' : 'Add partner'}</button>
          <NoticeLine notice={notice} />
        </div>
      </form>
    </SidePanel>
  )
}
