import { render } from '@react-email/components'
import type { Payload } from 'payload'
import { StatusUpdate } from '@/emails/StatusUpdate'
import { sendEmail } from '@/lib/email'

const FROM_DEFAULT = 'IC-YEC <noreply@ic-yec.org>'
const CC_DEFAULT   = 'projects.icyec@gmail.com'

type DecisionEmail = {
  registrationId: string | number
  decision: 'accepted' | 'rejected' | 'interview'
  ccCoordinator?: boolean
  agreementUrl?: string
}

/**
 * Emails an applicant about a decision. Does no login check of its own, so
 * callers must have done one. Returns false when the registration does not
 * exist; throws when the email cannot be sent.
 */
export async function sendDecisionEmail(
  payload: Payload,
  { registrationId, decision, ccCoordinator, agreementUrl }: DecisionEmail,
): Promise<boolean> {
  const reg = await payload.findByID({ collection: 'registrations', id: registrationId }).catch(() => null)
  if (!reg) return false

  const openCallId = typeof reg.openCall === 'object' ? (reg.openCall as any).id : reg.openCall
  const openCall   = await payload.findByID({ collection: 'open-calls', id: openCallId }).catch(() => null)
  const callTitle  = typeof openCall?.title === 'string' ? openCall.title : (openCall?.title as any)?.en ?? 'Open Call'

  const subject: Record<string, string> = {
    accepted: `Congratulations - you've been accepted to ${callTitle}`,
    rejected: `Your application to ${callTitle}`,
  }

  const html = await render(StatusUpdate({
    applicantName: reg.applicantName,
    openCallTitle: callTitle,
    decision,
    agreementUrl: agreementUrl ?? undefined,
  }))

  await sendEmail({
    from:    process.env.EMAIL_FROM ?? FROM_DEFAULT,
    to:      reg.email,
    cc:      ccCoordinator ? [CC_DEFAULT] : undefined,
    subject: subject[decision] ?? `Application update - ${callTitle}`,
    html,
  })
  return true
}
