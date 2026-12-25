import type { GlobalConfig } from 'payload'
import { DEFAULT_SIGNATURE as D } from '@/lib/partnerTemplate'

const isAdmin = ({ req: { user } }: { req: { user: unknown } }) => Boolean(user)

/** The signature under partner emails. It is edited on the Email partners page, next to its preview. */
export const EmailSignature: GlobalConfig = {
  slug: 'email-signature',
  label: 'Email Signature',
  admin: { hidden: true },
  // Holds a personal phone number, so it is not public like the other globals.
  access: { read: isAdmin, update: isAdmin },
  fields: [
    { name: 'name', type: 'text' },
    { name: 'role', type: 'text' },
    { name: 'organisation', type: 'text', defaultValue: D.organisation },
    { name: 'phone', type: 'text' },
    { name: 'email', type: 'email', defaultValue: D.email },
    { name: 'website', type: 'text', defaultValue: D.website },
    { name: 'instagram', type: 'text', defaultValue: D.instagram },
    { name: 'facebook', type: 'text', defaultValue: D.facebook },
    { name: 'linkedin', type: 'text', defaultValue: D.linkedin },
  ],
}
