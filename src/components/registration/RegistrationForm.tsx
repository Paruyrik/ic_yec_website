'use client'

import { Fragment, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { renderField } from './fieldRegistry'
import type { AnswerEntry, FormFieldBlock } from './types'
import { INPUT_STYLE, MAX_UPLOAD_MB } from './renderers/shared'

type Props = {
  openCallId: string
  openCallTitle: string
  formFields: FormFieldBlock[]
}

type FormValues = Record<string, any>

const GDPR_TEXT =
  'I agree to IC-YEC processing my personal data for the purpose of this application. ' +
  'Data will not be shared with third parties.'

function Field({ label, required, error, children }: {
  label: string
  required?: boolean
  error?: string
  children: React.ReactNode
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontWeight: 500, fontSize: 13, color: 'var(--color-text)' }}>
        {label}{required && <span style={{ color: '#c0392b', marginLeft: 2 }}>*</span>}
      </label>
      {children}
      {error && <span style={{ color: '#c0392b', fontSize: 12 }}>{error}</span>}
    </div>
  )
}

/** The server's own explanation, e.g. "Invalid MIME type" or "closed". */
async function errorMessage(res: Response, fallback: string) {
  try {
    const body = await res.json()
    const first = body?.errors?.[0]
    const msg: string = first?.data?.errors?.[0]?.message ?? first?.message ?? fallback
    return msg.replace(/\.+$/, '')
  } catch {
    return fallback
  }
}

async function uploadDocument(file: File, alt: string): Promise<{ id: string | number; filename: string }> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('alt', alt)
  const res = await fetch('/api/documents', { method: 'POST', body: fd })
  if (!res.ok) {
    const why = res.status === 413 ? `the file is over ${MAX_UPLOAD_MB} MB` : await errorMessage(res, 'the upload failed')
    throw new Error(`We couldn't upload ${file.name}: ${why}. Check the file and try again.`)
  }
  const doc = (await res.json()).doc
  return { id: doc.id, filename: doc.filename ?? file.name }
}

