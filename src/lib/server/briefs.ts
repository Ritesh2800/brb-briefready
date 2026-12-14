import 'server-only'

import { NextResponse } from 'next/server'
import { z } from 'zod'

import { createClient } from '@/lib/supabase/server'
import type {
  AnalysisMeta,
  BriefAttachment,
  BriefProject,
  FollowUpEntry,
  FormSubmission,
  FreelancerProfile,
  GuidedAnswers,
} from '@/types/brief'
import { DEFAULT_GUIDED_ANSWERS, TRACKER_CATEGORIES } from '@/types/brief'

import { formatSize } from './attachments'

// ---------------------------------------------------------------------------
// Auth helper
// ---------------------------------------------------------------------------

export type Supabase = Awaited<ReturnType<typeof createClient>>

export async function requireUser(): Promise<
  { supabase: Supabase; userId: string; email: string | undefined; error?: undefined } | { error: NextResponse }
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) }
  return { supabase, userId: user.id, email: user.email }
}

export function jsonError(status: number, error: string, message?: string) {
  return NextResponse.json({ error, ...(message ? { message } : {}) }, { status })
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export const GuidedAnswersSchema = z.object({
  pricingModel: z.enum(['Fixed scope', 'Milestone-based', 'Hourly / Retainer']),
  contentOwner: z.enum(['Client provides', 'Freelancer writes', 'To be decided']),
  revisionRounds: z.enum(['2 rounds', '3 rounds', 'Flexible']),
  extraNotes: z.string().max(500),
})

const Category = z.enum(TRACKER_CATEGORIES)
const Priority = z.enum(['high', 'medium', 'low'])
const Round = z.union([z.literal(0), z.literal(1), z.literal(2)])

export const QuestionSchema = z.object({
  id: z.string().max(100),
  priority: Priority,
  question: z.string().max(1000),
  reason: z.string().max(300),
  included: z.boolean(),
  category: Category,
})

export const TodoSchema = z.object({
  id: z.string().max(100),
  category: Category,
  task: z.string().max(600),
  severity: z.enum(['missing', 'unclear']),
  priority: Priority,
  done: z.boolean(),
  linkedQuote: z.string().max(600).optional(),
  round: Round,
})

export const FactSchema = z.object({
  id: z.string().max(120),
  category: Category,
  label: z.string().max(600),
  detail: z.string().max(2000),
  quote: z.string().max(600).optional(),
  round: Round,
  resolved: z.boolean().optional(),
})

/** Review items / highlights come from the analysis, so limits are generous (abuse guard only). */
export const ReviewItemSchema = z.object({
  id: z.string().max(100),
  status: z.enum(['confirmed', 'unclear', 'missing']),
  category: Category,
  title: z.string().max(2000),
  quote: z.string().max(10000).optional(),
  explanation: z.string().max(10000),
  round: Round,
  movedByUser: z.boolean().optional(),
  suggestedQuestion: z.string().max(4000).optional(),
  questionId: z.string().max(100).optional(),
  todoId: z.string().max(100).optional(),
  factId: z.string().max(120).optional(),
})

export const HighlightSchema = z.object({
  id: z.string().max(100),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  text: z.string().max(10000),
  status: z.enum(['confirmed', 'unclear']),
  reviewId: z.string().max(100),
  reason: z.string().max(10000),
})

export function parseUuid(id: string): string | null {
  return z.uuid().safeParse(id).success ? id : null
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

export interface BriefRow {
  id: string
  user_id: string
  title: string
  client_name: string
  stage: 'composer' | 'split-review'
  iteration: number
  original_text: string
  guided_answers: Partial<GuidedAnswers>
  highlights: BriefProject['highlights']
  review_items: BriefProject['reviewItems']
  confirmed_facts: BriefProject['confirmedFacts']
  todo_items: BriefProject['todoItems']
  questions: BriefProject['questions']
  draft_intro: string
  draft_closing: string
  analysis_engine: 'ai' | 'rules' | null
  analysis_meta: AnalysisMeta
  share_token: string
  form_open: boolean
  created_at: string
  updated_at: string
  brief_followups?: FollowupRow[]
  brief_attachments?: AttachmentRow[]
  form_submissions?: SubmissionRow[]
}

export interface FollowupRow {
  round: number
  source: 'freelancer' | 'client_form'
  reply_text: string
  resolved_count: number
  summary_note: string
  created_at: string
}

export interface AttachmentRow {
  id: string
  name: string
  size_bytes: number
  mime_type: string
  kind: 'document' | 'image' | 'brief'
  storage_path: string
  extracted_text?: string
  extract_status: BriefAttachment['extractStatus']
  created_at: string
}

export interface SubmissionRow {
  id: string
  submitter_name: string
  answers: FormSubmission['answers']
  applied_round: number | null
  created_at: string
}

/** Columns + related rows the UI needs (never includes extracted text). */
export const BRIEF_SELECT = `
  id, user_id, title, client_name, stage, iteration, original_text, guided_answers,
  highlights, review_items, confirmed_facts, todo_items, questions, draft_intro, draft_closing,
  analysis_engine, analysis_meta, share_token, form_open, created_at, updated_at,
  brief_followups ( round, source, reply_text, resolved_count, summary_note, created_at ),
  brief_attachments ( id, name, size_bytes, mime_type, kind, storage_path, extract_status, created_at ),
  form_submissions ( id, submitter_name, answers, applied_round, created_at )
`

export function toAttachment(row: AttachmentRow): BriefAttachment {
  return {
    id: row.id,
    name: row.name,
    sizeBytes: Number(row.size_bytes),
    sizeLabel: formatSize(Number(row.size_bytes)),
    mimeType: row.mime_type,
    kind: row.kind,
    extractStatus: row.extract_status,
  }
}

export function toProject(row: BriefRow): BriefProject {
  const followUps: FollowUpEntry[] = (row.brief_followups ?? [])
    .sort((a, b) => a.round - b.round)
    .map((f) => ({
      round: f.round as 1 | 2,
      source: f.source,
      clientReply: f.reply_text,
      timestamp: f.created_at,
      resolvedCount: f.resolved_count,
      summaryNote: f.summary_note,
    }))
  const submissions: FormSubmission[] = (row.form_submissions ?? [])
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((s) => ({
      id: s.id,
      submitterName: s.submitter_name,
      answers: s.answers,
      appliedRound: (s.applied_round as 1 | 2 | null) ?? null,
      createdAt: s.created_at,
    }))
  return {
    id: row.id,
    title: row.title,
    clientName: row.client_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    stage: row.stage,
    iteration: Math.min(2, Math.max(0, row.iteration)) as 0 | 1 | 2,
    originalText: row.original_text,
    attachments: (row.brief_attachments ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(toAttachment),
    guidedAnswers: { ...DEFAULT_GUIDED_ANSWERS, ...row.guided_answers },
    highlights: row.highlights ?? [],
    reviewItems: row.review_items ?? [],
    confirmedFacts: row.confirmed_facts ?? [],
    todoItems: row.todo_items ?? [],
    draftIntro: row.draft_intro,
    draftClosing: row.draft_closing,
    questions: row.questions ?? [],
    followUps,
    submissions,
    shareToken: row.share_token,
    formOpen: row.form_open,
    analysisEngine: row.analysis_engine,
    analysisMeta: row.analysis_meta ?? {},
  }
}

export async function loadBrief(supabase: Supabase, id: string): Promise<BriefRow | null> {
  const { data, error } = await supabase.from('briefs').select(BRIEF_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return (data as BriefRow | null) ?? null
}

/** The signed-in freelancer's profile, as the analysis needs it. */
export async function loadFreelancer(
  supabase: Supabase,
  userId: string,
): Promise<Pick<FreelancerProfile, 'name' | 'studioName' | 'discipline' | 'services' | 'typicalClient' | 'tone'>> {
  const { data } = await supabase
    .from('profiles')
    .select('full_name, onboarding')
    .eq('id', userId)
    .maybeSingle()
  const o = (data?.onboarding ?? {}) as Record<string, unknown>
  const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v : fallback)
  const tone = str(o.tone, 'Consultative')
  return {
    name: str(data?.full_name, ''),
    studioName: str(o.studioName, ''),
    discipline: str(o.discipline, 'Product & UI/UX Design') as FreelancerProfile['discipline'],
    services: Array.isArray(o.services) ? (o.services.filter((s) => typeof s === 'string') as string[]) : [],
    typicalClient: str(o.typicalClient, 'Startups') as FreelancerProfile['typicalClient'],
    tone: (['Warm', 'Concise', 'Consultative'].includes(tone) ? tone : 'Consultative') as FreelancerProfile['tone'],
  }
}
