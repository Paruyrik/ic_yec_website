import { revalidateTag } from 'next/cache'

// `{ expire: 0 }` expires the cached data at once, so the very next page view
// after a save in the admin shows the change. A named profile ('default'/'max')
// would serve the old version one more time while refreshing in the background.
const NOW = { expire: 0 }

export function revalidateCollection(slug: string) {
  try {
    revalidateTag(`collection-${slug}`, NOW)
  } catch {
    // no-op: revalidateTag is only valid inside a Next.js request context
  }
}

export function revalidateGlobal(slug: string) {
  try {
    revalidateTag(`globals-${slug}`, NOW)
  } catch {
    // no-op: revalidateTag is only valid inside a Next.js request context
  }
}
