import React from 'react'
import { InstagramReel, type ReelData } from './InstagramReel'
import { parseInstagramUrl } from '@/lib/instagram'

/** Turn the CMS `reels` array into player data, dropping links that aren't Instagram. */
export function toReels(raw: unknown): ReelData[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((r: any) => parseInstagramUrl(r?.url))
    .map((r: any) => ({
      url: r.url,
      coverUrl: typeof r.cover === 'object' ? r.cover?.url ?? null : null,
      caption: r.caption || null,
    }))
}

/**
 * A row of reels. On wide screens they sit side by side; on phones the row
 * scrolls sideways and snaps, like Instagram itself.
 */
export function ReelsStrip({
  reels,
  title = 'Watch',
  lede,
  label,
  tone = 'light',
}: {
  reels: ReelData[]
  title?: string
  lede?: string
  label?: string
  tone?: 'light' | 'dark'
}) {
  if (reels.length === 0) return null
  return (
    <div className={`reels reels--${tone}`}>
      <div className="reels__head" data-reveal>
        <h2 className="reels__title">{title}</h2>
        {lede && <p className="reels__lede">{lede}</p>}
      </div>
      <ul className={`reels__row${reels.length === 1 ? ' reels__row--single' : ''}`}>
        {reels.map((r, i) => (
          <li key={`${r.url}-${i}`} className="reels__item" data-reveal data-reveal-delay={i % 4}>
            <InstagramReel reel={r} label={label} />
          </li>
        ))}
      </ul>
    </div>
  )
}
