'use client'

import { useState } from 'react'
import { api } from '../partner-emails/api'
import { statusLabel, type Applicant } from './ApplicantsList'
import type { Decision } from './DecisionModal'
import { formatDay, message, NoticeLine, SidePanel, type Notice } from './shared'

type Props = {
  applicant: Applicant
  position: string
  previous?: () => void
  next?: () => void
  busy: boolean
  starred: boolean
  onStar: () => void
  onMove: (status: 'pending' | 'reviewing' | 'shortlisted') => void
  onDecide: (decision: Decision) => void
  onChanged: () => Promise<void>
  onClose: () => void
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Attached files are saved as "name: https://site/admin/collections/documents/12". Other links stay plain text. */
function AnswerText({ value }: { value: string }) {
  return value.split('\n').map((line, i) => {
    const file = /^(.*): https?:\/\/[^\s/]+(\/admin\/collections\/documents\/\d+)$/.exec(line)
    return <div key={i}>{file ? <a href={file[2]} target="_blank" rel="noreferrer">{file[1]}</a> : line}</div>
  })
}

export function ApplicantPanel({ applicant: a, position, previous, next, busy, starred, onStar, onMove, onDecide, onChanged, onClose }: Props) {
  const [notes, setNotes] = useState(a.notes ?? '')
  const [notice, setNotice] = useState<Notice>(null)
  const [saving, setSaving] = useState(false)
  const [showCv, setShowCv] = useState(false)
  const [planning, setPlanning] = useState(false)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('10:00')
  const [cc, setCc] = useState(false)

  const dirty = notes !== (a.notes ?? '')
  const leave = (go: () => void) => () => {
    if (!dirty || confirm('Leave without saving your notes?')) go()
  }

  async function saveNotes() {
    setSaving(true)
    try {
      await api(`/registrations/${a.id}?depth=0`, 'PATCH', { notes })
      setNotice({ text: 'Notes saved.' })
      await onChanged()
    } catch (err) {
      setNotice({ text: `The notes were not saved. ${message(err)}`, failed: true })
    }
    setSaving(false)
  }

  // The server and the email work in UTC; the boxes hold the time on this computer
  const start = date && time ? new Date(`${date}T${time}`) : null
  const utc = start && !Number.isNaN(start.getTime()) ? start.toISOString() : ''

  async function planInterview(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setNotice({ text: 'Creating the meeting…' })
    try {
      await api('/schedule-interview', 'POST', {
        registrationId: a.id, interviewDate: utc.slice(0, 10), interviewTime: utc.slice(11, 16), ccCoordinator: cc,
      })
      setPlanning(false)
      setNotice({ text: 'Interview planned. The invitation with the Google Meet link was sent.' })
    } catch (err) {
      setNotice({ text: `Something went wrong. Check your Google Calendar before you try again. ${message(err)}`, failed: true })
    }
    await onChanged()
    setSaving(false)
  }

  const today = new Date()
  const isPdf = a.cv?.mimeType === 'application/pdf'

  return (
    <SidePanel title={a.applicantName} onClose={leave(onClose)}>
      <div className="pe-actions">
        <button type="button" className="pe-btn pe-btn--small" disabled={!previous} onClick={previous && leave(previous)}>Previous</button>
        <button type="button" className="pe-btn pe-btn--small" disabled={!next} onClick={next && leave(next)}>Next</button>
        <span className="pe-muted">{position}</span>
        <span className="crm-status" data-status={a.status}>{statusLabel(a.status)}</span>
        <button type="button" className="pe-btn pe-btn--small" aria-pressed={starred} onClick={onStar}>{starred ? '★ Starred' : '☆ Star'}</button>
      </div>

      <div className="pe-actions">
        <button type="button" className="pe-btn pe-btn--primary" disabled={busy || a.status === 'accepted'} onClick={() => onDecide('accepted')}>Accept</button>
        <button type="button" className="pe-btn" disabled={busy || a.status === 'rejected'} onClick={() => onDecide('rejected')}>Reject</button>
        <button type="button" className="pe-btn" disabled={busy || a.status === 'shortlisted'} onClick={() => onMove('shortlisted')}>Shortlist</button>
        <button type="button" className="pe-btn" disabled={busy || a.status === 'reviewing'} onClick={() => onMove('reviewing')}>Mark as reviewing</button>
        <button type="button" className="pe-btn" aria-expanded={planning} disabled={saving} onClick={() => setPlanning(!planning)}>Interview</button>
        <a className="pe-btn" href={`mailto:${encodeURIComponent(a.email)}`}>Write email</a>
      </div>
      <NoticeLine notice={notice} />

      {planning && (
        <form className="crm-contact" onSubmit={planInterview}>
          <div className="crm-pair">
            <label className="pe-field"><span>Interview day</span><input type="date" required min={`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="pe-field"><span>Your local time</span><input type="time" required value={time} onChange={(e) => setTime(e.target.value)} /></label>
          </div>
          <p className="pe-muted">Creates a 30-minute Google Meet and emails the applicant.{utc && ` The email will say ${utc.slice(11, 16)} UTC.`}</p>
          <label className="crm-tick"><input type="checkbox" checked={cc} onChange={(e) => setCc(e.target.checked)} />Send a copy to the coordinator</label>
          <div className="pe-actions"><button type="submit" className="pe-btn pe-btn--primary" disabled={saving}>{saving ? 'Planning…' : 'Plan and send invitation'}</button></div>
        </form>
      )}

      <section>
        <dl className="crm-facts">
          <dt>Open call</dt><dd>{a.callTitle}</dd>
          <dt>Email</dt><dd>{a.email}</dd>
          <dt>Phone</dt><dd>{a.phone || 'Not given'}</dd>
          <dt>Country</dt><dd>{a.country}</dd>
          <dt>Age</dt><dd>{a.age ?? 'Unknown'}</dd>
          <dt>Applied</dt><dd>{formatDay(a.createdAt)}</dd>
          {a.agreementUrl && <><dt>Agreement</dt><dd>{a.agreementUrl}</dd></>}
        </dl>
      </section>

      <section>
        <h3>CV</h3>
        {a.cv?.url ? (
          <>
            <div className="pe-actions">
              {isPdf && <button type="button" className="pe-btn" aria-expanded={showCv} onClick={() => setShowCv(!showCv)}>{showCv ? 'Hide CV' : 'Show CV here'}</button>}
              <a className="pe-btn" href={a.cv.url} target="_blank" rel="noreferrer">Open {a.cv.filename}</a>
            </div>
            {showCv && isPdf && <iframe className="crm-cv" src={a.cv.url} title={`CV of ${a.applicantName}`} />}
          </>
        ) : <p className="pe-muted">No CV attached.</p>}
      </section>

      {a.motivationLetter && <section><h3>Motivation</h3><p className="crm-text">{a.motivationLetter}</p></section>}

      {Boolean(a.answers?.length) && (
        <section>
          <h3>Answers</h3>
          {a.answers!.map((x) => (
            <div key={x.id} className="pe-field">
              <span>{x.fieldLabel}</span>
              <div className="crm-text">{x.value ? <AnswerText value={x.value} /> : <span className="pe-muted">No answer</span>}</div>
            </div>
          ))}
        </section>
      )}

      <section>
        <h3>Internal notes</h3>
        <label className="pe-field"><span className="pe-muted">Only visible to your team</span><textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <div className="pe-actions">
          <button type="button" className="pe-btn pe-btn--primary" disabled={saving || !dirty} onClick={saveNotes}>Save notes</button>
          <a className="pe-btn" href={`/admin/collections/registrations/${a.id}`}>Edit full record</a>
        </div>
      </section>
    </SidePanel>
  )
}
