import type { CollectionConfig } from 'payload'

// Private file storage for applicant CVs and other sensitive documents.
// Read access is restricted to authenticated admins only.
export const Documents: CollectionConfig = {
  slug: 'documents',
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'mimeType', 'filesize', 'createdAt'],
  },
  access: {
    read:   ({ req }) => Boolean(req.user),
    create: () => true,           // applicants upload via the public registration form
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    { name: 'alt', type: 'text' },
  ],
  upload: {
    // The storage does not always say how large a file is. Payload then sends
    // "Content-Length: 0" and the browser saves an empty file.
    modifyResponseHeaders: ({ headers }) => {
      if (headers.get('Content-Length') === '0') {
        headers.delete('Content-Length')
        headers.delete('Accept-Ranges')
      }
      return headers
    },
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      // Scans and photos, e.g. a passport page asked for by a custom form field
      'image/jpeg',
      'image/png',
      'image/webp',
    ],
  },
}
