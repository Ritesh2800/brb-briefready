import { NextResponse, type NextRequest } from 'next/server'

import { jsonError, parseUuid, requireUser } from '@/lib/server/briefs'

/** DELETE /api/briefs/:id/submissions/:submissionId -> dismiss a client form submission. */
export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/briefs/[id]/submissions/[submissionId]'>,
) {
  const params = await ctx.params
  const id = parseUuid(params.id)
  const submissionId = parseUuid(params.submissionId)
  if (!id || !submissionId) return jsonError(404, 'not_found')
  const auth = await requireUser()
  if (auth.error) return auth.error

  const { data, error } = await auth.supabase
    .from('form_submissions')
    .delete()
    .eq('id', submissionId)
    .eq('brief_id', id)
    .select('id')
  if (error) {
    console.error('[api/submissions] delete failed:', error)
    return jsonError(500, 'delete_failed')
  }
  if (!data?.length) return jsonError(404, 'not_found')
  return NextResponse.json({ ok: true })
}
