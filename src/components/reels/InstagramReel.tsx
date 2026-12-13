'use client'

import React, { useEffect, useRef, useState } from 'react'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { instagramEmbedUrl, instagramPermalink, parseInstagramUrl } from '@/lib/instagram'

export interface ReelData {
  url: string
  coverUrl?: string | null
  caption?: string | null
}

/** Instagram's player reports its height by postMessage; follow it so the frame fits. */
function useInstagramHeight(frameRef: React.RefObject<HTMLIFrameElement | null>, active: boolean) {
  const [height, setHeight] = useState<number | null>(null)
  useEffect(() => {
    if (!active) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== 'https://www.instagram.com') return
      if (e.source !== frameRef.current?.contentWindow) return
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        const h = Number(data?.details?.height)
        if (data?.type === 'MEASURE' && h > 200) setHeight(h)
      } catch { /* not a measure message */ }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [active, frameRef])
  return height
}

const ExpandIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
)
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

/**
 * An Instagram reel shown by link. Until the visitor presses play this is just
 * our own cover and a button, so no Instagram code or cookies load and the
 * page stays fast. Play swaps in Instagram's player in place; Full screen
 * opens it large over the page (and in true full screen where the browser
 * allows it).
 */
export function InstagramReel({ reel, label }: { reel: ReelData; label?: string }) {
  const parsed = parseInstagramUrl(reel.url)
  const [playing, setPlaying] = useState(false)
  const [full, setFull] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const bigFrameRef = useRef<HTMLIFrameElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const height = useInstagramHeight(frameRef, playing && !full)
  const bigHeight = useInstagramHeight(bigFrameRef, full)

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (full) {
      if (!d.open) d.showModal()
      // Keep keyboard focus on our page (not inside Instagram's frame) so Esc closes it.
      d.querySelector<HTMLButtonElement>('.reel-full__close')?.focus()
      // Real full screen hides the browser bars; phones without it still get the overlay.
      d.requestFullscreen?.().catch(() => {})
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      if (d.open) d.close()
    }
  }, [full])

  // Leaving browser full screen (Esc) closes the overlay too.
  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement && dialogRef.current?.open) setFull(false) }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  if (!parsed) return null
  const name = reel.caption || label || 'Instagram reel'
  const openFull = () => { setPlaying(false); setFull(true) }

  return (
    <figure className="reel">
      {playing && !full ? (
        <iframe
          ref={frameRef}
          className="reel__frame"
          src={instagramEmbedUrl(parsed)}
          title={name}
          style={height ? { height } : undefined}
          allow="autoplay; encrypted-media; picture-in-picture; clipboard-write; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <div className="reel__poster">
          <button
            type="button"
            className={`reel__cover${reel.coverUrl ? '' : ' reel__cover--blank'}`}
            style={reel.coverUrl ? ({ '--cover': `url(${reel.coverUrl})` } as React.CSSProperties) : undefined}
            onClick={() => setPlaying(true)}
            aria-label={`Play ${name}`}
          >
            {!reel.coverUrl && <span className="reel__brand" aria-hidden="true">IC-YEC</span>}
            <span className="reel__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
            </span>
            <span className="reel__hint">Plays from Instagram</span>
          </button>
          <button type="button" className="reel__expand" onClick={openFull} aria-label={`Watch ${name} full screen`}>
            <ExpandIcon />
          </button>
        </div>
      )}
      <figcaption className="reel__caption">
        {reel.caption && <span>{reel.caption}</span>}
        <span className="reel__actions">
          <button type="button" className="reel__fs" onClick={openFull}>
            <ExpandIcon /> Full screen
          </button>
          <a href={instagramPermalink(parsed)} target="_blank" rel="noopener noreferrer" className="reel__link">
            Watch on Instagram <ArrowIcon size={13} direction="up-right" />
          </a>
        </span>
      </figcaption>

      <dialog
        ref={dialogRef}
        className="reel-full"
        aria-label={name}
        onCancel={(e) => { e.preventDefault(); setFull(false) }}
        onClick={(e) => { if (e.target === e.currentTarget) setFull(false) }}
      >
        {full && (
          <div className="reel-full__stage" onClick={(e) => { if (e.target === e.currentTarget) setFull(false) }}>
            <iframe
              ref={bigFrameRef}
              className="reel-full__frame"
              src={instagramEmbedUrl(parsed)}
              title={name}
              style={bigHeight ? { height: bigHeight } : undefined}
              allow="autoplay; encrypted-media; picture-in-picture; clipboard-write; fullscreen"
              allowFullScreen
            />
            {reel.caption && <p className="reel-full__caption">{reel.caption}</p>}
          </div>
        )}
        <button type="button" className="reel-full__close" onClick={() => setFull(false)} aria-label="Close full screen" autoFocus>
          <CloseIcon />
        </button>
      </dialog>
    </figure>
  )
}
