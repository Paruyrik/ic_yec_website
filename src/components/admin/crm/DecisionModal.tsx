'use client'

import { useState } from 'react'
import { api } from '../partner-emails/api'
import type { Applicant } from './ApplicantsList'
import { message, Modal, plural } from './shared'

export type Decision = 'accepted' | 'rejected'
type Answer = { updated: number; failed: { error?: string }[]; emailFailed: unknown[] }

type Props = { decision: Decision; applicants: Applicant[]; onClose: (changed: boolean) => void }

/** Accepts or rejects one person at a time, so a long list never hits the server's time limit. */
export function DecisionModal({ decision, applicants, onClose }: Props) {
  const [queue] = useState(() => applicants.filter((a) => a.status !== decision))
  const [sendEmail, setSendEmail] = useState(true)
  const [ccCoordinator, setCc] = useState(false)
  const [agreementUrl, setAgreementUrl] = useState('')
  const [state, setState] = useState<'ask' | 'working' | 'done'>('ask')
  const [done, setDone] = useState(0)
  const [problems, setProblems] = useState<string[]>([])

  const verb = decision === 'accepted' ? 'Accept' : 'Reject'
  const already = applicants.length - queue.length

  async function start(e: React.FormEvent) {
    e.preventDefault()
    setState('working')
    for (const a of queue) {
      try {
        const res = await api<Answer>('/bulk-decision', 'PATCH', {
          ids: [a.id], status: decision, sendEmail, ccCoordinator: sendEmail && ccCoordinator, agreementUrl,
        })
        if (res.failed.length) throw new Error('The decision was not saved.')
        if (res.emailFailed.length) setProblems((p) => [...p, `${a.applicantName}: ${decision}, but the email was not sent. Write to ${a.email} yourself.`])
      } catch (err) {
        setProblems((p) => [...p, `${a.applicantName}: ${message(err)}`])
      }
      setDone((n) => n + 1)
    }
    setState('done')
  }

  if (!queue.length) {
    return (
      <Modal title="Nothing to change" onClose={() => onClose(false)}>
        <p>{applicants.length === 1 ? 'This applicant is' : 'These applicants are'} already {decision}.</p>
        <button type="button" className="pe-btn" onClick={() => onClose(false)}>Close</button>
      </Modal>
    )
  }

  if (state !== 'ask') {
    return (
      <Modal title={state === 'done' ? 'Finished' : 'Working…'} onClose={() => { if (state === 'done') onClose(true) }}>
        <p role="status">{done} of {queue.length} done.{state === 'working' && ' Keep this page open.'}</p>
        {problems.length > 0 && <ul className="pe-error">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
        {state === 'done' && <button type="button" className="pe-btn pe-btn--primary" onClick={() => onClose(true)}>Close</button>}
      </Modal>
    )
  }

  return (
    <Modal title={`${verb} ${queue.length === 1 ? queue[0]!.applicantName : plural(queue.length, 'applicant')}?`} onClose={() => onClose(false)}>
      <form onSubmit={start}>
        {already > 0 && <p className="pe-muted">{already} already {decision}, left as they are.</p>}
        <label className="crm-tick"><input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
          Send the {decision === 'accepted' ? 'acceptance' : 'rejection'} email
        </label>
        {sendEmail && <label className="crm-tick"><input type="checkbox" checked={ccCoordinator} onChange={(e) => setCc(e.target.checked)} />Send a copy to the coordinator</label>}
        {decision === 'accepted' && (
          <label className="pe-field">
            <span>Agreement link (optional{sendEmail ? ', becomes a button in the email' : ''})</span>
            <input type="url" value={agreementUrl} placeholder="https://docs.google.com/forms/…" onChange={(e) => setAgreementUrl(e.target.value)} />
          </label>
        )}
        <div className="pe-actions">
          <button type="button" className="pe-btn" onClick={() => onClose(false)}>Cancel</button>
          <button type="submit" className={`pe-btn ${decision === 'accepted' ? 'pe-btn--primary' : 'crm-danger'}`}>{verb}{sendEmail ? ' and send email' : ' without email'}</button>
        </div>
      </form>
    </Modal>
  )
}
