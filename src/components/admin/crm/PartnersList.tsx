'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Column } from '@/lib/tableExport'
import { AddPartners, fromApplication, saveContacts } from '../partner-emails/AddPartners'
import { api, isActive, loadPartnerData, PARTNER_TYPES, type Partner, type PartnerApplication, type PartnerData } from '../partner-emails/api'
import { startPartnerEmail } from '../partner-emails/handoff'
import { PartnerPanel } from './PartnerPanel'
import {
  copyEmails, daysSince, exportRows, Filter, formatDay, message, Modal, norm, NoticeLine, plural, SortHeader,
  useFilters, useSelection, type Notice,
} from './shared'

const typeLabel = (v: string) => PARTNER_TYPES.find((t) => t.value === v)?.label ?? v

const NO_FILTERS = {
  q: '', active: '', type: '', country: '', pif: '', emailed: '', contact: '', website: '', email: '', sort: '', open: '',
}

const canEmail = (p: Partner) => Boolean(p.contacts?.length && isActive(p) && !p.doNotEmail)

type Row = Partner & { lastEmail?: { subject: string; sentAt: string } }

/** A PIF older than a year usually has to be asked for again. */
const pifIsOld = (p: Partner) => Boolean(p.pif && p.pifDate && daysSince(p.pifDate) > 365)

function matches(p: Row, f: typeof NO_FILTERS) {
  const contacts = p.contacts ?? []
  if (f.active && isActive(p) !== (f.active === 'yes')) return false
  if (f.type && p.type !== f.type) return false
  if (f.country && p.country !== f.country) return false
  if (f.pif === 'missing' && p.pif) return false
  if (f.pif === 'received' && !p.pif) return false
  if (f.pif === 'old' && !pifIsOld(p)) return false
  if (f.emailed === 'never' && p.lastEmail) return false
  if (f.emailed === '30' && !(p.lastEmail && daysSince(p.lastEmail.sentAt) <= 30)) return false
  if (f.emailed === 'not90' && p.lastEmail && daysSince(p.lastEmail.sentAt) <= 90) return false
  if (f.contact && (contacts.length > 0) !== (f.contact === 'yes')) return false
  if (f.website && Boolean(p.showOnWebsite) !== (f.website === 'yes')) return false
  if (f.email && Boolean(p.doNotEmail) !== (f.email === 'no')) return false
  const q = norm(f.q)
  if (!q) return true
  return [p.name, p.country, p.oid, p.website, p.notes, ...contacts.flatMap((c) => [`${c.firstName} ${c.lastName ?? ''}`, c.email, c.role])]
    .some((v) => v?.toLowerCase().includes(q))
}

const SORT_VALUE: Record<string, (p: Row) => string> = {
  name: (p) => p.name.toLowerCase(),
  active: (p) => (isActive(p) ? '0' : '1'),
  type: (p) => typeLabel(p.type),
  pif: (p) => (p.pif ? p.pifDate ?? '1' : ''),
  emailed: (p) => p.lastEmail?.sentAt ?? '',
}

const COLUMNS: Column<Row>[] = [
  { label: 'Organisation', width: 32, value: (p) => p.name },
  { label: 'Status', width: 12, value: (p) => (isActive(p) ? 'Active' : 'Not active') },
  { label: 'Type', value: (p) => typeLabel(p.type) },
  { label: 'Country', value: (p) => p.country },
  { label: 'OID', value: (p) => p.oid },
  { label: 'Contacts', width: 32, value: (p) => p.contacts?.map((c) => [`${c.firstName} ${c.lastName ?? ''}`.trim(), c.role].filter(Boolean).join(', ')).join('; ') },
  { label: 'Emails', width: 36, value: (p) => p.contacts?.map((c) => c.email).join('; ') },
  { label: 'Website', width: 28, value: (p) => p.website },
  { label: 'PIF', width: 12, value: (p) => (p.pif ? 'Received' : 'Missing') },
  { label: 'PIF received on', width: 16, value: (p) => (p.pifDate ? new Date(p.pifDate) : '') },
  { label: 'Last email', width: 14, value: (p) => (p.lastEmail ? new Date(p.lastEmail.sentAt) : '') },
  { label: 'Last email subject', width: 32, value: (p) => p.lastEmail?.subject },
  { label: 'On the website', width: 14, value: (p) => (p.showOnWebsite ? 'Yes' : 'No') },
  { label: 'Do not email', width: 14, value: (p) => (p.doNotEmail ? 'Yes' : 'No') },
  { label: 'Notes', width: 44, value: (p) => p.notes },
]

