import type { CollectionConfig, PayloadRequest } from 'payload'
import { sendEmail } from '@/lib/email'
import { cleanDesign, designUnfilled, emailHtml, emailText, type EmailDesign } from '@/lib/emailDesign'
import { cleanSignature, hasUnfilled } from '@/lib/partnerTemplate'
import { DAILY_LIMIT, MAX_ATTACHMENT_BYTES } from '@/lib/partnerEmailLimits'

const isAdmin = ({ req: { user } }: { req: { user: unknown } }) => Boolean(user)

const DAY = 24 * 60 * 60 * 1000

type Message = {
  subject: string
  body: string
  design: EmailDesign
  attachments?: { filename: string; content: Buffer }[]
}

const fail = (error: string, status: number) => Response.json({ error }, { status })

/** Reads and checks the parts that a test and a real email share. */
function readMessage(data: Record<string, unknown>): Message | string {
  const subject = typeof data.subject === 'string' ? data.subject.replace(/\s+/g, ' ').trim() : ''
  const body = typeof data.body === 'string' ? data.body.trim() : ''
  if (!subject || !body) return 'The email needs a subject and a message.'

  const design = cleanDesign(data.design)

  const file = data.attachment as { name?: unknown; base64?: unknown } | null | undefined
  if (!file) return { subject, body, design }
  if (typeof file.name !== 'string' || typeof file.base64 !== 'string') return 'The attachment could not be read.'
  const content = Buffer.from(file.base64, 'base64')
  if (!content.length) return 'The attachment is empty.'
  if (content.length > MAX_ATTACHMENT_BYTES) return 'The attachment is larger than 3 MB.'
  return { subject, body, design, attachments: [{ filename: file.name, content }] }
}

async function deliver({ payload }: PayloadRequest, to: string, { subject, body, design, attachments }: Message) {
  const signature = cleanSignature(await payload.findGlobal({ slug: 'email-signature', depth: 0 }))
  await sendEmail({
    from: process.env.EMAIL_FROM ?? 'IC-YEC <noreply@ic-yec.org>',
    to,
    subject,
    html: emailHtml({ body, design, signature }),
    text: emailText({ body, design, signature }),
    attachments,
  })
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 500)

async function readJson(req: PayloadRequest): Promise<Record<string, unknown>> {
  const data: unknown = await req.json?.().catch(() => null)
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
}

/** Sends one copy to the person who is logged in, never to a partner. */
async function sendTest(req: PayloadRequest): Promise<Response> {
  if (!req.user?.email) return fail('Log in first.', 401)
  const message = readMessage(await readJson(req))
  if (typeof message === 'string') return fail(message, 400)
  try {
    await deliver(req, req.user.email, { ...message, subject: `[Test] ${message.subject}` })
    return Response.json({ ok: true, to: req.user.email })
  } catch (err) {
    return fail(errorText(err), 502)
  }
}

/**
 * Sends one email to one contact. The admin page calls this once per person,
 * so a long list never runs into the server's time limit.
 *
 * The history row is written before the email goes out, with a unique key per
 * mailing and address. A double click or a retry cannot email someone twice.
 */
