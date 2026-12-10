import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { ATTACHMENT_BUCKET } from '@/lib/server/attachments'
import {
  BRIEF_SELECT,
  GuidedAnswersSchema,
  jsonError,
  loadBrief,
  requireUser,
  toProject,
  type BriefRow,
  type Supabase,
} from '@/lib/server/briefs'

/**
 * GET /api/briefs -> the signed-in freelancer's briefs, newest first.
 * GET /api/briefs?summary=1 -> just `{ id, updatedAt }` per brief, so an open workspace can poll
 * cheaply for briefs created or changed elsewhere (the Chrome extension, another tab).
 */
export async function GET(request: NextRequest) {
  const auth = await requireUser()
  if (auth.error) return auth.error

  if (request.nextUrl.searchParams.get('summary') === '1') {
    const { data, error } = await auth.supabase
      .from('briefs')
      .select('id, updated_at')
      .order('updated_at', { ascending: false })
      .limit(200)
    if (error) {
      console.error('[api/briefs] summary failed:', error)
      return jsonError(500, 'list_failed')
    }
    return NextResponse.json({
      briefs: (data as { id: string; updated_at: string }[]).map((b) => ({ id: b.id, updatedAt: b.updated_at })),
    })
  }

  const { data, error } = await auth.supabase
    .from('briefs')
    .select(BRIEF_SELECT)
    .order('updated_at', { ascending: false })
    .limit(200)
  if (error) {
    console.error('[api/briefs] list failed:', error)
    return jsonError(500, 'list_failed')
  }
  return NextResponse.json({ briefs: (data as BriefRow[]).map(toProject) })
}

const CreateBrief = z
  .object({
    title: z.string().trim().max(200).optional(),
    clientName: z.string().trim().max(200).optional(),
    guidedAnswers: GuidedAnswersSchema.optional(),
    /**
     * Copy an existing brief: text, analysis, drafts, round, follow-up history and files.
     * Form answers stay with the original (the copy gets its own form link).
     */
    duplicateOf: z.uuid().optional(),
  })
  .strict()

/** POST /api/briefs -> create an empty draft brief (or a copy of one). */
export async function POST(request: NextRequest) {
  const auth = await requireUser()
  if (auth.error) return auth.error

  let body: unknown = {}
  try {
    const raw = await request.text()
    body = raw ? JSON.parse(raw) : {}
  } catch {
    return jsonError(400, 'invalid_json')
  }
  const parsed = CreateBrief.safeParse(body)
  if (!parsed.success) return jsonError(400, 'validation_failed', parsed.error.issues[0]?.message)

  let insert: Record<string, unknown> = {
    user_id: auth.userId,
    ...(parsed.data.title ? { title: parsed.data.title } : {}),
    ...(parsed.data.clientName ? { client_name: parsed.data.clientName } : {}),
    ...(parsed.data.guidedAnswers ? { guided_answers: parsed.data.guidedAnswers } : {}),
  }

  if (parsed.data.duplicateOf) {
    const { data: src, error } = await auth.supabase
      .from('briefs')
      .select(
        'title, client_name, stage, iteration, original_text, guided_answers, highlights, review_items, confirmed_facts, todo_items, questions, draft_intro, draft_closing, analysis_engine, analysis_meta',
      )
      .eq('id', parsed.data.duplicateOf)
      .maybeSingle()
    if (error || !src) return jsonError(404, 'not_found')
    insert = {
      ...src,
      user_id: auth.userId,
      title: `${src.title} (Copy)`.slice(0, 200),
    }
  }

  const { data, error } = await auth.supabase.from('briefs').insert(insert).select(BRIEF_SELECT).single()
  if (error) {
    console.error('[api/briefs] create failed:', error)
    return jsonError(500, 'create_failed')
  }

  if (parsed.data.duplicateOf) {
    const copyId = (data as BriefRow).id
    try {
      await copyHistory(auth.supabase, auth.userId, parsed.data.duplicateOf, copyId)
    } catch (copyError) {
      // The copy itself exists; report what is missing rather than failing the whole duplicate.
      console.error('[api/briefs] copying history failed:', copyError)
    }
    const fresh = await loadBrief(auth.supabase, copyId)
    return NextResponse.json({ brief: toProject(fresh ?? (data as BriefRow)) }, { status: 201 })
  }

  return NextResponse.json({ brief: toProject(data as BriefRow) }, { status: 201 })
}

/** Copies a brief's follow-up rounds and attached files (Storage objects included) onto its duplicate. */
async function copyHistory(supabase: Supabase, userId: string, fromId: string, toId: string) {
  const [{ data: followUps, error: fError }, { data: files, error: aError }] = await Promise.all([
    supabase
      .from('brief_followups')
      .select('round, source, reply_text, resolved_count, summary_note')
      .eq('brief_id', fromId),
    supabase
      .from('brief_attachments')
      .select('name, size_bytes, mime_type, kind, storage_path, extracted_text, extract_status')
      .eq('brief_id', fromId),
  ])
  if (fError) throw fError
  if (aError) throw aError

  if (followUps?.length) {
    const { error } = await supabase
      .from('brief_followups')
      .insert(followUps.map((f) => ({ ...f, brief_id: toId, user_id: userId })))
    if (error) throw error
  }

  for (const file of files ?? []) {
    const fileName = file.storage_path.split('/').pop() ?? 'file'
    const newPath = `${userId}/${toId}/${crypto.randomUUID()}-${fileName.replace(/^[0-9a-f-]{36}-/, '')}`
    const { error: copyError } = await supabase.storage.from(ATTACHMENT_BUCKET).copy(file.storage_path, newPath)
    if (copyError) throw copyError
    const { error } = await supabase
      .from('brief_attachments')
      .insert({ ...file, storage_path: newPath, brief_id: toId, user_id: userId })
    if (error) throw error
  }
}
