import { NextRequest, NextResponse } from 'next/server'
import { sendDecisionEmail } from '@/lib/decisionEmail'
import { requireUser } from '@/lib/requireUser'

export async function POST(req: NextRequest) {
  const { payload, denied } = await requireUser(req)
  if (denied) return denied

  const { registrationId, decision, ccCoordinator, agreementUrl } = await req.json()

  if (!registrationId || !decision) {
    return NextResponse.json({ error: 'registrationId and decision are required' }, { status: 400 })
  }

  try {
    const found = await sendDecisionEmail(payload, { registrationId, decision, ccCoordinator, agreementUrl })
    if (!found) return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
  } catch (err: any) {
    console.error('[send-decision-email]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
