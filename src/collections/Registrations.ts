import type { CollectionConfig } from 'payload'
import { render } from '@react-email/components'
import { StatusUpdate } from '@/emails/StatusUpdate'
import { sendEmail } from '@/lib/email'
import React from 'react'

const FROM = () => process.env.EMAIL_FROM ?? 'IC-YEC <noreply@ic-yec.org>'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isAdmin = ({ req: { user } }: any) => Boolean(user)

// Applicants are anonymous, and anonymous users can't read open calls or
// documents. Payload's default relationship check looks the ID up with the
// caller's access, so for applicants it always failed ("invalid
// relationships") and no public application could be saved. These checks look
// the IDs up with access overridden instead.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const relId = (v: any) => (v && typeof v === 'object' ? (v.value ?? v.id) : v)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function validateOpenCall(value: any, { req, operation }: any) {
  const id = relId(value)
  if (id === undefined || id === null || id === '') return 'Choose an open call.'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call: any = await req.payload
    .findByID({ collection: 'open-calls', id, depth: 0, overrideAccess: true, req })
    .catch(() => null)
  if (!call) return 'This open call does not exist.'
  // Admins can still file or move applications by hand after a call closes.
  if (operation === 'create' && !req.user) {
    const endOfDeadline = new Date(call.deadline)
    endOfDeadline.setUTCHours(23, 59, 59, 999)
    if (call.status !== 'open' || endOfDeadline.getTime() < Date.now()) {
      return 'Applications for this call are closed.'
    }
  }
  return true
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function validateDocument(value: any, { req }: any) {
  const id = relId(value)
  if (id === undefined || id === null || id === '') return true
  const doc = await req.payload
    .findByID({ collection: 'documents', id, depth: 0, overrideAccess: true, req })
    .catch(() => null)
  return doc ? true : 'The uploaded CV could not be found. Upload it again.'
}

export const Registrations: CollectionConfig = {
  slug: 'registrations',
  labels: { singular: 'Applicant', plural: 'Applicants' },
  admin: {
    components: {
      views: { list: { Component: '@/components/admin/crm/ApplicantsList#ApplicantsList' } },
    },
    useAsTitle: 'applicantName',
    defaultColumns: ['applicantName', 'email', 'openCall', 'status', 'createdAt'],
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: () => true, // public - the registration form posts here
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { name: 'openCall', type: 'relationship', relationTo: 'open-calls' as any, required: true, validate: validateOpenCall },
    { name: 'applicantName', type: 'text', required: true },
    { name: 'email', type: 'email', required: true },
    { name: 'phone', type: 'text' },
    { name: 'country', type: 'text', required: true },
    { name: 'dateOfBirth', type: 'date', required: true },
    { name: 'motivationLetter', type: 'textarea' },
    { name: 'cv', type: 'upload', relationTo: 'documents' as any, validate: validateDocument },
    {
      name: 'answers',
      type: 'array',
      fields: [
        { name: 'blockType', type: 'text', admin: { readOnly: true } },
        { name: 'fieldLabel', type: 'text', admin: { readOnly: true } },
        { name: 'value', type: 'textarea', admin: { readOnly: true } },
      ],
    },
    // ── Admin-only fields (sidebar) ───────────────────────────────────
    // The collection accepts public creates, so these are locked down at
    // field level too - otherwise an applicant could POST themselves in as
    // 'accepted', with an agreement link and fabricated internal notes.
    // The form still sends status: 'pending'; it is stripped for anonymous
    // callers and the defaultValue below fills it back in.
    {
      name: 'status',
      type: 'select',
      access: { create: isAdmin, update: isAdmin },
      options: [
        { label: 'Pending',             value: 'pending' },
        { label: 'Reviewing',           value: 'reviewing' },
        { label: 'Shortlisted',         value: 'shortlisted' },
        { label: 'Interview scheduled', value: 'interview' },
        { label: 'Accepted',            value: 'accepted' },
        { label: 'Rejected',            value: 'rejected' },
      ],
      defaultValue: 'pending',
      admin: { position: 'sidebar' },
    },
    {
      name: 'agreementUrl',
      type: 'text',
      access: { create: isAdmin, update: isAdmin },
      admin: {
        position: 'sidebar',
        description: 'Google Form/Doc link - included in the acceptance email',
        condition: (data) => data?.status === 'accepted',
      },
    },
    {
      name: 'notes',
      type: 'textarea',
      access: { create: isAdmin, update: isAdmin },
      admin: { position: 'sidebar', description: 'Internal notes - not visible to applicant' },
    },
  ],
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, operation, req, context }) => {
        if (operation !== 'update') return
        // Set by /api/bulk-decision, which decides about the email itself
        if (context.skipDecisionEmail) return
        if (doc.status === previousDoc?.status) return
        if (doc.status !== 'accepted' && doc.status !== 'rejected') return

        try {
          const openCallId = typeof doc.openCall === 'object' ? (doc.openCall as any).id : doc.openCall
          const openCall   = await req.payload.findByID({ collection: 'open-calls' as any, id: openCallId, depth: 0 })
          const callTitle  = typeof (openCall as any)?.title === 'string'
            ? (openCall as any).title
            : (openCall as any)?.title?.en ?? 'Open Call'

          const html = await render(
            React.createElement(StatusUpdate, {
              applicantName: doc.applicantName,
              openCallTitle: callTitle,
              decision: doc.status as 'accepted' | 'rejected',
              agreementUrl: doc.status === 'accepted' ? (doc.agreementUrl ?? undefined) : undefined,
            }),
          )

          const subject = doc.status === 'accepted'
            ? `Congratulations - you've been accepted to ${callTitle}`
            : `Your application to ${callTitle}`

          await sendEmail({ from: FROM(), to: doc.email, subject, html })
        } catch (err) {
          console.error('[registration:email-hook]', err)
        }
      },
    ],
  },
}
