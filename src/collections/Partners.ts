import type { CollectionConfig } from 'payload'
import { revalidateCollection } from '@/lib/revalidate'

const isAdmin = ({ req: { user } }: { req: { user: unknown } }) => Boolean(user)

export const Partners: CollectionConfig = {
  slug: 'partners',
  // Public pages load partners together with projects and pass them to the
  // browser. This keeps contacts, PIFs and notes out of every such query.
  defaultPopulate: {
    name: true,
    type: true,
    website: true,
    logo: true,
    representativeRole: true,
    description: true,
  },
  admin: {
    useAsTitle: 'name',
    group: 'Partnerships',
    defaultColumns: ['name', 'country', 'active', 'type', 'pif', 'showOnWebsite'],
    listSearchableFields: ['name', 'country'],
    description: 'Organisations you work with. Contacts, PIF and notes are private and never shown on the website.',
    components: {
      views: { list: { Component: '@/components/admin/crm/PartnersList#PartnersList' } },
    },
  },
  access: {
    read:   isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'type',
      type: 'select',
      options: [
        { label: 'Partner',                   value: 'partner' },
        { label: 'Funder',                    value: 'funder' },
        { label: 'Network',                   value: 'network' },
        { label: 'Official Representative',   value: 'official-representative' },
      ],
      required: true,
      defaultValue: 'partner',
      admin: { position: 'sidebar' },
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Active partner',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'Only active partners can be emailed and shown on the website.',
      },
    },
    {
      name: 'showOnWebsite',
      type: 'checkbox',
      label: 'Show on the website',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Shows the name, logo and website link on the About page, while the partner is active.',
      },
    },
    {
      name: 'doNotEmail',
      type: 'checkbox',
      label: 'Do not email',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Leaves this organisation out of partner emails.',
      },
    },
    { name: 'website', type: 'text', admin: { position: 'sidebar' } },
    { name: 'logo', type: 'upload', relationTo: 'media', admin: { position: 'sidebar' } },
    { name: 'country', type: 'text' },
    {
      name: 'contacts',
      type: 'array',
      labels: { singular: 'Contact', plural: 'Contacts' },
      admin: { description: 'The people you write to. Each one gets their own email, addressed by first name.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'firstName', type: 'text', required: true },
            { name: 'lastName', type: 'text' },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'email', type: 'email', required: true },
            { name: 'role', type: 'text' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'oid',
          type: 'text',
          label: 'OID number',
          admin: { description: 'Erasmus+ organisation ID, for example E10012345.' },
        },
        {
          name: 'pifDate',
          type: 'date',
          label: 'PIF received on',
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } },
        },
      ],
    },
    {
      name: 'pif',
      type: 'upload',
      relationTo: 'documents',
      label: 'PIF',
      admin: { description: 'The latest Partner Identification Form they sent you. Stored privately.' },
    },
    {
      name: 'notes',
      type: 'textarea',
      label: 'Internal notes',
    },
    {
      name: 'representativeRole',
      type: 'text',
      localized: true,
      admin: {
        description: 'e.g. "Official Armenian Representative" - shown as a badge on the About page.',
        condition: (data) => data?.type === 'official-representative',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      admin: {
        description: 'Short paragraph shown in the affiliations section on the About page.',
        condition: (data) => data?.type === 'official-representative',
      },
    },
  ],
  hooks: {
    afterChange: [({ collection }) => { revalidateCollection(collection.slug) }],
    afterDelete: [({ collection }) => { revalidateCollection(collection.slug) }],
  },
}
