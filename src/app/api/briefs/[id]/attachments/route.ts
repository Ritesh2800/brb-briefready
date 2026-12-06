import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { ATTACHMENT_BUCKET, extractText, inferKind, MAX_ATTACHMENT_BYTES } from '@/lib/server/attachments'
import { jsonError, parseUuid, requireUser, toAttachment, type AttachmentRow } from '@/lib/server/briefs'

export const maxDuration = 60

const MAX_FILES_PER_BRIEF = 10

const RegisterAttachment = z
  .object({
    /** Path the browser uploaded to: <user id>/<brief id>/<file>. */
    storagePath: z.string().min(3).max(400),
    name: z.string().trim().min(1).max(255),
    sizeBytes: z.number().int().min(0).max(MAX_ATTACHMENT_BYTES),
    mimeType: z.string().max(200),
  })
  .strict()

/**
 * POST /api/briefs/:id/attachments
 * Register a file the browser uploaded to Storage, read its text for the analysis.
 */
export async function POST(request: NextRequest, ctx: RouteContext<'/api/briefs/[id]/attachments'>) {
  const id = parseUuid((await ctx.params).id)
  if (!id) return jsonError(404, 'not_found')
  const auth = await requireUser()
  if (auth.error) return auth.error

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError(400, 'invalid_json')
  }
  const parsed = RegisterAttachment.safeParse(body)
  if (!parsed.success) return jsonError(400, 'validation_failed', parsed.error.issues[0]?.message)
  const { storagePath, name, sizeBytes, mimeType } = parsed.data

  // The file must be in this user's folder for this brief.
  const prefix = `${auth.userId}/${id}/`
  if (!storagePath.startsWith(prefix) || storagePath.includes('..')) return jsonError(400, 'invalid_path')

  const { data: brief } = await auth.supabase.from('briefs').select('id').eq('id', id).maybeSingle()
  if (!brief) return jsonError(404, 'not_found')

  const { count } = await auth.supabase
    .from('brief_attachments')
    .select('id', { count: 'exact', head: true })
    .eq('brief_id', id)
  if ((count ?? 0) >= MAX_FILES_PER_BRIEF) {
    await auth.supabase.storage.from(ATTACHMENT_BUCKET).remove([storagePath])
    return jsonError(409, 'too_many_files', `A brief can have up to ${MAX_FILES_PER_BRIEF} files.`)
  }

  const { data: blob, error: downloadError } = await auth.supabase.storage.from(ATTACHMENT_BUCKET).download(storagePath)
  if (downloadError || !blob) return jsonError(400, 'upload_missing', 'The uploaded file could not be found.')

  const bytes = await blob.arrayBuffer()
  const { text, status } = await extractText(bytes, name, mimeType)

  const { data, error } = await auth.supabase
    .from('brief_attachments')
    .insert({
      brief_id: id,
      user_id: auth.userId,
      name,
      size_bytes: bytes.byteLength || sizeBytes,
      mime_type: mimeType,
      kind: inferKind(name, mimeType),
      storage_path: storagePath,
      extracted_text: text,
      extract_status: status,
    })
    .select('id, name, size_bytes, mime_type, kind, storage_path, extract_status, created_at')
    .single()
  if (error) {
    console.error('[api/attachments] insert failed:', error)
    await auth.supabase.storage.from(ATTACHMENT_BUCKET).remove([storagePath])
    return jsonError(500, 'save_failed')
  }

  return NextResponse.json({ attachment: toAttachment(data as AttachmentRow) }, { status: 201 })
}
