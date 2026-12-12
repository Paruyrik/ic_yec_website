import React from 'react'

interface ThemeItem {
  theme: string
  projectCount?: string | null
  participantCount?: string | null
  countriesCount?: string | null
  icon?: string | null
}

interface Props {
  themes: ThemeItem[]
}

const THEME_DEFAULTS: Record<string, { label: string; icon: string; color: string }> = {
  'art':                  { label: 'Art & Culture',         icon: '🎨', color: '#a855f7' },
  'sport':                { label: 'Sport & Health',        icon: '⚽', color: '#22c55e' },
  'emotional-intelligence': { label: 'Emotional Intelligence', icon: '💛', color: '#f59e0b' },
  'training':             { label: 'Training & Education',  icon: '🎓', color: '#3b82f6' },
  'inclusion':            { label: 'Social Inclusion',      icon: '🤝', color: '#ec4899' },
  'digital':              { label: 'Digital & Media',       icon: '💻', color: '#06b6d4' },
  'environment':          { label: 'Environment',           icon: '🌿', color: '#16a34a' },
}

export function ThemeImpactGrid({ themes }: Props) {
  if (themes.length === 0) return null

  return (
    <section className="section section--white">
      <div className="container">
        <div className="section-header" data-reveal>
          <div>
            <h2 className="section-header__title">Impact by theme</h2>
            <p className="section-header__lede">How our work adds up across the areas we focus on.</p>
          </div>
        </div>

        <ul className="theme-grid">
          {themes.map((t, i) => {
            const defaults = THEME_DEFAULTS[t.theme] ?? { label: t.theme, icon: '⭐', color: 'var(--color-primary)' }
            const rows = [
              t.projectCount && { label: 'projects', value: t.projectCount },
              t.participantCount && { label: 'participants', value: t.participantCount },
              t.countriesCount && { label: 'countries', value: t.countriesCount },
            ].filter(Boolean) as { label: string; value: string }[]
            return (
              <li key={t.theme} className="theme-card" data-reveal data-reveal-delay={i % 4}>
                <span className="theme-card__icon" aria-hidden="true">{t.icon ?? defaults.icon}</span>
                <h3 className="theme-card__title">{defaults.label}</h3>
                {rows.length > 0 && (
                  <dl className="theme-card__stats">
                    {rows.map((r) => (
                      <div key={r.label}><dt>{r.label}</dt><dd data-count>{r.value}</dd></div>
                    ))}
                  </dl>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
