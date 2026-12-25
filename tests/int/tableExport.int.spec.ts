import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { toCsv, toXlsx } from '@/lib/tableExport'

type Row = { name: string; phone: string; age: number | null; born: Date }
const rows: Row[] = [
  { name: 'Անի "A" <b>', phone: '+374 91 123456', age: 24, born: new Date(2001, 2, 5) },
  { name: '=HYPERLINK("http://x")', phone: '-1+1', age: null, born: new Date(2000, 0, 1) },
]
const columns = [
  { label: 'Name', value: (r: Row) => r.name },
  { label: 'Phone', value: (r: Row) => r.phone },
  { label: 'Age', value: (r: Row) => r.age },
  { label: 'Born', value: (r: Row) => r.born },
]

describe('table export', () => {
  it('keeps names and phone numbers readable in CSV, and stops formulas', () => {
    const csv = toCsv(rows, columns)
    expect(csv.startsWith('\uFEFF"Name","Phone"')).toBe(true)
    expect(csv).toContain('"Անի ""A"" <b>","+374 91 123456","24","2001-03-05"')
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")","'-1+1",""`)
  })

  it('writes a valid sheet with text, numbers and dates', async () => {
    const zip = await JSZip.loadAsync(await toXlsx(rows, columns))
    const sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(new DOMParser().parseFromString(sheet, 'application/xml').querySelector('parsererror')).toBeNull()
    expect(sheet).toContain('Անի &quot;A&quot; &lt;b&gt;')
    expect(sheet).toContain('<v>24</v>')
    expect(sheet).toContain('<c s="2"><v>36526</v></c>') // 1 January 2000
    expect(sheet).not.toContain('<f>')
  })
})
