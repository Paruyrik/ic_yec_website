'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Document, OpenCall, Registration } from '@/payload-types'
import { useFavourites } from '@/hooks/useFavourites'
import type { Column } from '@/lib/tableExport'
import { api } from '../partner-emails/api'
import { ApplicantPanel } from './ApplicantPanel'
import { DecisionModal, type Decision } from './DecisionModal'
import {
  copyEmails, exportRows, Filter, formatDay, message, norm, NoticeLine, plural, sameSite, SortHeader, useFilters, useSelection,
  type Notice,
} from './shared'

export type Status = NonNullable<Registration['status']>
export type Applicant = Omit<Registration, 'openCall' | 'cv' | 'status'> & {
  status: Status
  callId: number | null
  callTitle: string
  cv: Pick<Document, 'id' | 'url' | 'filename' | 'mimeType'> | null
  age: number | null
}

const STATUSES: { value: Status; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview', label: 'Interview' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
]
export const statusLabel = (s: Status) => STATUSES.find((x) => x.value === s)?.label ?? s

const NO_FILTERS = {
  q: '', status: '', call: '', country: '', cv: '', starred: '', ageFrom: '', ageTo: '', from: '', to: '', sort: '', open: '',
}

function ageOf(iso: string) {
  const born = new Date(iso)
  const now = new Date()
  const hadBirthday = now.getMonth() > born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate())
  return now.getFullYear() - born.getFullYear() - (hadBirthday ? 0 : 1)
}

function toApplicant(r: Registration): Applicant {
  const call = r.openCall && typeof r.openCall === 'object' ? r.openCall : null
  const age = r.dateOfBirth ? ageOf(r.dateOfBirth) : NaN
  return {
    ...r,
    status: r.status ?? 'pending',
    callId: call?.id ?? null,
    callTitle: call?.title ?? 'Deleted open call',
    cv: r.cv && typeof r.cv === 'object' ? { ...r.cv, url: r.cv.url ? sameSite(r.cv.url) : null } : null,
    age: Number.isFinite(age) ? age : null,
  }
}

async function loadApplicants() {
  const only = 'populate[open-calls][title]=true&populate[documents][filename]=true&populate[documents][url]=true&populate[documents][mimeType]=true'
  const [regs, calls] = await Promise.all([
    api<{ docs: Registration[] }>(`/registrations?limit=0&depth=1&sort=-createdAt&${only}`),
    api<{ docs: OpenCall[] }>('/open-calls?limit=0&depth=0&sort=-createdAt&select[title]=true'),
  ])
  return { applicants: regs.docs.map(toApplicant), calls: calls.docs }
}

/** Local calendar day, to compare with what a date box holds. */
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-CA')

function matches(a: Applicant, f: typeof NO_FILTERS, isFav: (id: number) => boolean) {
  if (f.call && String(a.callId) !== f.call) return false
  if (f.country && a.country !== f.country) return false
  if (f.cv && Boolean(a.cv) !== (f.cv === 'yes')) return false
  if (f.starred && !isFav(a.id)) return false
  if (f.ageFrom && !(a.age !== null && a.age >= Number(f.ageFrom))) return false
  if (f.ageTo && !(a.age !== null && a.age <= Number(f.ageTo))) return false
  if (f.from && dayOf(a.createdAt) < f.from) return false
  if (f.to && dayOf(a.createdAt) > f.to) return false
  const q = norm(f.q)
  return !q || [a.applicantName, a.email, a.phone, a.country, a.notes, a.motivationLetter].some((v) => v?.toLowerCase().includes(q))
}

const COMPARE: Record<string, (a: Applicant, b: Applicant) => number> = {
  name: (a, b) => a.applicantName.localeCompare(b.applicantName),
  call: (a, b) => a.callTitle.localeCompare(b.callTitle),
  country: (a, b) => a.country.localeCompare(b.country),
  age: (a, b) => (a.age ?? 999) - (b.age ?? 999),
  sent: (a, b) => a.createdAt.localeCompare(b.createdAt),
}

