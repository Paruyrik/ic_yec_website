import React from 'react'

/** Small arrow used in links and buttons. Slides on hover via `.arrow` CSS. */
export function ArrowIcon({ size = 16, direction = 'right' }: { size?: number; direction?: 'right' | 'up-right' | 'left' }) {
  const rotate = direction === 'up-right' ? -45 : direction === 'left' ? 180 : 0
  return (
    <svg
      className="arrow"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}
    >
      <path d="M2.5 8h10M8.5 3.5 13 8l-4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
