// Shared types and helpers for the landing-page demo chat. The demo answers come from fixed
// samples (src/lib/demoSamples.ts); this turns one into an unsaved brief the workspace
// components can render.

import { DEFAULT_GUIDED_ANSWERS, type BriefProject } from '@/types/brief'

/** The analysis part of a brief: everything the review board, draft and trackers read. */
export type DemoAnalysis = Pick<
  BriefProject,
  | 'highlights'
  | 'reviewItems'
  | 'confirmedFacts'
  | 'todoItems'
  | 'questions'
  | 'draftIntro'
  | 'draftClosing'
  | 'analysisEngine'
  | 'analysisMeta'
>

/** A throwaway, unsaved brief around a demo analysis, so the workspace components can render it. */
export function toDemoProject(params: {
  id: string
  title: string
  originalText: string
  analysis: DemoAnalysis
}): BriefProject {
  const now = new Date().toISOString()
  return {
    id: params.id,
    title: params.title,
    clientName: 'Your client',
    createdAt: now,
    updatedAt: now,
    stage: 'split-review',
    iteration: 0,
    originalText: params.originalText,
    attachments: [],
    guidedAnswers: DEFAULT_GUIDED_ANSWERS,
    followUps: [],
    submissions: [],
    shareToken: '',
    formOpen: false,
    ...params.analysis,
  }
}
