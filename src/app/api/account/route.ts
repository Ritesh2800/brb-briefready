import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { DEMO_LOCKED_MESSAGE, isDemoEmail } from '@/lib/demoAccess'
import { getOrigin } from '@/lib/http'
import { ATTACHMENT_BUCKET } from '@/lib/server/attachments'
import { jsonError, requireUser } from '@/lib/server/briefs'

const EmailChange = z.object({ email: z.email('Enter a valid email address.').trim().max(254) }).strict()

/**
 * PATCH /api/account  { email }
 * Starts an email change. Supabase emails a confirmation link (to the new address, and to the
 * old one too when "secure email change" is on); the address switches once it is confirmed, and
 * a database trigger then updates profiles.email.
 */
export async function PATCH(request: NextRequest) {
  const auth = await requireUser()
  if (auth.error) return auth.error
  if (isDemoEmail(auth.email)) return jsonError(403, 'demo_locked', DEMO_LOCKED_MESSAGE)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError(400, 'invalid_json')
  }
  const parsed = EmailChange.safeParse(body)
  if (!parsed.success) return jsonError(400, 'validation_failed', parsed.error.issues[0]?.message)

  const { error } = await auth.supabase.auth.updateUser(
    { email: parsed.data.email },
    { emailRedirectTo: `${getOrigin(request)}/auth/callback?next=/` },
  )
  if (error) {
    const m = error.message.toLowerCase()
    const message = m.includes('already') && m.includes('registered')
      ? 'Another account already uses this email.'
      : m.includes('rate limit')
        ? 'Too many requests. Please wait a minute and try again.'
        : error.message
    return jsonError(error.status ?? 400, 'email_change_failed', message)
  }
  return NextResponse.json({ status: 'confirmation_sent' })
}

/**
 * DELETE /api/account
 * Permanently deletes the signed-in user: their uploaded files, then the auth user (which
 * cascades to the profile, briefs, follow-ups, attachments and form answers), then the session.
 */
export async function DELETE() {
  const auth = await requireUser()
  if (auth.error) return auth.error
  if (isDemoEmail(auth.email)) return jsonError(403, 'demo_locked', DEMO_LOCKED_MESSAGE)

  const { data: files, error: listError } = await auth.supabase
    .from('brief_attachments')
    .select('storage_path')
    .eq('user_id', auth.userId)
  if (listError) {
    console.error('[api/account] listing files failed:', listError)
    return jsonError(500, 'delete_failed', 'Could not delete your account. Please try again.')
  }
  if (files?.length) {
    const { error: storageError } = await auth.supabase.storage
      .from(ATTACHMENT_BUCKET)
      .remove(files.map((f) => f.storage_path))
    if (storageError) {
      console.error('[api/account] file cleanup failed:', storageError)
      return jsonError(500, 'delete_failed', 'Could not remove your uploaded files. Please try again.')
    }
  }

  const { error } = await auth.supabase.rpc('delete_my_account')
  if (error) {
    console.error('[api/account] delete_my_account failed:', error)
    return jsonError(500, 'delete_failed', 'Could not delete your account. Please try again.')
  }

  // The auth user is gone; clear the session cookie too.
  await auth.supabase.auth.signOut()
  return NextResponse.json({ status: 'deleted' })
}
