import { NextRequest, NextResponse } from 'next/server'
import { createLocalReq } from 'payload'
import type { PayloadRequest } from 'payload'
import { requireUser } from '@/lib/requireUser'
import JSZip from 'jszip'
import { Readable } from 'stream'

export const maxDuration = 60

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

/** A ZIP with the CVs of the applicants in ?ids=1,2,3 */
export async function GET(req: NextRequest) {
  const { payload, user, denied } = await requireUser(req)
  if (denied) return denied

  const ids = (req.nextUrl.searchParams.get('ids') ?? '').split(',').map(Number).filter(Boolean)
  if (!ids.length) return NextResponse.json({ error: 'ids is required' }, { status: 400 })

  const { docs } = await payload.find({
    collection: 'registrations',
    where: { id: { in: ids } },
    limit: 0,
    depth: 1,
  })

  const zip     = new JSZip()
  const missing: string[] = []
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
        missing.push(`${reg.applicantName} (${reg.email})`)
      }
    }))
  }
  if (missing.length) {
    zip.file('MISSING.txt', `These CVs could not be read from the file storage:\n\n${missing.join('\n')}\n`)
  }

  // Streamed, because Vercel refuses ordinary responses over 4.5 MB
  const stream = Readable.toWeb(new Readable().wrap(zip.generateNodeStream({ streamFiles: true })))
  return new NextResponse(stream as ReadableStream, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="cvs-${new Date().toISOString().slice(0, 10)}.zip"`,
    },
  })
}
