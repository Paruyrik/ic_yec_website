'use client'

import React from 'react'
import { useImageOk } from './useImageOk'

/** Project hero poster. Hidden if the file fails to load, so a missing upload never shows a broken image. */
export function DetailPoster({ url, alt }: { url: string; alt: string }) {
  const ok = useImageOk(url)
  if (!ok) return null
  return (
    <div className="detail-poster" style={{ '--poster': `url(${url})` } as React.CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} />
    </div>
  )
}
