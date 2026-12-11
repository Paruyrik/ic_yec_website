'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Project } from '@/payload-types'
import { deriveProjectStatus, type ProjectFilters } from '@/lib/projects'
import { loadMoreProjects } from '@/app/(frontend)/projects/actions'

// ── helpers ────────────────────────────────────────────────────────────────────

function localStr(val: unknown): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  return (val as any)?.en ?? ''
}

function dateRange(p: Project): string {
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
  if (p.startDate && p.endDate) return `${fmt(p.startDate as string)} – ${fmt(p.endDate as string)}`
  if (p.startDate) return `From ${fmt(p.startDate as string)}`
  return ''
}

const STATUS_LABEL: Record<string, string> = {
  ongoing:   'Happening now',
  completed: 'Completed',
  upcoming:  'Upcoming',
}

const ROLE_LABEL: Record<string, string> = {
  coordinator: 'Coordinated by IC-YEC',
  partner:     'Partner project',
}

const THEME_LABEL: Record<string, string> = {
  art: 'Art',
  sport: 'Sport',
  'emotional-intelligence': 'Emotional intelligence',
  training: 'Training',
  inclusion: 'Inclusion',
  digital: 'Digital',
  environment: 'Environment',
}

// ── card ────────────────────────────────────────────────────────────────────────

function ProjectCard({ p, index }: { p: any; index: number }) {
  const title    = localStr(p.title)
  const summary  = localStr(p.summary)
  const statusKey = deriveProjectStatus(p.startDate, p.endDate)
  const themes: string[] = Array.isArray(p.theme) ? p.theme : p.theme ? [p.theme] : []
  const countries: string[] = (p.countries ?? []).map((c: any) => c.country).filter(Boolean)
  const coverUrl = p.coverImage?.url ?? null
  const role = ROLE_LABEL[p.projectRole as string] ?? null
  const when = dateRange(p)
  const where = countries.length > 0 ? `${countries.slice(0, 3).join(', ')}${countries.length > 3 ? ` +${countries.length - 3}` : ''}` : ''

  return (
    <Link href={`/projects/${p.slug}`} className="card project-tile" data-reveal data-reveal-delay={index % 3}>
      <div
        className={`card__poster${coverUrl ? ' card__poster--image' : ' project-tile__blank'}`}
        style={coverUrl ? ({ '--poster': `url(${coverUrl})` } as React.CSSProperties) : undefined}
      >
        {!coverUrl && <span className="project-tile__initial" aria-hidden="true">{title.slice(0, 1)}</span>}
      </div>

      <div className="card__body">
        <div className="card__meta">
            <span className={`project-tile__status project-tile__status--${statusKey}`}>
              {statusKey === 'ongoing' && <span className="dot dot--pulse" />}
              {STATUS_LABEL[statusKey]}
            </span>
            {themes.slice(0, 2).map((t) => <span key={t} className="badge badge--purple">{THEME_LABEL[t] ?? t}</span>)}
            {role && <span className="badge project-tile__role">{role}</span>}
        </div>
        <h3 className="card__title">{title}</h3>
        {summary && <p className="card__desc">{summary.slice(0, 120)}{summary.length > 120 ? '…' : ''}</p>}
        {(when || where || p.participants > 0) && (
          <dl className="project-tile__facts">
            {when && <div><dt>When</dt><dd>{when}</dd></div>}
            {where && <div><dt>Where</dt><dd>{where}</dd></div>}
            {p.participants > 0 && <div><dt>People</dt><dd>{p.participants}</dd></div>}
          </dl>
        )}
      </div>
    </Link>
  )
}

// ── infinite-scroll grid ────────────────────────────────────────────────────────

export function ProjectsGrid({
  initialProjects,
  initialTotalPages,
  filters,
  hasFilter,
}: {
  initialProjects: Project[]
  initialTotalPages: number
  filters: ProjectFilters
  hasFilter: boolean
}) {
  const [projects, setProjects] = useState<Project[]>(initialProjects)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(initialTotalPages)
  const [loading, setLoading] = useState(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  // Reset when the server re-renders with new filters / initial data.
  useEffect(() => {
    setProjects(initialProjects)
    setPage(1)
    setTotalPages(initialTotalPages)
  }, [initialProjects, initialTotalPages])

  const hasMore = page < totalPages

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return
    setLoading(true)
    const next = page + 1
    try {
      const { docs, totalPages: tp } = await loadMoreProjects(next, filters)
      setProjects((prev) => {
        const seen = new Set(prev.map((p) => p.id))
        return [...prev, ...docs.filter((d) => !seen.has(d.id))]
      })
      setTotalPages(tp)
      setPage(next)
    } finally {
      setLoading(false)
    }
  }, [loading, hasMore, page, filters])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore()
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [loadMore, hasMore])

  if (projects.length === 0) {
    return (
      <div className="empty-panel">
        <p>
          {hasFilter
            ? 'No projects match these filters. Try another theme or clear the search.'
            : 'No projects published yet.'}
        </p>
        {hasFilter && <Link href="/projects#projects-grid" className="btn btn-outline-primary">Clear filters</Link>}
      </div>
    )
  }

  return (
    <>
      <div className="grid-3">
        {projects.map((p, i) => (
          <ProjectCard key={p.id} p={p} index={i} />
        ))}
      </div>

      {/* Sentinel + loading state */}
      {hasMore && (
        <div ref={sentinelRef} style={{ height: 1 }} aria-hidden />
      )}
      {loading && (
        <div className="grid-3" style={{ marginTop: 24 }} aria-label="Loading more projects">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton-card" />)}
        </div>
      )}
    </>
  )
}
