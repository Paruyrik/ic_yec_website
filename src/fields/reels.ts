import type { Field } from 'payload'
import { parseInstagramUrl } from '@/lib/instagram'

/**
 * Instagram reels shown on the page by link. Nothing is uploaded: the video
 * stays on Instagram and plays in Instagram's player once a visitor clicks it.
 */
export const reelsField: Field = {
  name: 'reels',
  type: 'array',
  labels: { singular: 'Reel', plural: 'Reels' },
  admin: {
    description: 'Paste links to public Instagram reels. They play on the page from Instagram; nothing is uploaded.',
    initCollapsed: true,
  },
  fields: [
    {
      name: 'url',
      label: 'Instagram link',
      type: 'text',
      required: true,
      admin: { placeholder: 'https://www.instagram.com/reel/…' },
      validate: (value: unknown) =>
        parseInstagramUrl(value as string) ? true : 'Paste a link to an Instagram reel or post, like https://www.instagram.com/reel/ABC123/',
    },
    {
      name: 'cover',
      label: 'Cover picture',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'Optional. Shown until the visitor presses play. A small screenshot of the reel works well.' },
    },
    { name: 'caption', type: 'text', admin: { description: 'Optional short line under the reel.' } },
  ],
}
