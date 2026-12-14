// Client–Freelancer Taste Match: compares the freelancer's answers to the client form with the
// client's own answers and turns the overlap into an alignment score (0–100).
// Pure and UI-free, so the scoring can be tested on its own or moved to the server later.

import type { BriefProject, FormSubmission, FormSubmissionAnswer, InteractiveQuestion } from '@/types/brief'

export interface QuestionMatch {
  questionId: string
  /** 0–1 agreement on this question. */
  similarity: number
  weight: number
  /** How it was compared: picked options, or the wording of free-text answers. */
  method: 'choices' | 'text'
}

export interface TasteMatchResult {
  /** 0–100, rounded. */
  score: number
  /** Questions both sides answered, i.e. what the score is based on. */
  compared: QuestionMatch[]
}

// Common words that say nothing about what either side wants.
const STOPWORDS = new Set(
  (
    'a an and are as at be but by can could do for from have i if in into is it its just like me my no not of on ' +
    'or our so some than that the their them then there these they this to too us was we were what when where which ' +
    'who will with would you your yours maybe really very also any want wants need needs think'
  ).split(' '),
)

/** Lower-cased content words with simple suffixes trimmed ("pages" ≈ "page", "launching" ≈ "launch"). */
function contentWords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s|ly)$/, '') : w))
  return new Set(words)
}

/** Dice overlap of content words (0–1). A lexical heuristic: it rewards shared specifics, not paraphrase. */
export function textSimilarity(a: string, b: string): number {
  const wa = contentWords(a)
  const wb = contentWords(b)
  if (wa.size === 0 || wb.size === 0) return 0
  let shared = 0
  for (const w of wa) if (wb.has(w)) shared++
  return (2 * shared) / (wa.size + wb.size)
}

function jaccard(a: string[], b: string[]): number {
  const sa = new Set(a)
  const sb = new Set(b)
  const union = new Set([...sa, ...sb])
  if (union.size === 0) return 0
  let shared = 0
  for (const x of sa) if (sb.has(x)) shared++
  return shared / union.size
}

/** The note part of an answer (what was typed beside the picked options). */
function noteOf(answer: FormSubmissionAnswer): string {
  const picked = (answer.choices ?? []).join(', ')
  if (!picked || !answer.answer.startsWith(picked)) return answer.answer
  return answer.answer.slice(picked.length).replace(/^ — /, '').trim()
}

function compareOne(
  question: InteractiveQuestion,
  mine: FormSubmissionAnswer,
  theirs: FormSubmissionAnswer,
): QuestionMatch {
  // Required questions are the brief's high-priority gaps, so they count more.
  const base = question.required ? 1.5 : 1
  const myChoices = mine.choices ?? []
  const theirChoices = theirs.choices ?? []

  if (myChoices.length && theirChoices.length) {
    const choiceScore = jaccard(myChoices, theirChoices)
    const myNote = noteOf(mine)
    const theirNote = noteOf(theirs)
    const similarity =
      myNote && theirNote ? 0.8 * choiceScore + 0.2 * textSimilarity(myNote, theirNote) : choiceScore
    return { questionId: question.id, similarity, weight: base, method: 'choices' }
  }

  // Free text on at least one side: compare the full answers. Word overlap is a weaker signal
  // than picking the same option, so these questions weigh a little less.
  return {
    questionId: question.id,
    similarity: textSimilarity(mine.answer, theirs.answer),
    weight: base * 0.75,
    method: 'text',
  }
}

/**
 * Scores the freelancer's answers against the client's, over the current questionnaire's questions
 * that both of them answered. Returns null when there is nothing in common to compare.
 */
export function compareAnswers(
  questionnaire: InteractiveQuestion[],
  freelancer: FormSubmissionAnswer[],
  client: FormSubmissionAnswer[],
): TasteMatchResult | null {
  const mine = new Map(freelancer.map((a) => [a.questionId, a]))
  const theirs = new Map(client.map((a) => [a.questionId, a]))
  const compared: QuestionMatch[] = []
  for (const q of questionnaire) {
    const a = mine.get(q.id)
    const b = theirs.get(q.id)
    if (a && b) compared.push(compareOne(q, a, b))
  }
  if (compared.length === 0) return null
  const totalWeight = compared.reduce((sum, m) => sum + m.weight, 0)
  const weighted = compared.reduce((sum, m) => sum + m.similarity * m.weight, 0)
  return { score: Math.round((weighted / totalWeight) * 100), compared }
}

/** The client's most recent form submission (re-submitting replaces the earlier answers). */
export function latestClientSubmission(project: Pick<BriefProject, 'submissions'>): FormSubmission | null {
  if (project.submissions.length === 0) return null
  return project.submissions.reduce((latest, s) => (s.createdAt > latest.createdAt ? s : latest))
}

export type AlignmentTier = 'excellent' | 'good' | 'moderate' | 'poor'

export function alignmentTier(score: number): AlignmentTier {
  if (score >= 80) return 'excellent'
  if (score >= 65) return 'good'
  if (score >= 40) return 'moderate'
  return 'poor'
}

export const TIER_LABEL: Record<AlignmentTier, string> = {
  excellent: 'Excellent alignment',
  good: 'Good alignment',
  moderate: 'Moderate alignment',
  poor: 'Poor alignment',
}

/** Recommendation for a score: three bands (80+, 50–79, below 50). */
export function alignmentMessage(score: number): string {
  if (score >= 80) return "Great alignment! You seem to understand the client's vision really well. You're on the same page!"
  if (score >= 50) return "You're getting there! A few preferences might need clarification before moving forward."
  return "Your understanding differs from the client's expectations. Consider scheduling a Google Meet or quick call to align on the vision before proceeding."
}
