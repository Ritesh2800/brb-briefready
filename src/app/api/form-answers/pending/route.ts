import { NextResponse } from 'next/server'

import { requireUser } from '@/lib/server/briefs'

/**
 * GET /api/form-answers/pending -> { pending: { [briefId]: { count, latestAt } } }
 *
 * Client form answers waiting to be applied, per brief. Small and cheap, so the workspace can
 * check it every few seconds and tell the freelancer when a client has answered.
 * RLS limits the rows to the signed-in freelancer's briefs.
 */
export async function GET() {
  const auth = await requireUser()
  if (auth.error) return auth.error

  const { data, error } = await auth.supabase
    .from('form_submissions')
    .select('brief_id, created_at')
    .is('applied_round', null)
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) {
    console.error('[api/form-answers/pending] failed:', error)
    return NextResponse.json({ error: 'load_failed' }, { status: 500 })
  }

  const pending: Record<string, { count: number; latestAt: string }> = {}
  for (const row of data ?? []) {
    const entry = pending[row.brief_id]
    if (entry) entry.count += 1
    else pending[row.brief_id] = { count: 1, latestAt: row.created_at }
  }
  return NextResponse.json({ pending }, { headers: { 'Cache-Control': 'no-store' } })
}
