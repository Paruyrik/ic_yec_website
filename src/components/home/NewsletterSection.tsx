import React from 'react'
import Link from 'next/link'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

interface Newsletter {
  id: string
  slug: string
  title: string
  issueName?: string | null
  publishedDate: string
  preview: string
  archiveUrl?: string | null
}

interface Props {
  title: string
  subtitle?: string | null
  signupUrl?: string | null
  buttonLabel?: string | null
  showArchive: boolean
  recentNewsletters: Newsletter[]
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

export function NewsletterSection({ title, subtitle, signupUrl, buttonLabel, showArchive, recentNewsletters }: Props) {
  const label = buttonLabel ?? 'Subscribe'
  const hasArchive = showArchive && recentNewsletters.length > 0

  return (
    <section id="newsletter" className="newsletter">
      <div className="container">
        <div className="newsletter__top" data-reveal>
          <div>
            <h2 className="newsletter__title">{title}</h2>
            {subtitle && <p className="newsletter__sub">{subtitle}</p>}
          </div>
          {signupUrl ? (
            <a href={signupUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              {label} <ArrowIcon direction="up-right" />
            </a>
          ) : (
            // No signup service configured in Site Settings yet: send people to the contact form.
            <Link href="/contact" className="btn btn-primary">
              Ask to join the list <ArrowIcon />
            </Link>
          )}
        </div>

        {hasArchive && (
          <div className="newsletter__grid">
            {recentNewsletters.map((nl, i) => (
              <Link key={nl.id} href={`/newsletters/${nl.slug}`} className="newsletter-card" data-reveal data-reveal-delay={i}>
                <span className="newsletter-card__issue">{nl.issueName ?? formatDate(nl.publishedDate)}</span>
                <span className="newsletter-card__title">{nl.title}</span>
                <p className="newsletter-card__preview">{nl.preview}</p>
                <span className="newsletter-card__more">Read issue <ArrowIcon size={14} /></span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
