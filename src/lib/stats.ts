// Impact numbers are typed into Site Settings by hand ("23+ projects"), while
// other parts of the site count the real records. When a new project is added
// the hand-typed number goes stale and pages disagree (23+ on one page, 24 on
// another). Never show fewer projects than the site itself lists.

type Stat = { value?: unknown; label?: unknown; [key: string]: unknown }

const PROJECT_LABEL = /project/i

function labelText(label: unknown): string {
  if (typeof label === 'string') return label
  if (label && typeof label === 'object') return String((label as Record<string, unknown>).en ?? '')
  return ''
}

/** Raise any "N+ projects" stat to at least the real project count. */
export function withLiveProjectCount<T extends Stat>(stats: T[], projectCount: number): T[] {
  if (!projectCount) return stats
  return stats.map((s) => {
    if (!PROJECT_LABEL.test(labelText(s.label))) return s
    const raw = String(s.value ?? '')
    const n = Number.parseInt(raw.replace(/[^\d]/g, ''), 10)
    if (Number.isNaN(n) || n >= projectCount) return s
    return { ...s, value: `${projectCount}${raw.includes('+') ? '+' : ''}` }
  })
}
