import Image from 'next/image'
import Link from 'next/link'
import { getPayloadClient } from '@/lib/payloadClient'
import { getLocale, localStr } from '@/lib/locale'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

type FooterLink = { label: string; url: string; external?: boolean }
type FooterColumn = { heading: string; links: FooterLink[] }

// Built-in defaults — used when the CMS footer columns are left empty.
const DEFAULT_COLUMNS: FooterColumn[] = [
  {
    heading: 'Organisation',
    links: [
      { label: 'About IC-YEC', url: '/about' },
      { label: 'Our Projects', url: '/projects' },
      { label: 'News', url: '/news' },
      { label: 'Partner with us', url: '/partners' },
    ],
  },
  {
    heading: 'Programmes',
    links: [
      { label: 'Open Calls', url: '/open-calls' },
      { label: 'Youth Exchanges', url: '/open-calls?type=youth-exchange' },
      { label: 'ESC Volunteering', url: '/open-calls?type=esc-volunteering' },
      { label: 'Training Courses', url: '/open-calls?type=training-course' },
    ],
  },
  {
    heading: 'Connect',
    links: [
      { label: 'Contact Us', url: '/contact' },
      { label: 'Track my application', url: '/track' },
      { label: 'FAQ', url: '/faq' },
    ],
  },
]

const DEFAULT_TAGLINE =
  'International Center for Youth Empowerment Cooperation - supporting non-formal ' +
  'education and youth mobility through art, sport, digital skills, and intercultural exchange.'

// Order + labels for the social links group.
const SOCIAL_ORDER: { key: string; label: string }[] = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook',  label: 'Facebook' },
  { key: 'linkedin',  label: 'LinkedIn' },
  { key: 'youtube',   label: 'YouTube' },
  { key: 'tiktok',    label: 'TikTok' },
]

export async function Footer() {
  const locale = await getLocale()
  const payload = await getPayloadClient()
  const settings = (await payload
    .getCachedGlobal({ slug: 'site-settings' as any })
    .catch(() => null)) as any

  const contact = settings?.contact ?? {}
  const footerCfg = settings?.footer ?? {}
  const social = contact.social ?? {}

  const tagline = localStr(footerCfg.tagline, locale) || DEFAULT_TAGLINE
  const email: string | null = contact.email ?? null

  // Use CMS columns if any are configured, otherwise the built-in defaults.
  const cmsColumns = (footerCfg.columns ?? []).filter((c: any) => localStr(c?.heading, locale))
  const columns: FooterColumn[] = cmsColumns.length
    ? cmsColumns.map((c: any) => ({
        heading: localStr(c.heading, locale),
        links: (c.links ?? []).map((l: any) => ({
          label: localStr(l.label, locale),
          url: l.url as string,
          external: Boolean(l.external),
        })),
      }))
    : DEFAULT_COLUMNS

  // Only show social links that actually have a URL set.
  const socialLinks = SOCIAL_ORDER
    .map(({ key, label }) => ({ label, url: social[key] as string | undefined }))
    .filter((s): s is { label: string; url: string } => Boolean(s.url))

  const instagram = socialLinks.find((l) => l.label === 'Instagram')

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-cta" data-reveal>
          <h2 className="footer-cta__title">Your next summer could be somewhere new.</h2>
          <div className="footer-cta__actions">
            <Link href="/open-calls" className="btn btn-primary">See open calls <ArrowIcon /></Link>
            {instagram && (
              <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline-white">
                Follow on Instagram <ArrowIcon direction="up-right" />
              </a>
            )}
          </div>
        </div>

        <div className="footer-grid">
          <div className="footer-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Image src="/white-logo.png" alt="" width={40} height={40} style={{ width: 40, height: 40, objectFit: 'contain' }} />
              <span className="footer-brand__name">IC-YEC</span>
            </div>
            <p className="footer-brand__tagline">{tagline}</p>
            {email && <a href={`mailto:${email}`} className="footer-link footer-brand__email">{email}</a>}
            {socialLinks.length > 0 && (
              <ul className="footer-social" aria-label="Social media">
                {socialLinks.map((s) => (
                  <li key={s.label}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="footer-social__link">{s.label}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {columns.map((column) => (
            <nav key={column.heading} className="footer-col" aria-label={column.heading}>
              <span className="footer-col__heading">{column.heading}</span>
              {column.links.map((link) => (
                <Link
                  key={`${link.label}-${link.url}`}
                  href={link.url}
                  className="footer-link"
                  {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} IC-YEC, Yerevan</span>
          <span>
            Official representative of{' '}
            <a href="https://masterpeace.org" target="_blank" rel="noopener noreferrer" className="footer-link" style={{ fontWeight: 600 }}>
              Masterpeace
            </a>
          </span>
        </div>
      </div>
    </footer>
  )
}
