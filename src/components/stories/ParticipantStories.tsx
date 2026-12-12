'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

interface Story {
  id: string
  quote: string
  author: string
  age?: number | null
  country: string
  projectName?: string | null
}

interface Props {
  stories: Story[]
}

const STEP_MS = 8000 // time each story stays up

function initialsOf(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2)
}

/**
 * One story at a time, set large. The quote rises in word by word, a bar shows
 * when the next one comes, and the storytellers below double as navigation.
 * Auto-advance pauses on hover/focus, off-screen, and with reduced motion.
 */
export function ParticipantStories({ stories }: Props) {
  const [idx, setIdx] = useState(0)
  const [auto, setAuto] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const go = useCallback((i: number) => setIdx((i + stories.length) % stories.length), [stories.length])

  const [onScreen, setOnScreen] = useState(false)

  // Auto-advance is driven by the progress ring's CSS animation (see onAnimationEnd),
  // so hover/focus pausing in CSS keeps the ring and the story change in step.
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || stories.length < 2) return
    setAuto(true)
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.35 })
    if (rootRef.current) io.observe(rootRef.current)
    return () => io.disconnect()
  }, [stories.length])

  if (stories.length === 0) return null
  const story = stories[idx]
  const words = `“${story.quote}”`.split(' ')

  return (
    <div
      ref={rootRef}
      className={`voices${auto ? ' is-auto' : ''}${auto && !onScreen ? ' is-paused' : ''}`}
      style={{ '--step': `${STEP_MS}ms` } as React.CSSProperties}
    >
      <figure key={story.id} className="voices__figure" aria-live="polite">
        <blockquote className="voices__quote">
          <p aria-label={story.quote}>
            {words.map((w, i) => (
              <React.Fragment key={i}>
                <span className="voices__w" aria-hidden="true"><span style={{ '--w': i } as React.CSSProperties}>{w}</span></span>{' '}
              </React.Fragment>
            ))}
          </p>
        </blockquote>
        <figcaption className="voices__who">
          <span className="voices__name">{story.author}{story.age ? `, ${story.age}` : ''}</span>
          <span className="voices__from">{story.country}{story.projectName ? `, ${story.projectName}` : ''}</span>
        </figcaption>
      </figure>

      {stories.length > 1 && (
        <div className="voices__nav">
          <div className="voices__people" role="group" aria-label="Choose a story">
            {stories.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className={`voices__person${i === idx ? ' is-active' : ''}`}
                aria-pressed={i === idx}
                aria-label={`Story from ${s.author}`}
                onClick={() => go(i)}
              >
                <span>{initialsOf(s.author)}</span>
                {i === idx && (
                  <svg className="voices__ring" viewBox="0 0 56 56" aria-hidden="true" key={`r-${idx}`}>
                    <circle cx="28" cy="28" r="26" pathLength={1} onAnimationEnd={() => go(idx + 1)} />
                  </svg>
                )}
              </button>
            ))}
          </div>
          <div className="voices__arrows">
            <button type="button" className="voices__btn" onClick={() => go(idx - 1)} aria-label="Previous story">
              <ArrowIcon direction="left" size={18} />
            </button>
            <button type="button" className="voices__btn" onClick={() => go(idx + 1)} aria-label="Next story">
              <ArrowIcon size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
