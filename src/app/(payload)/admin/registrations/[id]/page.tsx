import { redirect } from 'next/navigation'

// The old address of one applicant, kept for bookmarks
export default async function RegistrationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/admin/collections/registrations?f-open=${encodeURIComponent(id)}`)
}
