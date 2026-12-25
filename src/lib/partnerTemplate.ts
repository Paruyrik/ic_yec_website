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

const SITE = 'https://ic-yec.com'
const link = (href: string, text: string) => `<a href="${href}" style="color:#7670c8;text-decoration:none">${text}</a>`

/**
 * Closes every partner email. The sender's name is already in the letter.
 * Tables and inline styles only, because Outlook ignores most other layout.
 * docs/email-signature.html has the same design for Gmail.
 * Raise ?v= when the logo file changes: Gmail keeps its own copy of each address.
 */
export function signatureHtml(logo = `${SITE}/email/ic-yec-logo.gif?v=3`): string {
  return `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;margin-top:24px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px"><tr>
<td valign="middle" style="padding:0 18px 0 0"><a href="${SITE}"><img src="${logo}" width="96" height="96" alt="IC-YEC" border="0" style="display:block;width:96px;height:96px"></a></td>
<td valign="middle" style="padding:0">
<div style="font-weight:bold">International Center for Youth Empowerment Cooperation</div>
<table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%" style="border-collapse:collapse;margin:7px 0"><tr><td height="4" bgcolor="#ff9c94" style="height:4px;line-height:4px;font-size:1px;background:#ff9c94">&nbsp;</td></tr></table>
<div>${link(SITE, 'ic-yec.com')} &nbsp; ${link('mailto:projects.icyec@gmail.com', 'projects.icyec@gmail.com')}</div>
<div>${link('https://www.instagram.com/ic.yec/', 'Instagram')} &nbsp; ${link('https://www.facebook.com/p/IC-YEC-100079584873064/', 'Facebook')} &nbsp; ${link('https://www.linkedin.com/company/ic-yec/', 'LinkedIn')}</div>
</td></tr></table>`
}

export const SIGNATURE_TEXT = `International Center for Youth Empowerment Cooperation\n${SITE}`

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
