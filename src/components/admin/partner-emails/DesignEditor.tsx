'use client'

import { useRef, useState } from 'react'
import { COLORS, PICTURES, readableColor, type EmailDesign } from '@/lib/emailDesign'
import { uploadPicture } from './api'

type Props = { design: EmailDesign; onChange: (change: (current: EmailDesign) => EmailDesign) => void }

/** How the email looks: plain or designed, and every part of the design. */
export function DesignEditor({ design, onChange }: Props) {
  const [upload, setUpload] = useState<{ busy?: boolean; error?: string }>({})
  const fileRef = useRef<HTMLInputElement>(null)
  // Works on the latest design, so nothing typed during an upload is lost
  const set = (part: Partial<EmailDesign>) => onChange((current) => ({ ...current, ...part }))
  const designed = design.style === 'designed'
  const color = readableColor(design.color)
  const ownColor = !COLORS.some((c) => c.value.toLowerCase() === design.color.toLowerCase())

  function choose(style: EmailDesign['style']) {
    // Start with something to look at instead of an empty banner
    const empty = style === 'designed' && design.picture === 'none' && !design.headline
    set(empty ? { style, picture: 'rings' } : { style })
  }

  async function pickFile(file: File | undefined) {
    if (!file) return
    setUpload({ busy: true })
    try {
      set({ picture: 'own', imageUrl: await uploadPicture(file) })
      setUpload({})
    } catch (err) {
      setUpload({ error: `The picture was not added. ${(err as Error).message}` })
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="pe-design">
      <div className="pe-segment" role="radiogroup" aria-label="Look of the email">
        {([['designed', 'Designed'], ['plain', 'Plain letter']] as const).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="pe-style" checked={design.style === value} onChange={() => choose(value)} />
            <span>{label}</span>
          </label>
        ))}
      </div>

      {designed && (
        <>
          <fieldset className="pe-group">
            <legend>Picture</legend>
            <div className="pe-pictures">
              {PICTURES.filter(({ value }) => value !== 'own' || design.imageUrl).map(({ value, label }) => {
                const src = value === 'own' ? design.imageUrl : value === 'none' ? '' : `/email/pictures/${value}.png`
                return (
                  <button key={value} type="button" aria-pressed={design.picture === value} disabled={upload.busy} onClick={() => set({ picture: value })}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <span style={{ background: color }}>{src && <img src={src} alt="" />}</span>
                    {label}
                  </button>
                )
              })}
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
            <button type="button" className="pe-btn pe-btn--small" disabled={upload.busy} onClick={() => fileRef.current?.click()}>
              {upload.busy ? 'Adding…' : design.imageUrl ? 'Replace your picture' : 'Upload your own picture'}
            </button>
            {upload.error && <p className="pe-error" role="alert">{upload.error}</p>}
          </fieldset>

          <fieldset className="pe-group">
            <legend>Banner colour</legend>
            <div className="pe-colors">
              {COLORS.map(({ value, label }) => (
                <button key={value} type="button" title={label} aria-label={label} aria-pressed={design.color.toLowerCase() === value.toLowerCase()} style={{ background: value }} onClick={() => set({ color: value })} />
              ))}
              <label className={ownColor ? 'is-on' : undefined}>
                <input type="color" value={design.color} onChange={(e) => set({ color: e.target.value })} />
                Other colour
              </label>
            </div>
            {ownColor && color !== design.color.toLowerCase() && <p className="pe-muted">Shown a little darker, so the white headline stays readable.</p>}
          </fieldset>

          <label className="pe-field">
            <span>Headline</span>
            <input type="text" value={design.headline} onChange={(e) => set({ headline: e.target.value })} />
          </label>
          <label className="pe-field">
            <span>Key details (one per line, like “Where: Yerevan”)</span>
            <textarea rows={3} value={design.details} onChange={(e) => set({ details: e.target.value })} />
          </label>
          <div className="pe-two">
            <label className="pe-field">
              <span>Button text</span>
              <input type="text" value={design.buttonLabel} onChange={(e) => set({ buttonLabel: e.target.value })} />
            </label>
            <label className="pe-field">
              <span>Button link</span>
              <input type="text" value={design.buttonLink} onChange={(e) => set({ buttonLink: e.target.value })} />
            </label>
          </div>
          {Boolean(design.buttonLabel.trim()) !== Boolean(design.buttonLink.trim()) && (
            <p className="pe-warn">The button appears once it has both a text and a link.</p>
          )}
        </>
      )}
    </div>
  )
}
