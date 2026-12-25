const KEY = 'partner-emails-start'

type Start = { partnerIds: number[]; /** Open with the template that asks for a PIF */ pif: boolean }

/** Opens the email page with these partners already selected. */
export function startPartnerEmail(start: Start) {
  sessionStorage.setItem(KEY, JSON.stringify(start))
  window.location.assign('/admin/partner-emails')
}

/** What the Partners screen asked for. Can be read once. */
export function takePartnerEmailStart(): Start | null {
  const raw = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  return raw ? (JSON.parse(raw) as Start) : null
}
