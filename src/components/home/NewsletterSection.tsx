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

function issueLabel(nl: Newsletter) {
  return nl.issueName || new Date(nl.publishedDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

/** Drop the repeated "IC-YEC Newsletter - Spring 2026" prefix: the issue name already says it. */
function cleanTitle(title: string, issue: string) {
  const t = title.replace(/^IC-YEC\s+Newsletter\s*[-–:]\s*/i, '').trim()
  return !t || t.toLowerCase() === issue.toLowerCase() ? null : t
}

export function NewsletterSection({ title, subtitle, signupUrl, buttonLabel, showArchive, recentNewsletters }: Props) {
  const label = buttonLabel ?? 'Subscribe'
  const issues = showArchive ? recentNewsletters : []

  return (
    <section id="newsletter" className="newsletter">
      <div className="container">
        <div className={`newsletter__panel${issues.length ? '' : ' newsletter__panel--solo'}`} data-reveal>
          <div className="newsletter__intro">
            <h2 className="newsletter__title">{title}</h2>
            <p className="newsletter__sub">
              {subtitle || 'Open calls, project updates and opportunities, delivered to your inbox.'}
            </p>
            <p className="newsletter__note">New calls reach the list before they are posted anywhere else.</p>
            <div className="newsletter__actions">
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
              <a href="https://www.instagram.com/ic.yec/" target="_blank" rel="noopener noreferrer" className="newsletter__alt">
                Or follow on Instagram <ArrowIcon size={14} direction="up-right" />
              </a>
            </div>
          </div>

          {issues.length > 0 && (
            <div className="newsletter__issues">
              <h3 className="newsletter__issues-title">Past issues</h3>
              <ul>
                {issues.map((nl) => {
                  const issue = issueLabel(nl)
                  const t = cleanTitle(nl.title, issue)
                  return (
                    <li key={nl.id}>
                      <Link href={`/newsletters/${nl.slug}`} className="nl-issue">
                        <span className="nl-issue__name">{issue}</span>
                        <span className="nl-issue__body">
                          {t && <span className="nl-issue__title">{t}</span>}
                          <span className="nl-issue__preview">{nl.preview}</span>
                        </span>
                        <span className="nl-issue__go" aria-hidden="true"><ArrowIcon size={16} /></span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
