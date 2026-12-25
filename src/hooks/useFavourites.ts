'use client'

import { useCallback, useEffect, useState } from 'react'

const KEY = 'ic-yec-favs-all'

/** Applicants starred in this browser. */
export function useFavourites() {
  const [favs, setFavs] = useState<Set<string>>(new Set())

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setFavs(new Set((JSON.parse(raw) as unknown[]).map(String)))
    } catch {}
  }, [])

  const toggle = useCallback((id: number) => {
    setFavs((prev) => {
      const next = new Set(prev)
      if (!next.delete(String(id))) next.add(String(id))
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]))
      } catch {}
      return next
    })
  }, [])

  const isFav = useCallback((id: number) => favs.has(String(id)), [favs])
  return { toggle, isFav }
}
