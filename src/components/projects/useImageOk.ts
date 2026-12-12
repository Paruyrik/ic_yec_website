'use client'

import { useEffect, useState } from 'react'

/**
 * False once an image URL fails to load (for example a file removed from
 * storage while the CMS still links it), so the card can show the designed
 * stand-in instead of a blank block or a broken-image icon.
 */
export function useImageOk(url?: string | null) {
  const [ok, setOk] = useState(true)
  useEffect(() => {
    if (!url) return
    let alive = true
    const img = new Image()
    img.onload = () => alive && setOk(true)
    img.onerror = () => alive && setOk(false)
    img.src = url
    return () => { alive = false }
  }, [url])
  return Boolean(url) && ok
}