async function sendOne(req: PayloadRequest): Promise<Response> {
  const { payload, user } = req
  if (!user) return fail('Log in first.', 401)

  const data = await readJson(req)
  const message = readMessage(data)
  if (typeof message === 'string') return fail(message, 400)
  if (hasUnfilled(message.subject) || hasUnfilled(message.body) || designUnfilled(message.design)) {
    return fail('Some {{placeholders}} are not filled in.', 400)
  }

  const campaign = typeof data.campaign === 'string' ? data.campaign : ''
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : ''
  const partnerId = Number(data.partnerId)
  if (!/^[\w-]{8,64}$/.test(campaign) || !email || !Number.isInteger(partnerId)) {
    return fail('The request is incomplete.', 400)
  }

  const partner = await payload
    .findByID({ collection: 'partners', id: partnerId, depth: 0, disableErrors: true })
  const contact = partner?.contacts?.find((c) => c.email.trim().toLowerCase() === email)
  if (!partner || !contact) return fail('This contact is no longer in your partners.', 404)
  if (partner.active === false) return fail('This partner is not active.', 409)
  if (partner.doNotEmail) return fail('This partner is marked "Do not email".', 409)

  const recent = await payload.count({
    collection: 'partner-emails',
    where: {
      sentAt: { greater_than: new Date(Date.now() - DAY).toISOString() },
      status: { not_equals: 'failed' },
    },
  })
  if (recent.totalDocs >= DAILY_LIMIT) {
    return fail(`The limit of ${DAILY_LIMIT} partner emails in 24 hours is reached. Continue tomorrow.`, 429)
  }

  const dedupeKey = `${campaign}:${email}`
  const row = {
    partner: partner.id,
    organisation: partner.name,
    contactName: [contact.firstName, contact.lastName].filter(Boolean).join(' '),
    to: email,
    subject: message.subject,
    body: message.body,
    design: message.design.style === 'designed' ? message.design : null,
    attachmentName: message.attachments?.[0]?.filename ?? null,
    status: 'sending' as const,
    error: null,
    sentBy: user.email,
    sentAt: new Date().toISOString(),
  }

  let logId: number
  try {
    logId = (await payload.create({ collection: 'partner-emails', data: { ...row, dedupeKey } })).id
  } catch (err) {
    const { docs: [existing] } = await payload.find({
      collection: 'partner-emails',
      where: { dedupeKey: { equals: dedupeKey } },
      limit: 1,
      depth: 0,
    })
    if (!existing) throw err
    if (existing.status === 'sent') return Response.json({ ok: true, alreadySent: true })
    // Only a failed row may be tried again, and only by one request at a time.
    const claimed = await payload.update({
      collection: 'partner-emails',
      where: { and: [{ dedupeKey: { equals: dedupeKey } }, { status: { equals: 'failed' } }] },
      data: row,
    })
    if (!claimed.docs.length) {
      return fail('This email was started but never confirmed. Check the Gmail Sent folder before writing again.', 409)
    }
    logId = existing.id
  }

  try {
    await deliver(req, email, message)
  } catch (err) {
    const error = errorText(err)
    await payload.update({ collection: 'partner-emails', id: logId, data: { status: 'failed', error } })
    return fail(error, 502)
  }
  await payload.update({ collection: 'partner-emails', id: logId, data: { status: 'sent' } })
  return Response.json({ ok: true })
}

export const PartnerEmails: CollectionConfig = {
  slug: 'partner-emails',
  labels: { singular: 'Sent Partner Email', plural: 'Sent Partner Emails' },
  admin: {
    group: 'Partnerships',
    useAsTitle: 'subject',
    defaultColumns: ['to', 'organisation', 'subject', 'status', 'sentAt'],
    listSearchableFields: ['to', 'organisation', 'subject'],
    description: 'Every email sent from the Email partners page.',
  },
  defaultSort: '-sentAt',
  // Rows are written only by the send endpoint below.
  access: { read: isAdmin, create: () => false, update: () => false, delete: isAdmin },
  endpoints: [
    { path: '/send', method: 'post', handler: sendOne },
    { path: '/test', method: 'post', handler: sendTest },
  ],
  fields: [
    { name: 'to', type: 'text', required: true },
    { name: 'contactName', type: 'text' },
    { name: 'organisation', type: 'text' },
    { name: 'subject', type: 'text', required: true },
    { name: 'body', type: 'textarea', label: 'Message', required: true },
    { name: 'design', type: 'json', admin: { hidden: true } },
    { name: 'attachmentName', type: 'text', label: 'Attachment' },
    {
      name: 'status',
      type: 'select',
      required: true,
      options: [
        { label: 'Not confirmed', value: 'sending' },
        { label: 'Sent', value: 'sent' },
        { label: 'Failed', value: 'failed' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'error', type: 'text', admin: { position: 'sidebar', condition: (data) => Boolean(data?.error) } },
    { name: 'partner', type: 'relationship', relationTo: 'partners', admin: { position: 'sidebar' } },
    { name: 'sentBy', type: 'text', admin: { position: 'sidebar' } },
    {
      name: 'sentAt',
      type: 'date',
      required: true,
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'dedupeKey', type: 'text', required: true, unique: true, admin: { hidden: true } },
  ],
}
