import type { CollectionConfig } from 'payload'

const isAdmin = ({ req: { user } }: { req: { user: unknown } }) => Boolean(user)

export const PartnerEmailTemplates: CollectionConfig = {
  slug: 'partner-email-templates',
  labels: { singular: 'Partner Email Template', plural: 'Partner Email Templates' },
  admin: {
    group: 'Partnerships',
    useAsTitle: 'name',
    defaultColumns: ['name', 'subject', 'updatedAt'],
    description: 'Ready texts for the Email partners page.',
  },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'subject', type: 'text', required: true },
    {
      name: 'body',
      type: 'textarea',
      label: 'Message',
      required: true,
      admin: {
        rows: 16,
        description:
          'Filled in from each partner: {{firstName}}, {{lastName}}, {{organisation}}, {{country}}, {{role}}. ' +
          'Any other name you invent, such as {{project}} or {{deadline}}, becomes a box to fill in before sending.',
      },
    },
  ],
}
