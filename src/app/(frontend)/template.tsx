import React from 'react'

// Re-mounts on every navigation, so each page fades in as you move around the site.
export default function FrontendTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>
}
