import { NextRequest, NextResponse } from 'next/server'
import { sendDecisionEmail } from '@/lib/decisionEmail'
import { requireUser } from '@/lib/requireUser'

type Decision = 'shortlisted' | 'accepted' | 'rejected'

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function PATCH(req: NextRequest) {
  const { payload, denied } = await requireUser(req)
  if (denied) return denied

  const body = await req.json() as {
    ids?: unknown; status?: unknown; sendEmail?: unknown; agreementUrl?: unknown; ccCoordinator?: unknown
  }

  const ids      = Array.isArray(body.ids) ? (body.ids as string[]) : []
  const status   = body.status as Decision
  const sendEmail = body.sendEmail !== false

  // Applicants click this link, so only a real web address may be saved
  const agreementUrl = typeof body.agreementUrl === 'string' ? body.agreementUrl.trim() : ''
  if (agreementUrl && !/^https?:\/\//i.test(agreementUrl)) {
    return NextResponse.json({ error: 'The agreement link must start with https://' }, { status: 400 })
  }

  if (!ids.length) {
    return NextResponse.json({ error: 'ids array is required' }, { status: 400 })
  }
  if (!['shortlisted', 'accepted', 'rejected'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  const emailFailed: string[] = []
  const results: { id: string; ok: boolean; error?: string }[] = []

  for (const id of ids) {
    try {
      // Keep the collection's afterChange hook from emailing too: the email is
      // sent below, and only when it was asked for.
      const reg = await payload.update({
        collection: 'registrations',
        id,
        data: { status, ...(status === 'accepted' && agreementUrl ? { agreementUrl } : {}) },
        context: { skipDecisionEmail: true },
      })

      // shortlisted is internal - never send email
      if (sendEmail && status !== 'shortlisted') {
        // The status is already saved, so a failed email must not mark the row as failed.
        try {
          await sendDecisionEmail(payload, {
            registrationId: id,
            decision: status,
            ccCoordinator: body.ccCoordinator === true,
            agreementUrl: status === 'accepted' ? (reg.agreementUrl ?? undefined) : undefined,
          })
        } catch (err) {
          console.error('[bulk-decision] email not sent', id, err)
          emailFailed.push(id)
        }
        await delay(300)
      }

      results.push({ id, ok: true })
    } catch (err) {
      results.push({ id, ok: false, error: String(err) })
    }
  }

  const failed = results.filter((r) => !r.ok)
  return NextResponse.json(
    { updated: results.filter((r) => r.ok).length, failed, emailFailed },
    { status: failed.length ? 207 : 200 },
  )
}
