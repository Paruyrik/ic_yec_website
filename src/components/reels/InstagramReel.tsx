'use client'

import React, { useEffect, useRef, useState } from 'react'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { instagramEmbedUrl, instagramPermalink, parseInstagramUrl } from '@/lib/instagram'

export interface ReelData {
  url: string
  coverUrl?: string | null
  caption?: string | null
}

/**
 * An Instagram reel shown by link. Until the visitor presses play this is just
 * our own cover and a button, so no Instagram code or cookies load and the
 * page stays fast. Pressing play swaps in Instagram's player.
 */
export function InstagramReel({ reel, label }: { reel: ReelData; label?: string }) {
  const parsed = parseInstagramUrl(reel.url)
  const [playing, setPlaying] = useState(false)
  const [height, setHeight] = useState<number | null>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)

  // Instagram's player reports its height; size the frame to fit it.
  useEffect(() => {
    if (!playing) return
    const onMessage = (e: MessageEvent) => {
      if (!/^https:\/\/www\.instagram\.com$/.test(e.origin)) return
      if (e.source !== frameRef.current?.contentWindow) return
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        const h = Number(data?.details?.height)
        if (data?.type === 'MEASURE' && h > 200) setHeight(h)
      } catch { /* not a measure message */ }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [playing])

  if (!parsed) return null
  const name = reel.caption || label || 'Instagram reel'

  return (
    <figure className="reel">
      {playing ? (
        <iframe
          ref={frameRef}
          className="reel__frame"
          src={instagramEmbedUrl(parsed)}
          title={name}
          style={height ? { height } : undefined}
          allow="autoplay; encrypted-media; picture-in-picture; clipboard-write"
          allowFullScreen
          loading="lazy"
        />
      ) : (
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
      )}
      <figcaption className="reel__caption">
        {reel.caption && <span>{reel.caption}</span>}
        <a href={instagramPermalink(parsed)} target="_blank" rel="noopener noreferrer" className="reel__link">
          Watch on Instagram <ArrowIcon size={13} direction="up-right" />
        </a>
      </figcaption>
    </figure>
  )
}
