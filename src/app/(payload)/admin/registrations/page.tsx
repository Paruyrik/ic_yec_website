import { redirect } from 'next/navigation'

// The old address of the applicants page, kept for bookmarks
export default function RegistrationsPage() {
  redirect('/admin/collections/registrations')
}
