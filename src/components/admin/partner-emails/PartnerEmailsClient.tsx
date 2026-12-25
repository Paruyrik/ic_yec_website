'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fillTemplate, findPlaceholders, hasUnfilled, PARTNER_PLACEHOLDERS, signatureHtml, type Signature } from '@/lib/partnerTemplate'
import { DAILY_LIMIT, MAX_ATTACHMENT_BYTES } from '@/lib/partnerEmailLimits'
import { api, loadPartnerData, type PartnerData } from './api'
import { SignatureEditor } from './SignatureEditor'
import { takePartnerEmailStart } from './handoff'
import './partner-emails.css'

type Recipient = {
  email: string
  partnerId: number
  doNotEmail: boolean
  type: string
  hasPif: boolean
  values: Record<(typeof PARTNER_PLACEHOLDERS)[number], string>
}
type Text = { subject: string; body: string }
type Result = { state: 'sending' | 'sent' | 'failed'; error?: string }
type Attachment = { name: string; base64: string }

const PLACEHOLDER_LABELS: Record<string, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  organisation: 'Organisation',
  country: 'Country',
  role: 'Role',
  senderName: 'Your name',
}

const TYPES = [
  { value: '', label: 'All types' },
  { value: 'partner', label: 'Partners' },
  { value: 'network', label: 'Networks' },
  { value: 'funder', label: 'Funders' },
  { value: 'official-representative', label: 'Official representatives' },
]

// Gmail slows down or blocks accounts that send in quick bursts.
const PAUSE_MS = 1000
const RECENT_MS = 24 * 60 * 60 * 1000
const SENDER_KEY = 'partner-emails-sender'

/** "projectName" becomes "Project name". */
function labelFor(name: string) {
  if (PLACEHOLDER_LABELS[name]) return PLACEHOLDER_LABELS[name]
  const words = name.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const people = (n: number) => (n === 1 ? '1 person' : `${n} people`)
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function toRecipients(partners: PartnerData['partners']): Recipient[] {
  const seen = new Set<string>()
  return partners.flatMap((p) =>
    (p.contacts ?? []).flatMap((c) => {
      const email = c.email.trim().toLowerCase()
      if (seen.has(email)) return []
      seen.add(email)
      return [{
        email,
        partnerId: p.id,
        doNotEmail: Boolean(p.doNotEmail),
        type: p.type,
        hasPif: Boolean(p.pif),
        values: {
          firstName: c.firstName,
          lastName: c.lastName ?? '',
          organisation: p.name,
          country: p.country ?? '',
          role: c.role ?? '',
        },
      }]
    }),
  )
}

function readFile(file: File): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, base64: String(reader.result).split(',')[1] ?? '' })
    reader.onerror = () => reject(new Error('The file could not be read.'))
    reader.readAsDataURL(file)
  })
}