export function PartnersList() {
  const [data, setData] = useState<PartnerData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [filters, setFilters] = useFilters(NO_FILTERS)
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    try {
      setData(await loadPartnerData())
      setLoadError('')
    } catch (err) {
      setLoadError(message(err))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const rows: Row[] = useMemo(() => (data?.partners ?? []).map((p) => {
    const sent = (p.contacts ?? []).flatMap((c) => data?.lastEmail.get(norm(c.email)) ?? [])
    sent.sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    return { ...p, lastEmail: sent[0] }
  }), [data])

  const visible = useMemo(() => {
    const desc = filters.sort.startsWith('-')
    const value = SORT_VALUE[filters.sort.replace('-', '')] ?? SORT_VALUE.name!
    return rows
      .filter((p) => matches(p, filters))
      .sort((a, b) => value(a).localeCompare(value(b)) * (desc ? -1 : 1))
  }, [rows, filters])

  const selection = useSelection(visible.map((p) => p.id))
  const chosen = visible.filter((p) => selection.has(p.id))
  // With nothing ticked, exports and copying use everything the filters show
  const target = chosen.length ? chosen : visible

  const countries = [...new Set(rows.map((p) => p.country).filter(Boolean) as string[])].sort()
  const waiting = (data?.applications ?? []).filter((a) => a.status !== 'approved')
  const filtering = Object.entries(filters).some(([k, v]) => v && k !== 'sort' && k !== 'open')
  const opened = filters.open === 'new' ? null : rows.find((p) => String(p.id) === filters.open)

  async function run(work: () => Promise<string>) {
    setBusy(true)
    setNotice(null)
    try {
      setNotice({ text: await work() })
    } catch (err) {
      setNotice({ text: `Not saved. ${message(err)}`, failed: true })
    }
    await load()
    setBusy(false)
  }

  const ids = selection.selected.join(',')
  const setActive = (p: Row, active: boolean) =>
    run(async () => {
      await api(`/partners/${p.id}?depth=0`, 'PATCH', { active })
      return `${p.name} is now ${active ? 'active' : 'not active'}.`
    })
  const update = (change: Partial<Partner>, done: string) =>
    run(async () => {
      await api(`/partners?depth=0&where[id][in]=${ids}`, 'PATCH', change)
      return `${plural(chosen.length, 'partner')} ${done}.`
    })

  function email(partners: Row[], pif = false) {
    const usable = partners.filter((p) => canEmail(p))
    if (!usable.length) {
      setNotice({ text: 'Nobody to email: make the partner active, add a contact with an email address, or untick “Do not email”.', failed: true })
      return
    }
    startPartnerEmail({ partnerIds: usable.map((p) => p.id), pif })
  }

  async function answer(a: PartnerApplication, status: 'approved' | 'declined') {
    await run(async () => {
      if (status === 'approved') {
        const { errors } = await saveContacts([fromApplication(a)], data?.partners ?? [])
        if (errors.length) throw new Error(errors.join('; '))
      }
      await api(`/partner-applications/${a.id}`, 'PATCH', { status })
      return status === 'approved' ? `${a.orgName} is now in your partners.` : `${a.orgName} was declined.`
    })
  }

  if (!data) {
    return (
      <div className="pe crm-page">
        <h1>Partners</h1>
        {loadError
          ? <><p className="pe-error" role="alert">Your partners could not be loaded. {loadError}</p><button type="button" className="pe-btn" onClick={load}>Try again</button></>
          : <p>Loading…</p>}
      </div>
    )
  }

  return (
    <div className="pe crm-page">
      <header className="crm-head">
        <div>
          <h1>Partners</h1>
          <p>{plural(rows.length, 'organisation')}, {rows.filter(isActive).length} active, {rows.filter((p) => !p.pif).length} without a PIF</p>
        </div>
        <div className="pe-actions">
          <button type="button" className="pe-btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add many</button>
          <button type="button" className="pe-btn" onClick={() => setFilters({ open: 'new' })}>Add partner</button>
          <a className="pe-btn pe-btn--primary" href="/admin/partner-emails">Email partners</a>
        </div>
      </header>

      {adding && <AddPartners partners={data.partners} applications={data.applications} onAdded={load} />}

      {waiting.length > 0 && (
        <details className="pe-panel pe-add">
          <summary>{plural(waiting.length, 'organisation wants', 'organisations want')} to become a partner</summary>
          <p>Approving adds them to your partners. They are not emailed automatically.</p>
          <ul className="crm-waiting">
            {waiting.map((a) => (
              <li key={a.id}>
                <div>
                  <strong>{a.orgName}</strong>, {a.country}
                  <span className="pe-muted"> {a.contactName}, {a.email}</span>
                  <p className="crm-text">{a.message}</p>
                </div>
                <div className="pe-actions">
                  <button type="button" className="pe-btn pe-btn--primary" disabled={busy} onClick={() => answer(a, 'approved')}>Approve</button>
                  <button type="button" className="pe-btn" disabled={busy} onClick={() => answer(a, 'declined')}>Decline</button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="crm-filters">
        <label className="crm-filter crm-filter--wide">
          <span>Search</span>
          <input type="search" value={filters.q} placeholder="Name, contact, email, OID, notes" onChange={(e) => setFilters({ q: e.target.value })} />
        </label>
        <Filter label="Status" value={filters.active} onChange={(active) => setFilters({ active })} options={[
          { value: 'yes', label: 'Active' }, { value: 'no', label: 'Not active' },
        ]} />
        <Filter label="Type" value={filters.type} onChange={(type) => setFilters({ type })} options={PARTNER_TYPES} />
        <Filter label="Country" value={filters.country} onChange={(country) => setFilters({ country })} options={countries.map((c) => ({ value: c, label: c }))} />
        <Filter label="PIF" value={filters.pif} onChange={(pif) => setFilters({ pif })} options={[
          { value: 'missing', label: 'Missing' }, { value: 'received', label: 'Received' }, { value: 'old', label: 'Older than a year' },
        ]} />
        <Filter label="Last email" value={filters.emailed} onChange={(emailed) => setFilters({ emailed })} options={[
          { value: 'never', label: 'Never' }, { value: '30', label: 'In the last 30 days' }, { value: 'not90', label: 'Not in the last 90 days' },
        ]} />
        <Filter label="Contact person" value={filters.contact} onChange={(contact) => setFilters({ contact })} options={[
          { value: 'yes', label: 'Has a contact' }, { value: 'no', label: 'No contact yet' },
        ]} />
        <Filter label="Website" value={filters.website} onChange={(website) => setFilters({ website })} options={[
          { value: 'yes', label: 'Shown' }, { value: 'no', label: 'Not shown' },
        ]} />
        <Filter label="Emailing" value={filters.email} onChange={(email) => setFilters({ email })} options={[
          { value: 'yes', label: 'Allowed' }, { value: 'no', label: 'Do not email' },
        ]} />
      </div>

      <div className="crm-bar">
        <strong>{chosen.length ? `${chosen.length} selected` : `${visible.length} shown`}</strong>
        {chosen.length > 0 && (
          <>
            <button type="button" className="pe-btn pe-btn--small pe-btn--primary" onClick={() => email(chosen)}>Email</button>
            <button type="button" className="pe-btn pe-btn--small" onClick={() => email(chosen, true)}>Ask for PIF</button>
            <select
              className="crm-more"
              aria-label="Change the selected partners"
              value=""
              disabled={busy}
              onChange={(e) => {
                const v = e.target.value
                if (v === 'activate') void update({ active: true }, 'now active')
                if (v === 'deactivate') void update({ active: false }, 'now not active')
                if (v === 'show') void update({ showOnWebsite: true }, 'now shown on the website')
                if (v === 'hide') void update({ showOnWebsite: false }, 'removed from the website')
                if (v === 'mute') void update({ doNotEmail: true }, 'marked “Do not email”')
                if (v === 'unmute') void update({ doNotEmail: false }, 'can be emailed again')
                if (v === 'delete') setDeleting(true)
              }}
            >
              <option value="">Change…</option>
              <option value="activate">Make active</option>
              <option value="deactivate">Make not active</option>
              <option value="show">Show on the website</option>
              <option value="hide">Hide from the website</option>
              <option value="mute">Mark “Do not email”</option>
              <option value="unmute">Allow emails again</option>
              <option value="delete">Delete…</option>
            </select>
          </>
        )}
        <button type="button" className="pe-btn pe-btn--small" disabled={!target.length} onClick={() => exportRows('xlsx', 'partners', target, COLUMNS)}>Export Excel</button>
        <button type="button" className="pe-btn pe-btn--small" disabled={!target.length} onClick={() => exportRows('csv', 'partners', target, COLUMNS)}>Export CSV</button>
        <button type="button" className="pe-btn pe-btn--small" disabled={!target.length} onClick={async () => setNotice(await copyEmails(target.flatMap((p) => p.contacts ?? []).map((c) => c.email)))}>Copy emails</button>
        {chosen.length > 0 && <button type="button" className="pe-btn pe-btn--small crm-push" onClick={selection.clear}>Clear selection</button>}
        {!chosen.length && filtering && <button type="button" className="pe-btn pe-btn--small crm-push" onClick={() => setFilters({ ...NO_FILTERS, sort: filters.sort })}>Clear filters</button>}
      </div>
      <NoticeLine notice={loadError ? { text: `The list could not be refreshed. ${loadError}`, failed: true } : notice} />

      {visible.length === 0 ? (
        <p className="pe-empty">{rows.length ? 'No partner matches these filters.' : 'No partners yet. Use “Add partner”, or “Add many” to paste a list.'}</p>
      ) : (
        <div className="crm-scroll">
          <table className="crm-table">
            <thead>
              <tr>
                <th className="crm-check"><input type="checkbox" aria-label="Select everyone shown" checked={selection.all} onChange={selection.toggleAll} /></th>
                <SortHeader id="name" sort={filters.sort || 'name'} onSort={(sort) => setFilters({ sort })}>Organisation</SortHeader>
                <SortHeader id="active" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Status</SortHeader>
                <th>Contact</th>
                <SortHeader id="type" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Type</SortHeader>
                <SortHeader id="pif" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>PIF</SortHeader>
                <SortHeader id="emailed" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Last email</SortHeader>
                <th>Website</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const [first, ...more] = p.contacts ?? []
                return (
                  <tr key={p.id} data-selected={selection.has(p.id) ? '' : undefined} onClick={() => setFilters({ open: String(p.id) })}>
                    <td className="crm-check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Select ${p.name}`} checked={selection.has(p.id)} onChange={(e) => selection.toggle(p.id, (e.nativeEvent as MouseEvent).shiftKey)} />
                    </td>
                    <td><button type="button" className="crm-link">{p.name}</button><span className="pe-muted">{p.country}</span></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <select
                        className="crm-more"
                        aria-label={`Status of ${p.name}`}
                        value={isActive(p) ? 'yes' : 'no'}
                        disabled={busy}
                        onChange={(e) => void setActive(p, e.target.value === 'yes')}
                      >
                        <option value="yes">Active</option>
                        <option value="no">Not active</option>
                      </select>
                    </td>
                    <td>
                      {first ? <>{first.firstName} {first.lastName}<span className="pe-muted">{first.email}{more.length > 0 && ` and ${more.length} more`}</span></> : <span className="pe-warn">No contact yet</span>}
                      {p.doNotEmail && <span className="pe-muted">Do not email</span>}
                    </td>
                    <td>{typeLabel(p.type)}</td>
                    <td>
                      {p.pif ? <>PIF received{p.pifDate && <span className={pifIsOld(p) ? 'pe-warn' : 'pe-muted'}> {formatDay(p.pifDate)}</span>}</> : <span className="pe-warn">PIF missing</span>}
                    </td>
                    <td>{p.lastEmail ? <>{formatDay(p.lastEmail.sentAt)}<span className="pe-muted">{p.lastEmail.subject}</span></> : <span className="pe-muted">Not emailed yet</span>}</td>
                    <td>{p.showOnWebsite && isActive(p) ? 'Shown' : <span className="pe-muted">Not shown</span>}</td>
                    <td className="crm-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="pe-btn pe-btn--small" disabled={!canEmail(p)} onClick={() => email([p])}>Email</button>{' '}
                      {(!p.pif || pifIsOld(p)) && <button type="button" className="pe-btn pe-btn--small" disabled={!canEmail(p)} onClick={() => email([p], true)}>Ask for PIF</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {(filters.open === 'new' || opened) && (
        <PartnerPanel
          key={filters.open}
          partner={opened ?? undefined}
          onClose={() => setFilters({ open: '' })}
          onSaved={async (id, text) => { await load(); setFilters({ open: String(id) }); setNotice({ text }) }}
        />
      )}

      {deleting && (
        <Modal title={`Delete ${plural(chosen.length, 'partner')}?`} onClose={() => setDeleting(false)}>
          <p>{chosen.slice(0, 8).map((p) => p.name).join(', ')}{chosen.length > 8 && ` and ${chosen.length - 8} more`}</p>
          <p>Their contacts and notes are deleted too, and they disappear from your projects. This cannot be undone.</p>
          <div className="pe-actions">
            <button type="button" className="pe-btn" onClick={() => setDeleting(false)}>Cancel</button>
            <button
              type="button"
              className="pe-btn crm-danger"
              onClick={() => {
                setDeleting(false)
                void run(async () => {
                  await api(`/partners?depth=0&where[id][in]=${ids}`, 'DELETE')
                  selection.clear()
                  return `${plural(chosen.length, 'partner')} deleted.`
                })
              }}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
