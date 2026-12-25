import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import type { Payload, TypedUser } from 'payload'
import config from '@/payload.config'

type Result =
  | { payload: Payload; user: TypedUser; denied?: never }
  | { denied: NextResponse; payload?: never; user?: never }

/**
 * Login check for custom API routes. The Local API skips access control, so any
 * route that uses it for admin work must call this first, before it reads the
 * body or does anything else:
 *
 *   const { payload, denied } = await requireUser(req)
 *   if (denied) return denied
 *
 * payload.auth() also applies Payload's CSRF check: a cookie sent from an origin
 * missing from NEXT_PUBLIC_SERVER_URL / ALLOWED_ORIGINS counts as logged out, and
 * so does a server-side fetch, which carries no cookie. Share code between routes
 * instead of having one route fetch another.
 */
export async function requireUser(req: Request): Promise<Result> {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: req.headers })
  if (!user) {
    return { denied: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  return { payload, user }
}
