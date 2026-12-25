'use client'

import { useEffect, useState } from 'react'
import { cleanSignature, type Signature } from '@/lib/partnerTemplate'
import { api } from './api'

const FIELDS: { name: keyof Signature; label: string; type?: string }[] = [
  { name: 'name', label: 'Name' },
  { name: 'role', label: 'Role' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'organisation', label: 'Organisation' },
  { name: 'website', label: 'Website' },
  { name: 'instagram', label: 'Instagram link' },
  { name: 'facebook', label: 'Facebook link' },
  { name: 'linkedin', label: 'LinkedIn link' },
]

type Props = {
  saved: Signature
  draft: Signature
  team: { id: number; name: string; role?: string | null }[]
  /** The draft was filled in automatically and nobody has saved it yet */
  suggested: boolean
  disabled: boolean
  onChange: (next: Signature) => void
  onSaved: (next: Signature) => void
}

export function SignatureEditor({ saved, draft, team, suggested, disabled, onChange, onSaved }: Props) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => { if (suggested) setOpen(true) }, [suggested])
  const changed = FIELDS.some(({ name }) => draft[name] !== saved[name])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const { result } = await api<{ result: Partial<Signature> }>('/globals/email-signature', 'POST', draft)
      onSaved(cleanSignature(result))
      setMessage({ text: 'Signature saved. New partner emails will use it.' })
    } catch (err) {
      setMessage({ text: `The signature was not saved. ${(err as Error).message}`, failed: true })
    }
    setBusy(false)
  }

  return (
    <details className="pe-panel pe-add" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Signature</summary>
      <p>Shown under every partner email. Leave a field empty to hide it.</p>
      {suggested && <p className="pe-warn">Filled in for you. Check it, add what is missing, such as the phone, and save.</p>}
      <form onSubmit={save}>
        <fieldset disabled={disabled || busy}>
          {team.length > 0 && (
            <label className="pe-field">
              <span>Fill in from the team</span>
              <select
                value={team.find((m) => m.name.trim() === draft.name)?.id ?? ''}
                onChange={(e) => {
                  const member = team.find((m) => String(m.id) === e.target.value)
                  // The phone belongs to the person before, so it is not kept
                  if (member) onChange({ ...draft, name: member.name.trim(), role: member.role?.trim() ?? '', phone: draft.name === member.name.trim() ? draft.phone : '' })
                  setMessage(null)
                }}
              >
                <option value="">Choose a person…</option>
                {team.map((m) => <option key={m.id} value={m.id}>{m.name}{m.role ? `, ${m.role}` : ''}</option>)}
              </select>
            </label>
          )}
          <div className="pe-signature-fields">
            {FIELDS.map(({ name, label, type = 'text' }) => (
              <label key={name} className="pe-field">
                <span>{label}</span>
                <input
                  type={type}
                  value={draft[name]}
                  onChange={(e) => {
                    onChange({ ...draft, [name]: e.target.value })
                    setMessage(null)
                  }}
                />
              </label>
            ))}
          </div>
          <div className="pe-actions">
            <button type="submit" className="pe-btn pe-btn--primary" disabled={!changed}>
              {busy ? 'Saving…' : 'Save signature'}
            </button>
            {changed && !busy && (
              <button type="button" className="pe-btn" onClick={() => { onChange(saved); setMessage(null) }}>Undo changes</button>
            )}
          </div>
        </fieldset>
        {message && <p className={message.failed ? 'pe-error' : 'pe-ok'} role="status">{message.text}</p>}
      </form>
    </details>
  )
}
