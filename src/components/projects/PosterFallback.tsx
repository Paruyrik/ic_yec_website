import React from 'react'

/**
 * Stand-in poster for a project with no cover image: the project's own title
 * set large on brand colour, with a route line from Yerevan, so the card still
 * reads as that project instead of an empty block. Built from spans so it can
 * sit inside links.
 */
export function PosterFallback({ title, place, when }: { title: string; place?: string; when?: string }) {
  return (
    <span className="poster-fallback" aria-hidden="true">
      <svg className="poster-fallback__route" viewBox="0 0 200 250" preserveAspectRatio="none">
        <path d="M184 222 C 150 120, 70 150, 26 34" />
        <circle cx="184" cy="222" r="5" />
        <circle cx="26" cy="34" r="3.5" />
      </svg>
      {(place || when) && (
        <span className="poster-fallback__meta">
          {place && <span>{place}</span>}
          {when && <span>{when}</span>}
        </span>
      )}
      <span className="poster-fallback__title">{title}</span>
      <span className="poster-fallback__brand">IC-YEC</span>
    </span>
  )
}
