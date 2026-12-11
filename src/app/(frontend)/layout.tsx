import React from 'react'
import { Unbounded, Onest, Noto_Sans_Armenian } from 'next/font/google'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { CookieBanner } from '@/components/ui/CookieBanner'
import { RevealObserver } from '@/components/motion/RevealObserver'
import './styles.css'

// All three are variable fonts. Load them without a `weight` list so Google
// returns one file per subset. Listing static weights makes Google repeat the
// same file URL for every weight, which breaks Turbopack's font loader on
// Vercel ("next/font/google queries have exactly one entry").
const display = Unbounded({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-display',
  display: 'swap',
})

const text = Onest({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-text',
  display: 'swap',
})

const armenian = Noto_Sans_Armenian({
  subsets: ['armenian'],
  variable: '--font-armenian',
  display: 'swap',
})

export const metadata = {
  title: 'IC-YEC - International Center for Youth Empowerment Cooperation',
  description:
    'Erasmus+ accredited NGO supporting non-formal education, youth mobility, and European cooperation.',
  icons: {
    icon: '/YEC-circle.png',
    apple: '/YEC-circle.png',
  },
}

export const viewport = {
  themeColor: '#1C1947',
}

export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${armenian.variable}`}>
      <body style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <a href="#main" className="skip-link">Skip to content</a>
        <Header />
        <main id="main" style={{ flex: 1 }}>{children}</main>
        <Footer />
        <CookieBanner />
        <RevealObserver />
      </body>
    </html>
  )
}
