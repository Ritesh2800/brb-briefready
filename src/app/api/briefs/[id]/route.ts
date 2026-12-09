import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { ATTACHMENT_BUCKET } from '@/lib/server/attachments'
import {
  FactSchema,
  GuidedAnswersSchema,
  HighlightSchema,
  jsonError,
  loadBrief,
  parseUuid,
  QuestionSchema,
  requireUser,
  ReviewItemSchema,
  TodoSchema,
  toProject,
} from '@/lib/server/briefs'

/** GET /api/briefs/:id */
export async function GET(_request: NextRequest, ctx: RouteContext<'/api/briefs/[id]'>) {
  const id = parseUuid((await ctx.params).id)
  if (!id) return jsonError(404, 'not_found')
  const auth = await requireUser()
  if (auth.error) return auth.error

  const brief = await loadBrief(auth.supabase, id)
  if (!brief) return jsonError(404, 'not_found')
  return NextResponse.json({ brief: toProject(brief) })
}

/**
 * Fields the freelancer edits directly in the UI. Review items and highlights are only patched
 * when a review card is moved between columns; everything else in the analysis output is
 * written by /analyze and /followups.
 */
const UpdateBrief = z
  .object({
    title: z.string().trim().min(1).max(200),
    clientName: z.string().trim().max(200),
    /** The pasted client message, saved while the brief is still a draft (before analysis). */
    originalText: z.string().max(20000),
    guidedAnswers: GuidedAnswersSchema,
    draftIntro: z.string().max(4000),
    draftClosing: z.string().max(4000),
    questions: z.array(QuestionSchema).max(40),
    todoItems: z.array(TodoSchema).max(80),
    confirmedFacts: z.array(FactSchema).max(120),
    reviewItems: z.array(ReviewItemSchema).max(300),
    highlights: z.array(HighlightSchema).max(500),
    formOpen: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })

/** PATCH /api/briefs/:id */
export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/briefs/[id]'>) {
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
  const parsed = UpdateBrief.safeParse(body)
  if (!parsed.success) return jsonError(400, 'validation_failed', parsed.error.issues[0]?.message)
  const p = parsed.data

  // After analysis the message is quoted by the review; changing it goes through /analyze (re-audit).
  if (p.originalText !== undefined) {
    const { data: current } = await auth.supabase.from('briefs').select('stage').eq('id', id).maybeSingle()
    if (!current) return jsonError(404, 'not_found')
    if (current.stage !== 'composer') {
      return jsonError(409, 'already_analyzed', 'Use Edit wording to change the message of an analysed brief.')
    }
  }

  const update = {
    ...(p.title !== undefined ? { title: p.title } : {}),
    ...(p.clientName !== undefined ? { client_name: p.clientName } : {}),
    ...(p.originalText !== undefined ? { original_text: p.originalText } : {}),
    ...(p.guidedAnswers !== undefined ? { guided_answers: p.guidedAnswers } : {}),
    ...(p.draftIntro !== undefined ? { draft_intro: p.draftIntro } : {}),
    ...(p.draftClosing !== undefined ? { draft_closing: p.draftClosing } : {}),
    ...(p.questions !== undefined ? { questions: p.questions } : {}),
    ...(p.todoItems !== undefined ? { todo_items: p.todoItems } : {}),
    ...(p.confirmedFacts !== undefined ? { confirmed_facts: p.confirmedFacts } : {}),
    ...(p.reviewItems !== undefined ? { review_items: p.reviewItems } : {}),
    ...(p.highlights !== undefined ? { highlights: p.highlights } : {}),
    ...(p.formOpen !== undefined ? { form_open: p.formOpen } : {}),
  }

  const { data, error } = await auth.supabase.from('briefs').update(update).eq('id', id).select('id, updated_at')
  if (error) {
    console.error('[api/briefs/:id] update failed:', error)
    return jsonError(500, 'update_failed')
  }
  if (!data?.length) return jsonError(404, 'not_found')
  return NextResponse.json({ ok: true, updatedAt: data[0].updated_at })
}

/** DELETE /api/briefs/:id (also removes its uploaded files) */
export async function DELETE(_request: NextRequest, ctx: RouteContext<'/api/briefs/[id]'>) {
  const id = parseUuid((await ctx.params).id)
  if (!id) return jsonError(404, 'not_found')
  const auth = await requireUser()
  if (auth.error) return auth.error

  const { data: files } = await auth.supabase.from('brief_attachments').select('storage_path').eq('brief_id', id)
  const { data, error } = await auth.supabase.from('briefs').delete().eq('id', id).select('id')
  if (error) {
    console.error('[api/briefs/:id] delete failed:', error)
    return jsonError(500, 'delete_failed')
  }
  if (!data?.length) return jsonError(404, 'not_found')
  if (files?.length) {
    const { error: storageError } = await auth.supabase.storage
      .from(ATTACHMENT_BUCKET)
      .remove(files.map((f) => f.storage_path))
    if (storageError) console.error('[api/briefs/:id] file cleanup failed:', storageError)
  }
  return NextResponse.json({ ok: true })
}
