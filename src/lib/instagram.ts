/**
 * Instagram links pasted into the admin come in many shapes
 * (instagram.com/reel/ID, /p/ID, /ic.yec/reel/ID/?igsh=...). Reduce them to
 * the post kind and short code that the embed player needs.
 */
export function parseInstagramUrl(url?: string | null): { kind: 'reel' | 'p'; code: string } | null {
  if (!url) return null
  const m = String(url).trim().match(/instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,})/i)
  if (!m) return null
  return { kind: m[1].toLowerCase().startsWith('reel') ? 'reel' : 'p', code: m[2] }
}

export const instagramPermalink = (r: { kind: string; code: string }) => `https://www.instagram.com/${r.kind}/${r.code}/`
export const instagramEmbedUrl = (r: { kind: string; code: string }) => `https://www.instagram.com/${r.kind}/${r.code}/embed/`