export function PartnerEmailsClient({ userEmail }: { userEmail: string }) {
  const [data, setData] = useState<PartnerData | null>(null)
  const [loadError, setLoadError] = useState('')

  // Who
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [country, setCountry] = useState('')
  const [pif, setPif] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  // What
  const [text, setText] = useState<Text>({ subject: '', body: '' })
  const [shared, setShared] = useState<Record<string, string>>({})
  const [overrides, setOverrides] = useState<Record<string, Text>>({})
  const [attachment, setAttachment] = useState<Attachment | null>(null)
  const [fileError, setFileError] = useState('')
  // Unsaved signature changes; null while the saved one is shown
  const [signatureDraft, setSignatureDraft] = useState<Signature | null>(null)
  const [previewIndex, setPreviewIndex] = useState(0)
  const [editing, setEditing] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Sending. The campaign id stays the same for retries, so nobody is emailed twice.
  const [campaign, setCampaign] = useState(() => crypto.randomUUID())
  const [results, setResults] = useState<Record<string, Result>>({})
  const [sending, setSending] = useState(false)
  const stopRef = useRef(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [test, setTest] = useState<{ busy?: boolean; message?: string; failed?: boolean }>({})

  const load = useCallback(async () => {
    try {
      setData(await loadPartnerData())
      setLoadError('')
    } catch (err) {
      setLoadError((err as Error).message)
    }
  }, [])

  useEffect(() => {
    void load()
    const name = localStorage.getItem(SENDER_KEY)
    if (name) setShared((s) => ({ senderName: name, ...s }))
  }, [load])

  useEffect(() => {
    if (!sending) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [sending])

  const recipients = useMemo(() => toRecipients(data?.partners ?? []), [data])
  const countries = useMemo(
    () => [...new Set(recipients.map((r) => r.values.country).filter(Boolean))].sort(),
    [recipients],
  )

  const visible = recipients.filter((r) => {
    if (type && r.type !== type) return false
    if (country && r.values.country !== country) return false
    if (pif && r.hasPif !== (pif === 'yes')) return false
    const q = search.trim().toLowerCase()
    return !q || [r.email, ...Object.values(r.values)].some((v) => v.toLowerCase().includes(q))
  })
  const selectable = visible.filter((r) => !r.doNotEmail)
  const chosen = recipients.filter((r) => selected.has(r.email) && !r.doNotEmail)

  const placeholders = findPlaceholders(text.subject, text.body)
  const isPartnerField = (name: string) => (PARTNER_PLACEHOLDERS as readonly string[]).includes(name)
  const sharedFields = placeholders.filter((name) => !isPartnerField(name))

  function messageFor(r: Recipient): Text {
    const own = overrides[r.email]
    if (own) return own
    const values = { ...shared, ...r.values }
    return { subject: fillTemplate(text.subject, values), body: fillTemplate(text.body, values) }
  }
  const incomplete = (r: Recipient) => {
    const m = messageFor(r)
    return !m.subject.trim() || !m.body.trim() || hasUnfilled(m.subject) || hasUnfilled(m.body)
  }

  const waiting = chosen.filter((r) => results[r.email]?.state !== 'sent')
  const blocked = waiting.filter(incomplete)
  const sentCount = Object.values(results).filter((r) => r.state === 'sent').length
  const failed = chosen.filter((r) => results[r.email]?.state === 'failed')
  const started = Object.keys(results).length > 0
  const left = Math.max(0, DAILY_LIMIT - (data?.sentToday ?? 0))
  const recentlyEmailed = waiting.filter((r) => {
    const last = data?.lastEmail.get(r.email)
    return last && Date.now() - new Date(last.sentAt).getTime() < RECENT_MS
  })

  const signature = signatureDraft ?? data?.signature
  const unsavedSignature = signatureDraft !== null && JSON.stringify(signatureDraft) !== JSON.stringify(data?.signature)

  const index = Math.min(previewIndex, Math.max(0, chosen.length - 1))
  const current = chosen[index]
  const preview = current ? messageFor(current) : null

  // Coming from the Partners screen, with people already picked there
  useEffect(() => {
    if (!data) return
    const start = takePartnerEmailStart()
    if (!start) return
    setSelected(new Set(recipients.filter((r) => start.partnerIds.includes(r.partnerId) && !r.doNotEmail).map((r) => r.email)))
    const template = start.pif && data.templates.find((t) => /\bpif\b/i.test(t.name))
    if (template) setText({ subject: template.subject, body: template.body })
  }, [data, recipients])

  function toggle(email: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (!next.delete(email)) next.add(email)
      return next
    })
  }
  const allChosen = selectable.length > 0 && selectable.every((r) => selected.has(r.email))
  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev)
      for (const r of selectable) allChosen ? next.delete(r.email) : next.add(r.email)
      return next
    })
  }

  function pickTemplate(id: string) {
    const t = data?.templates.find((x) => String(x.id) === id)
    if (!t) return
    const hasText = text.subject || text.body || Object.keys(overrides).length
    const untouched = data?.templates.some((x) => x.subject === text.subject && x.body === text.body)
    if (hasText && (!untouched || Object.keys(overrides).length) && !confirm('Replace the text you have written?')) return
    setText({ subject: t.subject, body: t.body })
    setOverrides({})
    setEditing(false)
  }

  function insert(name: string) {
    const el = bodyRef.current
    if (!el) return
    const token = `{{${name}}}`
    const at = el.selectionStart
    setText((t) => ({ ...t, body: t.body.slice(0, at) + token + t.body.slice(el.selectionEnd) }))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(at + token.length, at + token.length)
    })
  }

  function setSharedValue(name: string, value: string) {
    setShared((s) => ({ ...s, [name]: value }))
    if (name === 'senderName') localStorage.setItem(SENDER_KEY, value)
  }

  async function pickFile(file: File | undefined) {
    setFileError('')
    setAttachment(null)
    if (!file) return
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFileError('This file is larger than 3 MB. Use a smaller one, or put a link in the message.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    try {
      setAttachment(await readFile(file))
    } catch (err) {
      setFileError((err as Error).message)
    }
  }

  async function sendTest() {
    if (!preview) return
    setTest({ busy: true })
    try {
      await api('/partner-emails/test', 'POST', { ...preview, attachment })
      setTest({ message: `Test sent to ${userEmail}.` })
    } catch (err) {
      setTest({ message: `The test was not sent. ${(err as Error).message}`, failed: true })
    }
  }

  async function sendAll() {
    dialogRef.current?.close()
    setEditing(false)
    stopRef.current = false
    setSending(true)
    const queue = waiting
    for (const [i, r] of queue.entries()) {
      if (stopRef.current) break
      setResults((all) => ({ ...all, [r.email]: { state: 'sending' } }))
      let result: Result = { state: 'sent' }
      try {
        await api('/partner-emails/send', 'POST', {
          campaign, partnerId: r.partnerId, email: r.email, ...messageFor(r), attachment,
        })
      } catch (err) {
        result = { state: 'failed', error: (err as Error).message }
      }
      setResults((all) => ({ ...all, [r.email]: result }))
      if (i < queue.length - 1) await new Promise((done) => setTimeout(done, PAUSE_MS))
    }
    setSending(false)
    await load()
  }

  function startNew() {
    setCampaign(crypto.randomUUID())
    setResults({})
    setOverrides({})
    setSelected(new Set())
    setText({ subject: '', body: '' })
    setAttachment(null)
    if (fileRef.current) fileRef.current.value = ''
    setTest({})
  }

  if (loadError && !data) {
    return (
      <div className="pe">
        <h1>Email partners</h1>
        <p className="pe-error" role="alert">Your partners could not be loaded. {loadError}</p>
        <button type="button" className="pe-btn" onClick={load}>Try again</button>
      </div>
    )
  }
  if (!data || !signature) return <div className="pe"><h1>Email partners</h1><p>Loading…</p></div>

  return (
    <div className="pe">
      <header className="pe-header">
        <h1>Email partners</h1>
        <p>Write once. Everyone gets their own email, addressed to them by name.</p>
      </header>


      <div className="pe-columns">
        <section className="pe-panel" aria-labelledby="pe-who">
          <h2 id="pe-who">Who gets it</h2>
          <div className="pe-filters">
            <input type="search" aria-label="Search contacts" placeholder="Search name, organisation, email" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select aria-label="PIF" value={pif} onChange={(e) => setPif(e.target.value)}>
              <option value="">PIF: any</option>
              <option value="no">No PIF yet</option>
              <option value="yes">PIF received</option>
            </select>
          </div>

          {recipients.length === 0 ? (
            <p className="pe-empty">No contacts yet. Add them in <a href="/admin/collections/partners">Partners</a>.</p>
          ) : (
            <>
              <label className="pe-row pe-row--all">
                <input type="checkbox" checked={allChosen} disabled={sending || !selectable.length} onChange={toggleAll} />
                <span>Select all {selectable.length} shown</span>
                <span className="pe-count">{chosen.length} selected</span>
              </label>
              <ul className="pe-list">
                {visible.map((r) => {
                  const last = data.lastEmail.get(r.email)
                  const result = results[r.email]
                  return (
                    <li key={r.email} className="pe-row">
                      <input
                        type="checkbox"
                        id={`pe-${r.email}`}
                        checked={selected.has(r.email) && !r.doNotEmail}
                        disabled={sending || r.doNotEmail}
                        onChange={() => toggle(r.email)}
                      />
                      <label htmlFor={`pe-${r.email}`}>
                        <strong>{r.values.firstName} {r.values.lastName}</strong>
                        <span>{r.values.organisation}{r.values.country && `, ${r.values.country}`}</span>
                        <span className="pe-muted">{r.email}</span>
                        {r.doNotEmail && <span className="pe-muted">Marked “Do not email”</span>}
                        {!result && last && <span className="pe-muted">Last email {day(last.sentAt)}: {last.subject}</span>}
                        {result?.state === 'sending' && <span>Sending…</span>}
                        {result?.state === 'sent' && <span className="pe-ok">Sent</span>}
                        {result?.state === 'failed' && <span className="pe-error">Not sent. {result.error}</span>}
                      </label>
                      <a href={`/admin/collections/partners?f-open=${r.partnerId}`} aria-label={`Open ${r.values.organisation}`}>Open</a>
                    </li>
                  )
                })}
                {visible.length === 0 && <li className="pe-empty">Nobody matches these filters.</li>}
              </ul>
            </>
          )}
        </section>

        <section className="pe-panel" aria-labelledby="pe-what">
          <h2 id="pe-what">What it says</h2>
          <fieldset disabled={sending}>
            <label className="pe-field">
              <span>Start from a template</span>
              <select value="" onChange={(e) => pickTemplate(e.target.value)}>
                <option value="">Choose…</option>
                {data.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <a className="pe-small" href="/admin/collections/partner-email-templates">Edit templates</a>

            <label className="pe-field">
              <span>Subject</span>
              <input type="text" value={text.subject} onChange={(e) => setText({ ...text, subject: e.target.value })} />
            </label>
            <label className="pe-field">
              <span>Message</span>
              <textarea ref={bodyRef} rows={14} value={text.body} onChange={(e) => setText({ ...text, body: e.target.value })} />
            </label>
            <div className="pe-tokens">
              <span>Insert</span>
              {PARTNER_PLACEHOLDERS.map((name) => (
                <button key={name} type="button" className="pe-btn pe-btn--small" onClick={() => insert(name)}>{labelFor(name)}</button>
              ))}
            </div>

            {sharedFields.length > 0 && (
              <div className="pe-shared">
                <h3>Same for everyone</h3>
                {sharedFields.map((name) => (
                  <label key={name} className="pe-field">
                    <span>{labelFor(name)}</span>
                    <input
                      type="text"
                      list={name === 'project' ? 'pe-projects' : undefined}
                      value={shared[name] ?? ''}
                      onChange={(e) => setSharedValue(name, e.target.value)}
                    />
                  </label>
                ))}
                <datalist id="pe-projects">{data.projectTitles.map((t) => <option key={t} value={t} />)}</datalist>
              </div>
            )}

            <label className="pe-field">
              <span>Attachment (optional, up to 3 MB)</span>
              <input ref={fileRef} type="file" onChange={(e) => pickFile(e.target.files?.[0])} />
            </label>
            {fileError && <p className="pe-error" role="alert">{fileError}</p>}
          </fieldset>
        </section>
      </div>

      <SignatureEditor
        saved={data.signature}
        draft={signature}
        disabled={sending}
        onChange={(next) => setSignatureDraft(next === data.signature ? null : next)}
        onSaved={(next) => {
          setData((d) => d && { ...d, signature: next })
          setSignatureDraft(null)
        }}
      />

      <section className="pe-panel" aria-labelledby="pe-check">
        <h2 id="pe-check">Check and send</h2>
        {!current || !preview ? (
          <p className="pe-empty">Select at least one person to see their email.</p>
        ) : (
          <>
            <div className="pe-pager">
              <button type="button" className="pe-btn pe-btn--small" disabled={index === 0} onClick={() => { setPreviewIndex(index - 1); setEditing(false) }}>Previous</button>
              <span>{index + 1} of {chosen.length}: <strong>{current.values.firstName} {current.values.lastName}</strong> ({current.email})</span>
              <button type="button" className="pe-btn pe-btn--small" disabled={index >= chosen.length - 1} onClick={() => { setPreviewIndex(index + 1); setEditing(false) }}>Next</button>
            </div>

            {editing ? (
              <div className="pe-letter">
                <label className="pe-field">
                  <span>Subject for {current.values.firstName}</span>
                  <input type="text" value={preview.subject} onChange={(e) => setOverrides({ ...overrides, [current.email]: { ...preview, subject: e.target.value } })} />
                </label>
                <label className="pe-field">
                  <span>Message for {current.values.firstName}</span>
                  <textarea rows={14} value={preview.body} onChange={(e) => setOverrides({ ...overrides, [current.email]: { ...preview, body: e.target.value } })} />
                </label>
              </div>
            ) : (
              <div className="pe-letter">
                <p className="pe-letter__subject">{preview.subject || 'No subject yet'}</p>
                <div className="pe-letter__body">{preview.body || 'No message yet'}</div>
                <div className="pe-letter__signature" dangerouslySetInnerHTML={{ __html: signatureHtml(signature, '/email/ic-yec-logo.gif') }} />
                {attachment && <p className="pe-muted">Attached: {attachment.name}</p>}
              </div>
            )}
            <div className="pe-actions">
              <button type="button" className="pe-btn" disabled={sending || results[current.email]?.state === 'sent'} onClick={() => setEditing(!editing)}>
                {editing ? 'Done' : `Change only ${current.values.firstName}’s email`}
              </button>
              {overrides[current.email] && !sending && results[current.email]?.state !== 'sent' && (
                <button
                  type="button"
                  className="pe-btn"
                  onClick={() => {
                    const { [current.email]: _dropped, ...rest } = overrides
                    setOverrides(rest)
                    setEditing(false)
                  }}
                >
                  Back to the common text
                </button>
              )}
            </div>

            {blocked.length > 0 && (
              <p className="pe-warn">
                {people(blocked.length)} cannot be emailed yet, because something is empty or still shows as {'{{…}}'}: {blocked.slice(0, 5).map((r) => `${r.values.firstName} (${r.values.organisation})`).join(', ')}{blocked.length > 5 && ` and ${blocked.length - 5} more`}.
              </p>
            )}
            {unsavedSignature && <p className="pe-warn">Save or undo your signature changes before sending.</p>}
            {waiting.length > left && (
              <p className="pe-warn">You can send {left} more partner emails in the next 24 hours. Gmail limits how many go out per day.</p>
            )}

            <div className="pe-actions pe-send">
              <button type="button" className="pe-btn" disabled={sending || test.busy || unsavedSignature || !preview.subject || !preview.body} onClick={sendTest}>
                {test.busy ? 'Sending the test…' : 'Send this one to me as a test'}
              </button>
              {sending ? (
                <button type="button" className="pe-btn" onClick={() => { stopRef.current = true }}>Stop</button>
              ) : waiting.length > 0 ? (
                <button type="button" className="pe-btn pe-btn--primary" disabled={unsavedSignature || blocked.length > 0 || waiting.length > left} onClick={() => dialogRef.current?.showModal()}>
                  {failed.length > 0 && failed.length === waiting.length ? `Try again for ${people(waiting.length)}` : `Send to ${people(waiting.length)}`}
                </button>
              ) : null}
              {started && !sending && <button type="button" className="pe-btn" onClick={startNew}>Start a new email</button>}
            </div>
            {test.message && <p className={test.failed ? 'pe-error' : 'pe-ok'} role="status">{test.message}</p>}
          </>
        )}
        {started && (
          <p role="status">
            {sending && 'Sending. Keep this page open. '}
            {sentCount} sent{failed.length > 0 && `, ${failed.length} not sent`}.
            {!sending && <> <a href="/admin/collections/partner-emails">See sent emails</a></>}
          </p>
        )}
      </section>

      <dialog ref={dialogRef} className="pe-dialog" aria-labelledby="pe-dialog-title">
        <h2 id="pe-dialog-title">Send to {people(waiting.length)}?</h2>
        <p>Each person gets a separate email from the IC-YEC address. This cannot be undone.</p>
        {recentlyEmailed.length > 0 && (
          <p className="pe-warn">{people(recentlyEmailed.length)} already got a partner email in the last 24 hours.</p>
        )}
        <div className="pe-actions">
          <button type="button" className="pe-btn" onClick={() => dialogRef.current?.close()}>Cancel</button>
          <button type="button" className="pe-btn pe-btn--primary" onClick={sendAll}>Send</button>
        </div>
      </dialog>
    </div>
  )
}