const COLUMNS: Column<Applicant>[] = [
  { label: 'Name', width: 26, value: (a) => a.applicantName },
  { label: 'Status', width: 14, value: (a) => statusLabel(a.status) },
  { label: 'Open call', width: 34, value: (a) => a.callTitle },
  { label: 'Email', width: 30, value: (a) => a.email },
  { label: 'Phone', value: (a) => a.phone },
  { label: 'Country', value: (a) => a.country },
  { label: 'Age', width: 8, value: (a) => a.age },
  { label: 'Date of birth', width: 14, value: (a) => (a.dateOfBirth ? new Date(a.dateOfBirth) : '') },
  { label: 'Applied on', width: 14, value: (a) => new Date(a.createdAt) },
  { label: 'CV', width: 28, value: (a) => a.cv?.filename },
  { label: 'Motivation', width: 60, value: (a) => a.motivationLetter },
  { label: 'Internal notes', width: 40, value: (a) => a.notes },
]

/** The questions of each open call get their own columns after the fixed ones. */
function columnsFor(rows: Applicant[]): Column<Applicant>[] {
  const questions = [...new Set(rows.flatMap((a) => a.answers ?? []).map((x) => x.fieldLabel).filter(Boolean) as string[])]
  return [
    ...COLUMNS,
    ...questions.map((label) => ({
      label,
      width: 30,
      value: (a: Applicant) => a.answers?.filter((x) => x.fieldLabel === label).map((x) => x.value).filter(Boolean).join('; '),
    })),
  ]
}

