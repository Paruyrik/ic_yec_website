'use client'

import React from 'react'
import { PosterFallback } from '@/components/projects/PosterFallback'
import { useImageOk } from '@/components/projects/useImageOk'

/** Poster area of a homepage gallery card, falling back to the designed stand-in. */
export function GalleryPoster({ image, title, children }: { image?: string | null; title: string; children?: React.ReactNode }) {
  const ok = useImageOk(image)
  return (
    <span
      className={`gcard__poster${ok ? '' : ' gcard__poster--blank'}`}
      style={ok ? ({ '--poster': `url(${image})` } as React.CSSProperties) : undefined}
    >
      {ok
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={image!} alt="" loading="lazy" />
        : <PosterFallback title={title} />}
      {children}
    </span>
  )
}