export function RegistrationForm({ openCallId, openCallTitle, formFields }: Props) {
  const [cvFileName, setCvFileName] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const methods = useForm<FormValues>({ mode: 'onBlur' })
  const { register, control, handleSubmit, formState: { errors, isSubmitting }, reset, watch } = methods
  const applicantName = watch('applicantName', '')

  async function onSubmit(data: FormValues) {
    setSubmitError(null)
    try {
      const answers: AnswerEntry[] = []
      for (const [i, block] of formFields.entries()) {
        const raw = data[`dynamic_${i}`]
        let value: string
        if (raw instanceof FileList) {
          // Upload each attached file so admins can open it, not just its name.
          const parts: string[] = []
          for (const file of Array.from(raw)) {
            const doc = await uploadDocument(file, `${'label' in block ? (block as any).label : 'File'} - ${data.applicantName}`)
            parts.push(`${doc.filename}: ${window.location.origin}/admin/collections/documents/${doc.id}`)
          }
          value = parts.join('\n')
        } else if (typeof raw === 'object' && raw !== null) {
          value = Object.entries(raw).filter(([, v]) => v).map(([k]) => k).join(', ')
        } else {
          value = String(raw ?? '')
        }
        const label = 'label' in block ? (block as any).label : block.blockType
        answers.push({ blockType: block.blockType, fieldLabel: label, value })
      }

      const cvFile = data.cv?.[0] as File | undefined
      const cv = cvFile ? await uploadDocument(cvFile, `CV - ${data.applicantName}`) : undefined

      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          openCall: openCallId,
          applicantName: data.applicantName,
          email: data.email,
          phone: data.phone,
          country: data.country,
          dateOfBirth: data.dateOfBirth,
          motivationLetter: data.motivationLetter,
          cv: cv?.id,
          answers,
          gdprConsent: data.gdprConsent,
        }),
      })
      if (!res.ok) {
        throw new Error(`Your application was not sent: ${await errorMessage(res, 'the server could not save it')}. Please try again.`)
      }
      setSubmitted(true)
    } catch (err) {
      setSubmitError(
        err instanceof Error && err.message !== 'Failed to fetch'
          ? err.message
          : 'Your application was not sent because the connection failed. Check your internet and try again.',
      )
    }
  }

  // ── Success state ──────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div style={{ textAlign: 'center', padding: '32px 16px' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🎉</div>
        <h3 style={{ color: 'var(--color-primary)', marginBottom: 8 }}>Application received!</h3>
        <p style={{ fontSize: 14, color: 'var(--color-text-muted)', marginBottom: 4 }}>
          Thank you, <strong>{applicantName}</strong>.
        </p>
        <p style={{ fontSize: 14, color: 'var(--color-text-muted)', marginBottom: 20 }}>
          We&apos;ll review your application for <strong>{openCallTitle}</strong> and contact you within two weeks.
        </p>
        <button
          onClick={() => { reset(); setCvFileName(null); setSubmitted(false) }}
          style={{ padding: '9px 20px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 'var(--radius-md)', fontSize: 14, cursor: 'pointer' }}
        >
          Submit another
        </button>
      </div>
    )
  }

  // ── Form ───────────────────────────────────────────────────────────────────
  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }} noValidate>

        {/* Row 1: Name + Date of Birth */}
        <div className="form-row-2">
          <Field label="Full Name" required error={errors.applicantName ? String(errors.applicantName.message) : undefined}>
            <input type="text" placeholder="First Last" style={INPUT_STYLE}
              {...register('applicantName', { required: 'Required' })} />
          </Field>
          <Field label="Date of Birth" required error={errors.dateOfBirth ? String(errors.dateOfBirth.message) : undefined}>
            <input type="date" style={INPUT_STYLE}
              {...register('dateOfBirth', { required: 'Required' })} />
          </Field>
        </div>

        {/* Row 2: Email */}
        <Field label="Email" required error={errors.email ? String(errors.email.message) : undefined}>
          <input type="email" placeholder="name@example.com" style={INPUT_STYLE}
            {...register('email', {
              required: 'Required',
              pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email' },
            })} />
        </Field>

        {/* Row 3: Phone + Country */}
        <div className="form-row-2">
          <Field label="Phone">
            <input type="tel" placeholder="+374 00 000 000" style={INPUT_STYLE} {...register('phone')} />
          </Field>
          <Field label="Country" required error={errors.country ? String(errors.country.message) : undefined}>
            <input type="text" placeholder="Armenia" style={INPUT_STYLE}
              {...register('country', { required: 'Required' })} />
          </Field>
        </div>

        {/* Motivation letter */}
        <Field label="Motivation Letter">
          <textarea rows={4} placeholder="Why do you want to participate?" style={{ ...INPUT_STYLE, resize: 'vertical' }}
            {...register('motivationLetter')} />
        </Field>

        {/* CV - dashed drop zone */}
        <Field label="CV / Résumé" error={errors.cv ? String(errors.cv.message) : undefined}>
          <label className="upload-zone">
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              {...register('cv', {
                validate: { size: (f: FileList | null) => !f?.[0] || f[0].size <= MAX_UPLOAD_MB * 1024 * 1024 || `The file is over ${MAX_UPLOAD_MB} MB` },
                onChange: (e) => setCvFileName(e.target.files?.[0]?.name ?? null),
              })}
            />
            {cvFileName
              ? <span style={{ fontSize: 13, color: 'var(--color-primary)', fontWeight: 500 }}>📎 {cvFileName}</span>
              : <>
                  <span style={{ fontSize: 22, display: 'block', marginBottom: 6 }}>📎</span>
                  <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                    Click to upload CV
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', display: 'block', marginTop: 3 }}>
                    PDF, DOC or DOCX, up to {MAX_UPLOAD_MB} MB
                  </span>
                </>
            }
          </label>
        </Field>

        {/* Dynamic fields from CMS */}
        {formFields.length > 0 && (
          <>
            <hr className="divider" />
            {formFields.map((block, i) => (
              <Fragment key={`${block.blockType}_${i}`}>
                {renderField({ block, fieldName: `dynamic_${i}`, register, control, errors })}
              </Fragment>
            ))}
          </>
        )}

        {/* GDPR - purple accent checkbox, starts unchecked */}
        <div style={{ background: 'var(--color-tint)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="gdpr"
              {...register('gdprConsent', { required: 'You must accept to submit' })}
            />
            <span style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--color-text)' }}>
              {GDPR_TEXT}
              <span style={{ color: '#c0392b', marginLeft: 2 }}>*</span>
            </span>
          </label>
          {errors.gdprConsent && (
            <p style={{ color: '#c0392b', fontSize: 12, marginTop: 6, marginLeft: 27 }}>
              {String(errors.gdprConsent.message)}
            </p>
          )}
        </div>

        {/* Submit */}
        <div>
          {submitError && (
            <p role="alert" style={{ background: '#fdecea', color: '#8a1c12', borderRadius: 'var(--radius-md)', padding: '12px 14px', fontSize: 13.5, lineHeight: 1.5, margin: '0 0 12px' }}>
              {submitError}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              width: '100%',
              padding: '13px',
              background: 'var(--color-primary)',
              color: '#fff',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              fontSize: 15,
              fontWeight: 500,
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              opacity: isSubmitting ? 0.7 : 1,
              transition: 'opacity 0.15s',
            }}
          >
            {isSubmitting ? 'Submitting…' : 'Submit Application'}
          </button>
        </div>

      </form>
    </FormProvider>
  )
}
