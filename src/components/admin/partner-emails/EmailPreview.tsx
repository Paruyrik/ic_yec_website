'use client'

import { useState } from 'react'
import { emailHtml, type EmailDesign } from '@/lib/emailDesign'
import type { Signature } from '@/lib/partnerTemplate'

type Props = { subject: string; body: string; design: EmailDesign; signature: Signature }

/** The real email in its own frame, so the admin's styles cannot change how it looks. */
export function EmailPreview({ subject, body, design, signature }: Props) {
  const [phone, setPhone] = useState(false)
  const [height, setHeight] = useState(400)
  const html = emailHtml({ body: body || 'No message yet', design, signature }, '')
  const fit = (frame: HTMLIFrameElement | null) => {
    const page = frame?.contentDocument?.documentElement
    if (page) setHeight(page.offsetHeight + (design.style === 'plain' ? 32 : 0))
  }

  return (
    <div className="pe-preview">
      <div className="pe-preview__top">
        <p>{subject || 'No subject yet'}</p>
        <button type="button" className="pe-btn pe-btn--small" aria-pressed={phone} onClick={() => setPhone(!phone)}>
          {phone ? 'Show computer size' : 'Show phone size'}
        </button>
      </div>
      <iframe
        key={phone ? 'phone' : 'computer'}
        title="Preview of the email"
        // No scripts: the frame only shows the email
        sandbox="allow-same-origin"
        srcDoc={html}
        style={{ height, maxWidth: phone ? 375 : undefined }}
        onLoad={(e) => fit(e.currentTarget)}
      />
    </div>
  )
}
