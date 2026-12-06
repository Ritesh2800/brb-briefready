export type Discipline =
  | 'Product & UI/UX Design'
  | 'Full-Stack Web Development'
  | 'Brand Identity & Visual Design'
  | 'No-Code / Webflow & Framer'
  | 'Copywriting & Content Strategy'

export type TypicalClient = 'Startups' | 'Agencies' | 'SMBs' | 'Enterprise'

export type DraftTone = 'Warm' | 'Concise' | 'Consultative'

export interface FreelancerProfile {
  name: string
  email: string
  studioName: string
  discipline: Discipline
  services: string[]
  typicalClient: TypicalClient
  tone: DraftTone
  onboarded: boolean
}

export type BriefItemStatus = 'confirmed' | 'unclear' | 'missing'

export type TrackerCategory =
  | 'Goals & Audience'
  | 'Deliverables & Scope'
  | 'Timeline & Dates'
  | 'Constraints & Assets'

export interface BriefAttachment {
  id: string
  name: string
  sizeLabel: string
  kind: 'document' | 'image' | 'brief'
}

export interface GuidedAnswers {
  pricingModel: 'Fixed scope' | 'Milestone-based' | 'Hourly / Retainer'
  contentOwner: 'Client provides' | 'Freelancer writes' | 'To be decided'
  revisionRounds: '2 rounds' | '3 rounds' | 'Flexible'
  extraNotes: string
}

export interface ReviewItem {
  id: string
  status: BriefItemStatus
  category: TrackerCategory
  title: string
  quote?: string
  explanation: string
  round: 0 | 1 | 2
  movedByUser?: boolean
  suggestedQuestion?: string
}

export interface TextHighlight {
  id: string
  start: number
  end: number
  text: string
  status: 'confirmed' | 'unclear'
  reviewId: string
  reason: string
}

export interface TrackerFact {
  id: string
  category: TrackerCategory
  label: string
  detail: string
  quote?: string
  round: 0 | 1 | 2
  resolved?: boolean
}

export interface TrackerTodo {
  id: string
  category: TrackerCategory
  task: string
  severity: 'missing' | 'unclear'
  priority: 'high' | 'medium' | 'low'
  done: boolean
  linkedQuote?: string
  round: 0 | 1 | 2
}

export interface DraftQuestion {
  id: string
  priority: 'high' | 'medium' | 'low'
  question: string
  reason: string
  included: boolean
  category: TrackerCategory
}

export interface FollowUpEntry {
  round: 1 | 2
  clientReply: string
  timestamp: string
  resolvedCount: number
  summaryNote: string
}

export interface BriefProject {
  id: string
  title: string
  clientName: string
  updatedAt: string
  stage: 'composer' | 'split-review'
  iteration: 0 | 1 | 2
  originalText: string
  attachments: BriefAttachment[]
  guidedAnswers: GuidedAnswers
  highlights: TextHighlight[]
  reviewItems: ReviewItem[]
  confirmedFacts: TrackerFact[]
  todoItems: TrackerTodo[]
  draftIntro: string
  draftClosing: string
  questions: DraftQuestion[]
  followUps: FollowUpEntry[]
  shareUrl: string
}