export function ApplicantsList() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadApplicants>> | null>(null)
  const [loadError, setLoadError] = useState('')
  const [filters, setFilters] = useFilters(NO_FILTERS)
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)
  const [deciding, setDeciding] = useState<{ decision: Decision; applicants: Applicant[] } | null>(null)
  const { toggle: toggleFav, isFav } = useFavourites()

  const load = useCallback(async () => {
    try {
      setData(await loadApplicants())
      setLoadError('')
    } catch (err) {
      setLoadError(message(err))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  // Everything but the status, so each status tab can show its own count
  const matching = useMemo(
    () => (data?.applicants ?? []).filter((a) => matches(a, filters, isFav)),
    [data, filters, isFav],
  )
  const visible = useMemo(() => {
    const sort = filters.sort || '-sent'
    const compare = COMPARE[sort.replace('-', '')] ?? COMPARE.sent!
    return matching
      .filter((a) => !filters.status || a.status === filters.status)
      .sort((a, b) => compare(a, b) * (sort.startsWith('-') ? -1 : 1))
  }, [matching, filters.status, filters.sort])

  const selection = useSelection(visible.map((a) => a.id))
  const chosen = visible.filter((a) => selection.has(a.id))
  const target = chosen.length ? chosen : visible
  const withCv = target.filter((a) => a.cv)

  const countries = [...new Set((data?.applicants ?? []).map((a) => a.country))].sort()
  const filtering = Object.entries(filters).some(([k, v]) => v && k !== 'sort' && k !== 'open')
  const opened = data?.applicants.find((a) => String(a.id) === filters.open)
  const position = visible.findIndex((a) => a.id === opened?.id)

  /** These statuses are internal: the applicant is not told. */
  async function move(applicants: Applicant[], status: 'pending' | 'reviewing' | 'shortlisted') {
    const decided = applicants.filter((a) => a.status === 'accepted' || a.status === 'rejected')
    if (decided.length && !confirm(`${plural(decided.length, 'applicant')} already accepted or rejected. Move back to ${statusLabel(status)}?`)) return
    setBusy(true)
    try {
      await api(`/registrations?depth=0&where[id][in]=${applicants.map((a) => a.id).join(',')}`, 'PATCH', { status })
      setNotice({ text: `${plural(applicants.length, 'applicant')} moved to ${statusLabel(status)}. No email was sent.` })
      selection.clear()
    } catch (err) {
      setNotice({ text: `Not saved. ${message(err)}`, failed: true })
    }
    await load()
    setBusy(false)
  }

  if (!data) {
    return (
      <div className="pe crm-page">
        <h1>Applicants</h1>
        {loadError
          ? <><p className="pe-error" role="alert">The applicants could not be loaded. {loadError}</p><button type="button" className="pe-btn" onClick={load}>Try again</button></>
          : <p>Loading…</p>}
      </div>
    )
  }

  return (
    <div className="pe crm-page">
      <header className="crm-head">
        <div>
          <h1>Applicants</h1>
          <p>{plural(data.applicants.length, 'application')}, {data.applicants.filter((a) => a.status === 'pending').length} not looked at yet</p>
        </div>
        <div className="pe-actions">
          <a className="pe-btn" href="/admin/collections/open-calls">Open calls</a>
          <a className="pe-btn" href="/admin/collections/registrations/create">Add applicant</a>
        </div>
      </header>

      <div className="crm-tabs" role="group" aria-label="Status">
        {[{ value: '', label: 'All' }, ...STATUSES].map((s) => (
          <button key={s.value} type="button" aria-pressed={filters.status === s.value} onClick={() => setFilters({ status: s.value })}>
            {s.label}<b>{s.value ? matching.filter((a) => a.status === s.value).length : matching.length}</b>
          </button>
        ))}
      </div>

      <div className="crm-filters">
        <label className="crm-filter crm-filter--wide">
          <span>Search</span>
          <input type="search" value={filters.q} placeholder="Name, email, phone, motivation, notes" onChange={(e) => setFilters({ q: e.target.value })} />
        </label>
        <Filter label="Open call" value={filters.call} onChange={(call) => setFilters({ call })} options={data.calls.map((c) => ({ value: String(c.id), label: c.title }))} />
        <Filter label="Country" value={filters.country} onChange={(country) => setFilters({ country })} options={countries.map((c) => ({ value: c, label: c }))} />
        <Filter label="CV" value={filters.cv} onChange={(cv) => setFilters({ cv })} options={[{ value: 'yes', label: 'Has a CV' }, { value: 'no', label: 'No CV' }]} />
        <Filter label="Starred" value={filters.starred} onChange={(starred) => setFilters({ starred })} options={[{ value: 'yes', label: 'Starred by me' }]} />
        <label className="crm-filter"><span>Age from</span><input type="number" min={0} max={120} value={filters.ageFrom} data-on={filters.ageFrom ? '' : undefined} onChange={(e) => setFilters({ ageFrom: e.target.value })} /></label>
        <label className="crm-filter"><span>Age to</span><input type="number" min={0} max={120} value={filters.ageTo} data-on={filters.ageTo ? '' : undefined} onChange={(e) => setFilters({ ageTo: e.target.value })} /></label>
        <label className="crm-filter"><span>Applied from</span><input type="date" value={filters.from} data-on={filters.from ? '' : undefined} onChange={(e) => setFilters({ from: e.target.value })} /></label>
        <label className="crm-filter"><span>Applied until</span><input type="date" value={filters.to} data-on={filters.to ? '' : undefined} onChange={(e) => setFilters({ to: e.target.value })} /></label>
      </div>

      <div className="crm-bar">
        <strong>{chosen.length ? `${chosen.length} selected` : `${visible.length} shown`}</strong>
        {chosen.length > 0 && (
          <>
            <button type="button" className="pe-btn pe-btn--small pe-btn--primary" disabled={busy} onClick={() => setDeciding({ decision: 'accepted', applicants: chosen })}>Accept</button>
            <button type="button" className="pe-btn pe-btn--small" disabled={busy} onClick={() => setDeciding({ decision: 'rejected', applicants: chosen })}>Reject</button>
            <button type="button" className="pe-btn pe-btn--small" disabled={busy} onClick={() => move(chosen, 'shortlisted')}>Shortlist</button>
            <button type="button" className="pe-btn pe-btn--small" disabled={busy} onClick={() => move(chosen, 'reviewing')}>Mark as reviewing</button>
          </>
        )}
        <button type="button" className="pe-btn pe-btn--small" disabled={!target.length} onClick={() => exportRows('xlsx', 'applicants', target, columnsFor(target))}>Export Excel</button>
        <button type="button" className="pe-btn pe-btn--small" disabled={!target.length} onClick={() => exportRows('csv', 'applicants', target, columnsFor(target))}>Export CSV</button>
        {withCv.length > 0 && (
          <a className="pe-btn pe-btn--small" href={`/api/export-registrations?ids=${withCv.map((a) => a.id).join(',')}`} download>Download {plural(withCv.length, 'CV')}</a>
        )}
        <button type="button" className="pe-btn pe-btn--small" disabled={!target.length} onClick={async () => setNotice(await copyEmails(target.map((a) => a.email)))}>Copy emails</button>
        {chosen.length > 0 && <button type="button" className="pe-btn pe-btn--small crm-push" onClick={selection.clear}>Clear selection</button>}
        {!chosen.length && filtering && <button type="button" className="pe-btn pe-btn--small crm-push" onClick={() => setFilters({ ...NO_FILTERS, sort: filters.sort })}>Clear filters</button>}
      </div>
      <NoticeLine notice={loadError ? { text: `The list could not be refreshed. ${loadError}`, failed: true } : notice} />

      {visible.length === 0 ? (
        <p className="pe-empty">{data.applicants.length ? 'No applicant matches these filters.' : 'No applications yet. They appear here when someone applies to an open call.'}</p>
      ) : (
        <div className="crm-scroll">
          <table className="crm-table">
            <thead>
              <tr>
                <th className="crm-check"><input type="checkbox" aria-label="Select everyone shown" checked={selection.all} onChange={selection.toggleAll} /></th>
                <SortHeader id="name" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Applicant</SortHeader>
                <SortHeader id="call" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Open call</SortHeader>
                <SortHeader id="country" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Country</SortHeader>
                <SortHeader id="age" sort={filters.sort} onSort={(sort) => setFilters({ sort })}>Age</SortHeader>
                <th>Status</th>
                <SortHeader id="sent" sort={filters.sort || '-sent'} onSort={(sort) => setFilters({ sort })}>Applied</SortHeader>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.id} data-selected={selection.has(a.id) ? '' : undefined} onClick={() => setFilters({ open: String(a.id) })}>
                  <td className="crm-check" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Select ${a.applicantName}`} checked={selection.has(a.id)} onChange={(e) => selection.toggle(a.id, (e.nativeEvent as MouseEvent).shiftKey)} />
                  </td>
                  <td><button type="button" className="crm-link">{a.applicantName}</button><span className="pe-muted">{a.email}</span></td>
                  <td>{a.callTitle}</td>
                  <td>{a.country}</td>
                  <td>{a.age}</td>
                  <td><span className="crm-status" data-status={a.status}>{statusLabel(a.status)}</span></td>
                  <td>{formatDay(a.createdAt)}</td>
                  <td className="crm-actions" onClick={(e) => e.stopPropagation()}>
                    {a.cv?.url && <a className="pe-btn pe-btn--small" href={a.cv.url} target="_blank" rel="noreferrer">CV</a>}{' '}
                    <button type="button" className="crm-star" aria-label={`Star ${a.applicantName}`} aria-pressed={isFav(a.id)} onClick={() => toggleFav(a.id)}>{isFav(a.id) ? '★' : '☆'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {opened && (
        <ApplicantPanel
          key={opened.id}
          applicant={opened}
          position={position >= 0 ? `${position + 1} of ${visible.length}` : ''}
          previous={position > 0 ? () => setFilters({ open: String(visible[position - 1]!.id) }) : undefined}
          next={position >= 0 && position < visible.length - 1 ? () => setFilters({ open: String(visible[position + 1]!.id) }) : undefined}
          busy={busy}
          starred={isFav(opened.id)}
          onStar={() => toggleFav(opened.id)}
          onMove={(status) => move([opened], status)}
          onDecide={(decision) => setDeciding({ decision, applicants: [opened] })}
          onChanged={load}
          onClose={() => setFilters({ open: '' })}
        />
      )}

      {deciding && (
        <DecisionModal
          {...deciding}
          onClose={async (changed) => {
            setDeciding(null)
            if (!changed) return
            selection.clear()
            await load()
          }}
        />
      )}
    </div>
  )
}
