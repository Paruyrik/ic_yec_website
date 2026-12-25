import type { CollectionConfig } from 'payload'
import { PICTURES, PLAIN } from '@/lib/emailDesign'

const isAdmin = ({ req: { user } }: { req: { user: unknown } }) => Boolean(user)

export const PartnerEmailTemplates: CollectionConfig = {
  slug: 'partner-email-templates',
  labels: { singular: 'Partner Email Template', plural: 'Partner Email Templates' },
  admin: {
    group: 'Partnerships',
    useAsTitle: 'name',
    defaultColumns: ['name', 'subject', 'updatedAt'],
    description: 'Ready emails for the Email partners page. You can also change and save them there, with a preview.',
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
          'Any other name you invent, such as {{project}} or {{deadline}}, becomes a box to fill in before sending. ' +
          'For **bold** use two stars, for a list start lines with "- ", for a small heading start with "## ".',
      },
    },
    {
      name: 'design',
      type: 'group',
      fields: [
        {
          name: 'style',
          type: 'select',
          required: true,
          defaultValue: PLAIN.style,
          options: [{ label: 'Plain letter', value: 'plain' }, { label: 'Designed', value: 'designed' }],
        },
        {
          type: 'collapsible',
          label: 'Banner, details and button',
          admin: { condition: (_, siblings) => siblings?.style === 'designed' },
          fields: [
            { name: 'headline', type: 'text' },
            { name: 'picture', type: 'select', defaultValue: PLAIN.picture, options: PICTURES.map(({ label, value }) => ({ label, value })) },
            { name: 'imageUrl', type: 'text', label: 'Address of your own picture' },
            { name: 'color', type: 'text', label: 'Banner colour', defaultValue: PLAIN.color, admin: { description: 'For example #3D3785.' } },
            { name: 'details', type: 'textarea', label: 'Key details', admin: { description: 'One per line, like Where: Yerevan.' } },
            { name: 'buttonLabel', type: 'text', label: 'Button text' },
            { name: 'buttonLink', type: 'text' },
          ],
        },
      ],
    },
  ],
}
