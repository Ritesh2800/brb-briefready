import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { BRIEF_SELECT, GuidedAnswersSchema, jsonError, requireUser, toProject, type BriefRow } from '@/lib/server/briefs'

/** GET /api/briefs -> the signed-in freelancer's briefs, newest first. */
export async function GET() {
  const auth = await requireUser()
  if (auth.error) return auth.error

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
    /** Copy an existing brief (text, analysis and drafts; not follow-ups, files or form answers). */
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
        'title, client_name, stage, original_text, guided_answers, highlights, review_items, confirmed_facts, todo_items, questions, draft_intro, draft_closing, analysis_engine, analysis_meta',
      )
      .eq('id', parsed.data.duplicateOf)
      .maybeSingle()
    if (error || !src) return jsonError(404, 'not_found')
    insert = {
      ...src,
      user_id: auth.userId,
      title: `${src.title} (Copy)`.slice(0, 200),
      iteration: 0,
    }
  }

  const { data, error } = await auth.supabase.from('briefs').insert(insert).select(BRIEF_SELECT).single()
  if (error) {
    console.error('[api/briefs] create failed:', error)
    return jsonError(500, 'create_failed')
  }
  return NextResponse.json({ brief: toProject(data as BriefRow) }, { status: 201 })
}
