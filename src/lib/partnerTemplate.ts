/**
 * Placeholders in partner emails: {{firstName}}, {{organisation}}, and so on.
 * Used by the admin page for the preview and by the server for its final check.
 */

/** Filled in from the partner's own record. */
export const PARTNER_PLACEHOLDERS = ['firstName', 'lastName', 'organisation', 'country', 'role'] as const

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g

/** Every distinct placeholder in the given texts, in order of appearance. */
export function findPlaceholders(...texts: string[]): string[] {
  const names = texts.flatMap((t) => [...t.matchAll(PLACEHOLDER)].map((m) => m[1]!))
  return [...new Set(names)]
}

/** Fills in what is known. Anything empty stays visible as {{name}} so it is noticed. */
export function fillTemplate(text: string, values: Record<string, string | null | undefined>): string {
  return text.replace(PLACEHOLDER, (whole, name: string) => values[name]?.trim() || whole)
}

/** True when a placeholder, or half of one, is still in the text. */
export function hasUnfilled(text: string): boolean {
  return /\{\{|\}\}/.test(text)
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Plain letter HTML, so it reads like an email someone typed and not like a newsletter. */
export function letterHtml(body: string): string {
  const paragraphs = body.trim().split(/\n{2,}/).map((p) => {
    const html = escapeHtml(p)
      .replace(/https?:\/\/[^\s<]*[^\s<.,;:!?)]/g, (url) => `<a href="${url}">${url}</a>`)
      .replace(/\n/g, '<br>')
    return `<p style="margin:0 0 14px">${html}</p>`
  })
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222">${paragraphs.join('')}</div>`
}

export type ContactRow = {
  organisation: string
  firstName: string
  lastName: string
  email: string
  country: string
}

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/

/**
 * Reads rows pasted from a spreadsheet: organisation, first name, last name, email, country.
 * Tabs, semicolons and commas all work as separators.
 */
export function parseContactList(text: string): { rows: ContactRow[]; badLines: string[] } {
  const rows: ContactRow[] = []
  const badLines: string[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ','
    const [organisation = '', firstName = '', lastName = '', email = '', country = ''] =
      line.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1').trim())
    if (organisation && firstName && EMAIL.test(email)) {
      rows.push({ organisation, firstName, lastName, email: email.toLowerCase(), country })
    } else if (i > 0 || !/e-?mail/i.test(line)) {
      // A first line with the word "email" and no address is a header row.
      badLines.push(line.trim())
    }
  })
  return { rows, badLines }
}
