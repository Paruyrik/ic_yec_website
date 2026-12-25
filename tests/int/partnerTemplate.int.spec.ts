import { describe, expect, it } from 'vitest'
import { cleanSignature, DEFAULT_SIGNATURE, fillTemplate, findPlaceholders, hasUnfilled, letterHtml, parseContactList, signatureHtml, signatureText } from '@/lib/partnerTemplate'

describe('partner email templates', () => {
  it('fills in known values and leaves empty ones visible', () => {
    const out = fillTemplate('Dear {{firstName}} from {{ country }}', { firstName: 'Anna', country: ' ' })
    expect(out).toBe('Dear Anna from {{ country }}')
    expect(hasUnfilled(out)).toBe(true)
  })

  it('inserts values literally', () => {
    expect(fillTemplate('{{organisation}}', { organisation: "A $& B" })).toBe('A $& B')
  })

  it('lists each placeholder once', () => {
    expect(findPlaceholders('{{project}}', '{{firstName}} {{project}}')).toEqual(['project', 'firstName'])
  })

  it('escapes HTML and links addresses without the final full stop', () => {
    const html = letterHtml('Hi <b>\n\nSee https://ic-yec.com/a?b=1&c=2.')
    expect(html).toContain('Hi &lt;b&gt;')
    expect(html).toContain('<a href="https://ic-yec.com/a?b=1&amp;c=2">https://ic-yec.com/a?b=1&amp;c=2</a>.')
  })
})

describe('pasted contact lists', () => {
  it('reads tabs, semicolons and commas and skips a header row', () => {
    const { rows, badLines } = parseContactList(
      'Organisation\tFirst name\tLast name\tEmail\tCountry\nYouth Lab\tAnna\tRossi\tAnna@Example.org\tItaly\nB; Bo; ; bo@example.org\nC, Cy, D, cy@example.org, Spain',
    )
    expect(badLines).toEqual([])
    expect(rows.map((r) => r.email)).toEqual(['anna@example.org', 'bo@example.org', 'cy@example.org'])
    expect(rows[0]).toMatchObject({ organisation: 'Youth Lab', firstName: 'Anna', lastName: 'Rossi', country: 'Italy' })
  })

  it('reports lines it cannot use', () => {
    expect(parseContactList('Lab, Anna, Rossi, not-an-address').badLines).toHaveLength(1)
  })
})

describe('email signature', () => {
  it('shows filled fields and leaves out empty ones', () => {
    const s = cleanSignature({ ...DEFAULT_SIGNATURE, name: 'Anna Rossi', phone: ' +39 000 ', facebook: null })
    const html = signatureHtml(s)
    expect(html).toContain('Anna Rossi')
    expect(html).toContain('+39 000<')
    expect(html).toContain('Instagram')
    expect(html).not.toContain('Facebook')
    expect(signatureText(s)).toContain('+39 000')
  })

  it('escapes text and only makes web links', () => {
    const html = signatureHtml({ ...DEFAULT_SIGNATURE, name: '<img src=x>', website: 'javascript:alert(1)', instagram: 'a.com/"onclick="x' })
    expect(html).not.toContain('<img src=x>')
    expect(html).not.toContain('href="javascript:')
    expect(html).not.toContain('"onclick="')
  })
})
