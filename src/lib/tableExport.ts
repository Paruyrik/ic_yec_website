import JSZip from 'jszip'

export type Cell = string | number | Date | null | undefined
export type Column<T> = { label: string; width?: number; value: (row: T) => Cell }

const xml = (s: string) =>
  s
    // Characters that are not allowed in XML make Excel refuse the whole file
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The day on this computer's calendar: in UTC, midnight in Yerevan is still the day before. */
const localDay = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))

const MAX_CELL = 32_767 // Excel's own limit

function xmlCell(value: Cell): string {
  if (value === null || value === undefined || value === '') return '<c/>'
  if (typeof value === 'number') return `<c><v>${value}</v></c>`
  if (value instanceof Date) return `<c s="2"><v>${localDay(value).getTime() / 86_400_000 + 25_569}</v></c>`
  return `<c t="inlineStr" s="3"><is><t xml:space="preserve">${xml(value.slice(0, MAX_CELL))}</t></is></c>`
}

/**
 * A one-sheet Excel file. Values are stored as text, so phone numbers keep
 * their "+" and nothing an applicant typed can run as a formula.
 */
export async function toXlsx<T>(rows: T[], columns: Column<T>[]): Promise<Uint8Array<ArrayBuffer>> {
  const zip = new JSZip()
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const pkg = 'http://schemas.openxmlformats.org/package/2006'
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

  zip.file('[Content_Types].xml', `${head}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`)
  zip.file('_rels/.rels', `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`)
  zip.file('xl/workbook.xml', `${head}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Export" sheetId="1" r:id="rId1"/></sheets></workbook>`)
  zip.file('xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`)
  // Cell styles: 0 plain, 1 bold header, 2 date, 3 text
  zip.file('xl/styles.xml', `${head}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="14" applyNumberFormat="1"/><xf xfId="0" numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>`)

  const widths = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? 18}" customWidth="1"/>`).join('')
  const header = columns.map((c) => `<c t="inlineStr" s="1"><is><t>${xml(c.label)}</t></is></c>`).join('')
  const body = rows.map((r) => `<row>${columns.map((c) => xmlCell(c.value(r))).join('')}</row>`).join('')
  zip.file('xl/worksheets/sheet1.xml', `${head}<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData><row>${header}</row>${body}</sheetData></worksheet>`)

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }) as Promise<Uint8Array<ArrayBuffer>>
}

const PHONE = /^\+[\d\s().-]+$/

function csvCell(value: Cell): string {
  if (value instanceof Date) return `"${localDay(value).toISOString().slice(0, 10)}"`
  let s = String(value ?? '')
  // Spreadsheet apps run a cell that starts like this as a formula
  if (/^[=+\-@\t\r]/.test(s) && typeof value !== 'number' && !PHONE.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

/** Starts with a byte order mark, or Excel garbles Armenian and Russian names. */
export function toCsv<T>(rows: T[], columns: Column<T>[]): string {
  const lines = [columns.map((c) => csvCell(c.label)), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))))]
  return '\uFEFF' + lines.map((l) => l.join(',')).join('\r\n')
}
