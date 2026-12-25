'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import './crm.css'

const LINKS = [
  { href: '/admin/collections/partners', label: 'Partners' },
  { href: '/admin/collections/registrations', label: 'Applicants' },
  { href: '/admin/partner-emails', label: 'Email partners' },
]

/** The everyday screens, at the top of the admin menu. */
export function AdminShortcuts() {
  const pathname = usePathname()
  return (
    <div className="crm-shortcuts">
      {LINKS.map(({ href, label }) => (
        <Link key={href} href={href} className="nav__link" aria-current={pathname === href ? 'page' : undefined}>
          <span className="nav__link-label">{label}</span>
        </Link>
      ))}
    </div>
  )
}
