import { NextRequest, NextResponse } from 'next/server'
import { createLocalReq } from 'payload'
import type { PayloadRequest, Where } from 'payload'
import { requireUser } from '@/lib/requireUser'
import JSZip from 'jszip'

// ── CSV helper ────────────────────────────────────────────────────────────────

function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0]!)
  const escape  = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n')
}

// ── Private files ─────────────────────────────────────────────────────────────

/**
 * Reads a file from the private `documents` collection through its storage
 * handler, in-process. Fetching /api/documents/file/... from the server gets a
 * 403, since that request has no login cookie, and forwarding the cookie could
 * leak it to another host. This skips access control: check the login first.
 */
async function readDocument(req: PayloadRequest, doc: { id: string | number; filename: string }) {
  const { handlers = [] } = req.payload.collections.documents.config.upload
  for (const handler of handlers) {
    const res = await handler(req, { doc, params: { collection: 'documents', filename: doc.filename } })
    if (!res) continue
    if (!res.ok) throw new Error(`File storage answered ${res.status}`)
    return res.arrayBuffer()
  }
  throw new Error('No storage handler returned the file')
}

// ── Route ────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const { payload, user, denied } = await requireUser(req)
  if (denied) return denied

  const sp         = req.nextUrl.searchParams
  const openCallId = sp.get('openCallId') ?? undefined
  const status     = sp.get('status')     ?? undefined
  const format     = sp.get('format')     ?? 'csv'
  const idsParam   = sp.get('ids')        ?? undefined

  // Build where clause
  const conditions: Where[] = []
  if (idsParam) {
    const ids = idsParam.split(',').map((s) => s.trim()).filter(Boolean)
    if (ids.length) conditions.push({ id: { in: ids } })
  }
  if (openCallId) conditions.push({ openCall: { equals: openCallId } })
  if (status)     conditions.push({ status:   { equals: status } })
  const where: Where | undefined = conditions.length === 0 ? undefined
    : conditions.length === 1 ? conditions[0]
    : { and: conditions }

  const { docs } = await payload.find({
    collection: 'registrations',
    where,
    limit: 1000,
    depth: 1,
  })

  // ── CSV export ──────────────────────────────────────────────────────────

  if (format === 'csv') {
    const rows = docs.map((r: any) => ({
      id:               r.id,
      applicantName:    r.applicantName,
      email:            r.email,
      phone:            r.phone ?? '',
      country:          r.country,
      dateOfBirth:      r.dateOfBirth ? new Date(r.dateOfBirth).toLocaleDateString('en-GB') : '',
      status:           r.status,
      openCall:         typeof r.openCall === 'object' ? (r.openCall as any)?.title ?? r.openCall?.id : r.openCall,
      motivationLetter: (r.motivationLetter ?? '').replace(/\n/g, ' '),
      submittedAt:      new Date(r.createdAt).toLocaleDateString('en-GB'),
      gdprConsent:      r.gdprConsent ? 'yes' : 'no',
    }))

    return new NextResponse(toCSV(rows), {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="registrations-${Date.now()}.csv"`,
      },
    })
  }

  // ── ZIP of CVs ──────────────────────────────────────────────────────────

  if (format === 'zip') {
    const zip     = new JSZip()
    const fileReq = await createLocalReq({ user }, payload)
    const withCv  = (docs as any[]).filter((r) => r.cv && typeof r.cv === 'object')

    // A few at a time: each CV takes several round trips to the file storage
    for (let i = 0; i < withCv.length; i += 5) {
      await Promise.all(withCv.slice(i, i + 5).map(async (reg) => {
        try {
          const buf  = await readDocument(fileReq, reg.cv)
          const ext  = reg.cv.filename.split('.').pop()
          const name = `${reg.applicantName.replace(/[\s/\\]+/g, '_')}_${reg.id}.${ext}`
          zip.file(name, buf)
        } catch (err) {
          // One unreadable file must not lose the rest of the export
          console.error('[export-registrations] CV left out of ZIP, registration', reg.id, err)
        }
      }))
    }

    const zipBuffer = await zip.generateAsync({ type: 'arraybuffer' })
    return new NextResponse(zipBuffer, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="cvs-${Date.now()}.zip"`,
      },
    })
  }

  return NextResponse.json({ error: `Unknown format: ${format}` }, { status: 400 })
}
