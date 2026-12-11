import React from 'react'
import { Unbounded, Onest, Noto_Sans_Armenian } from 'next/font/google'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { CookieBanner } from '@/components/ui/CookieBanner'
import { RevealObserver } from '@/components/motion/RevealObserver'
import './styles.css'

const display = Unbounded({
  subsets: ['latin', 'cyrillic'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
})

const text = Onest({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-text',
  display: 'swap',
})

const armenian = Noto_Sans_Armenian({
  subsets: ['armenian'],
  weight: ['400', '500', '600', '700'],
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
