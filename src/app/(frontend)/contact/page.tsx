import Link from 'next/link'
import { getPayloadClient } from '@/lib/payloadClient'
import { getLocale, localStr } from '@/lib/locale'
import ContactForm from './ContactForm'
import { PageHero } from '@/components/ui/PageHero'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

const SOCIAL_ORDER: { key: string; label: string }[] = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook',  label: 'Facebook' },
  { key: 'linkedin',  label: 'LinkedIn' },
  { key: 'youtube',   label: 'YouTube' },
  { key: 'tiktok',    label: 'TikTok' },
]

export const metadata = {
  title: 'Contact IC-YEC',
  description: 'Get in touch with the International Center for Youth Empowerment Cooperation.',
}

export default async function ContactPage() {
  const locale = await getLocale()
  const payload = await getPayloadClient()
  const settings = (await payload
    .getCachedGlobal({ slug: 'site-settings' as any })
    .catch(() => null)) as any

  const contact = settings?.contact ?? {}
  const social = contact.social ?? {}
  const email: string | null = contact.email ?? null
  const phone: string | null = contact.phone ?? null
  const address = localStr(contact.address, locale)

  const socialLinks = SOCIAL_ORDER
    .map(({ key, label }) => ({ label, url: social[key] as string | undefined }))
    .filter((s): s is { label: string; url: string } => Boolean(s.url))

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Contact' }]}
        title="Get in touch"
        lede="Questions about a project, a partnership, or your application? Send us a message and we will reply within a few working days."
        narrow
      />

      <section className="section section--paper">
        <div className="container contact-grid">
          {/* Contact details */}
          {(
            <aside className="contact-details" data-reveal>
              {email && (
                <a className="contact-item" href={`mailto:${email}`}>
                  <span className="contact-item__label">Email</span>
                  <span className="contact-item__value">{email}</span>
                </a>
              )}
              {phone && (
                <a className="contact-item" href={`tel:${phone.replace(/\s+/g, '')}`}>
                  <span className="contact-item__label">Phone</span>
                  <span className="contact-item__value">{phone}</span>
                </a>
              )}
              {address && (
                <div className="contact-item">
                  <span className="contact-item__label">Office</span>
                  <span className="contact-item__value" style={{ whiteSpace: 'pre-line' }}>{address}</span>
                </div>
              )}
              {socialLinks.length > 0 && (
                <div className="contact-item">
                  <span className="contact-item__label">Follow us</span>
                  <div className="chips" style={{ marginTop: 8 }}>
                    {socialLinks.map((s) => (
                      <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" className="badge badge--purple">{s.label}</a>
                    ))}
                  </div>
                </div>
              )}
              <div className="contact-item contact-item--quiet">
                <span className="contact-item__label">Applied for a project?</span>
                <Link href="/track" className="card__link">Track your application <ArrowIcon size={14} /></Link>
              </div>
            </aside>
          )}

          {/* Message form */}
          <div className="panel" data-reveal data-reveal-delay="1">
            <h2 className="panel__title">Send a message</h2>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  )
}
