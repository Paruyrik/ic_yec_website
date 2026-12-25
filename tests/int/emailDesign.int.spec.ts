import { describe, expect, it } from 'vitest'
import { cleanDesign, designUnfilled, emailHtml, emailText, fillDesign, PLAIN, readableColor, readDetails, splitClosing } from '@/lib/emailDesign'
import { DEFAULT_SIGNATURE, letterHtml, letterText } from '@/lib/partnerTemplate'

const signature = { ...DEFAULT_SIGNATURE, name: 'Anna Rossi' }
const design = cleanDesign({
  style: 'designed', picture: 'routes', color: '#3D3785', headline: 'Hello {{organisation}}',
  details: 'Where: Yerevan\nJust a note', buttonLabel: 'Read more', buttonLink: 'ic-yec.com/projects',
})

describe('designed partner emails', () => {
  it('shows the banner, details, button and signature', () => {
    const html = emailHtml({ body: 'Dear Bo', design: fillDesign(design, { organisation: 'Lab' }), signature })
    for (const part of ['Hello Lab', 'https://ic-yec.com/email/pictures/routes.png', 'Yerevan', 'href="https://ic-yec.com/projects"', 'Read more', 'Dear Bo', 'Anna Rossi']) {
      expect(html).toContain(part)
    }
  })

  it('keeps a plain letter plain', () => {
    const html = emailHtml({ body: 'Dear Bo', design: { ...design, style: 'plain' }, signature })
    expect(html).not.toContain('pictures/')
    expect(html).not.toContain('Hello')
  })

  it('finds placeholders that are not filled in, but only when they are shown', () => {
    expect(designUnfilled(design)).toBe(true)
    expect(designUnfilled(fillDesign(design, { organisation: 'Lab' }))).toBe(false)
    expect(designUnfilled({ ...design, style: 'plain' })).toBe(false)
  })

  it('drops unsafe values', () => {
    const bad = cleanDesign({ style: 'designed', picture: 'own', imageUrl: 'javascript:alert(1)', color: 'red;x:y', headline: '<script>', buttonLabel: 'x', buttonLink: 'javascript:alert(1)' })
    const html = emailHtml({ body: 'b', design: bad, signature })
    expect(bad.imageUrl).toBe('')
    expect(bad.color).toBe(PLAIN.color)
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('href="javascript:')
    expect(cleanDesign(null)).toEqual(PLAIN)
  })

  it('darkens light colours only', () => {
    expect(readableColor('#3D3785')).toBe('#3d3785')
    expect(readableColor('#ffee00')).not.toBe('#ffee00')
  })

  it('reads details and keeps times and links whole', () => {
    expect(readDetails('Time: 18:00\nhttps://ic-yec.com')).toEqual([{ label: 'Time', value: '18:00' }, { label: '', value: 'https://ic-yec.com' }])
  })

  it('puts the details and button before the closing', () => {
    const html = emailHtml({ body: 'Dear Bo,\n\nHello.\n\nBest regards,\nAnna\nIC-YEC', design, signature })
    expect(html.indexOf('Read more')).toBeLessThan(html.indexOf('Best regards'))
    expect(splitClosing('Dear Bo,\nhow are you?')).toEqual(['Dear Bo,\nhow are you?', ''])
    expect(splitClosing('Hi\n\nA last sentence without a closing.')[1]).toBe('')
  })

  it('has a plain-text version', () => {
    const text = emailText({ body: 'See **this**', design, signature })
    expect(text).toContain('See this')
    expect(text).toContain('Read more: https://ic-yec.com/projects')
  })
})

describe('message formatting', () => {
  it('makes bold text, lists, headings and links', () => {
    const html = letterHtml('We need:\n- **one**\n- two\n\n## Next\n\n[our site](https://ic-yec.com/a_b)')
    expect(html).toContain('<strong>one</strong></li>')
    expect(html.match(/<li/g)).toHaveLength(2)
    expect(html).toContain('>Next</p>')
    expect(html).toMatch(/<a href="https:\/\/ic-yec\.com\/a_b"[^>]*>our site<\/a>/)
  })

  it('leaves other text alone and escapes it', () => {
    expect(letterHtml('2 ** 3 <b> [a](javascript:x)')).toContain('2 ** 3 &lt;b&gt; [a](javascript:x)')
    expect(letterText('## Hi\n[a](https://b.com)')).toBe('Hi\na (https://b.com)')
  })
})
