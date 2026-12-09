import { NextResponse, type NextRequest } from 'next/server'

import { ATTACHMENT_BUCKET } from '@/lib/server/attachments'
import { jsonError, parseUuid, requireUser } from '@/lib/server/briefs'

/** DELETE /api/briefs/:id/attachments/:attachmentId */
export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<'/api/briefs/[id]/attachments/[attachmentId]'>,
) {
  const params = await ctx.params
  const id = parseUuid(params.id)
  const attachmentId = parseUuid(params.attachmentId)
  if (!id || !attachmentId) return jsonError(404, 'not_found')
  const auth = await requireUser()
  if (auth.error) return auth.error

  const { data, error } = await auth.supabase
    .from('brief_attachments')
    .delete()
    .eq('id', attachmentId)
    .eq('brief_id', id)
    .select('storage_path')
  if (error) {
    console.error('[api/attachments] delete failed:', error)
    return jsonError(500, 'delete_failed')
  }
  if (!data?.length) return jsonError(404, 'not_found')

  await auth.supabase.storage.from(ATTACHMENT_BUCKET).remove(data.map((d) => d.storage_path))
  return NextResponse.json({ ok: true })
}
