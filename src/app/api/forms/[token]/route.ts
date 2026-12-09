import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { buildQuestionnaire, type QuestionSeed } from '@/lib/questionnaire'
import { createClient } from '@/lib/supabase/server'
import type { InteractiveQuestion } from '@/types/brief'

// Public endpoints for the client form at /f/<token>. No login: access is by the unguessable
// share token, and the database functions only expose the form's questions.

const Token = z.string().regex(/^[0-9a-f]{32}$/)

interface FormRow {
  title: string
  clientName: string
  freelancerName: string
  studioName: string
  open: boolean
  iteration: number
  /** category / reason are only returned once migration 20261208000000 is applied. */
  questions: QuestionSeed[]
}

/** What the client form page receives: the questionnaire, one question per screen. */
export interface PublicForm extends Omit<FormRow, 'questions'> {
  questions: InteractiveQuestion[]
}

/** GET /api/forms/:token */
export async function GET(_request: NextRequest, ctx: RouteContext<'/api/forms/[token]'>) {
  const token = Token.safeParse((await ctx.params).token)
  if (!token.success) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_client_form', { p_token: token.data })
  if (error) {
    console.error('[api/forms] get failed:', error)
    return NextResponse.json({ error: 'load_failed' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const row = data as FormRow
  const form: PublicForm = { ...row, questions: buildQuestionnaire(row.questions ?? []) }
  return NextResponse.json({ form }, { headers: { 'Cache-Control': 'no-store' } })
}

const Submit = z
  .object({
    name: z.string().trim().max(120).default(''),
    answers: z
      .array(
        z.object({
          questionId: z.string().max(100),
          question: z.string().max(1000),
          answer: z.string().max(2000),
          kind: z.enum(['mcq', 'text']).optional(),
          choices: z.array(z.string().max(300)).max(8).optional(),
        }),
      )
      .min(1)
      .max(20),
  })
  .strict()

const ERRORS: Record<string, { status: number; message: string }> = {
  form_not_found: { status: 404, message: 'This form link is not valid.' },
  form_closed: { status: 409, message: 'This form is closed. Please reply to the freelancer directly.' },
  empty_answers: { status: 400, message: 'Please answer at least one question.' },
  invalid_answers: { status: 400, message: 'Some answers are too long.' },
  too_many_pending: { status: 429, message: 'Answers were already sent and are waiting for review.' },
}

/** POST /api/forms/:token -> store the client's answers for the freelancer to review. */
export async function POST(request: NextRequest, ctx: RouteContext<'/api/forms/[token]'>) {
  const token = Token.safeParse((await ctx.params).token)
  if (!token.success) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const parsed = Submit.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation_failed', message: 'Some answers are too long.' }, { status: 400 })
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('submit_client_form', {
    p_token: token.data,
    p_answers: parsed.data.answers,
    p_name: parsed.data.name,
  })
  if (error) {
    const known = Object.keys(ERRORS).find((k) => error.message.includes(k))
    if (known) return NextResponse.json({ error: known, message: ERRORS[known].message }, { status: ERRORS[known].status })
    console.error('[api/forms] submit failed:', error)
    return NextResponse.json({ error: 'submit_failed', message: 'Could not send your answers. Please try again.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true }, { status: 201 })
}
