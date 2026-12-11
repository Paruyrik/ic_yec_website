'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { ArrowIcon } from '@/components/ui/ArrowIcon'

const NAV_LINKS = [
  { href: '/projects',   label: 'Projects' },
  { href: '/open-calls', label: 'Open calls' },
  { href: '/news',       label: 'News' },
  { href: '/about',      label: 'About' },
  { href: '/faq',        label: 'FAQ' },
  { href: '/contact',    label: 'Contact' },
]

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()

  useEffect(() => { setOpen(false) }, [pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey) }
  }, [open])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container site-header__inner">
          <Link href="/" className="site-header__brand" aria-label="IC-YEC home">
            <Image src="/white-logo.png" alt="" width={40} height={40} priority className="site-header__logo" />
            <span className="site-header__name">IC-YEC</span>
          </Link>

          <nav className="nav-desktop" aria-label="Main">
            {NAV_LINKS.map((link) => {
              const active = isActive(pathname, link.href)
              return (
                <Link key={link.href} href={link.href} className={`nav-link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                  {link.label}
                </Link>
              )
            })}
          </nav>

          <div className="site-header__actions">
            <Link href="/open-calls" className="btn btn-primary site-header__cta">
              Apply now
            </Link>
            <button
              className="nav-hamburger"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-nav"
            >
              <span className={`burger${open ? ' is-open' : ''}`} aria-hidden="true"><span /><span /></span>
            </button>
          </div>
        </div>
      </header>

      <div id="mobile-nav" className={`mobile-nav-overlay${open ? ' open' : ''}`} aria-hidden={!open}>
        <nav aria-label="Mobile" className="mobile-nav__links">
          {NAV_LINKS.map((link, i) => (
            <Link
              key={link.href}
              href={link.href}
              className={`mobile-nav-link${isActive(pathname, link.href) ? ' is-active' : ''}`}
              style={{ transitionDelay: open ? `${80 + i * 45}ms` : '0ms' }}
              tabIndex={open ? 0 : -1}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <Link href="/open-calls" className="btn btn-primary mobile-nav__cta" tabIndex={open ? 0 : -1}>
          See open calls <ArrowIcon />
        </Link>
      </div>
    </>
  )
}
