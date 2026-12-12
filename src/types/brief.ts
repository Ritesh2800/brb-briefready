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

/**
 * Backend / Claude API contract for Shareable Client Questionnaire Links:
 * The frontend checks `question.kind === 'mcq'` to render selectable options
 * (plus optional custom note) vs `question.kind === 'text'` for an open text box.
 * Only one InteractiveQuestion is displayed on screen at a time.
 */
export type QuestionnaireItemKind = 'mcq' | 'text'

export interface QuestionnaireOption {
  id: string
  label: string
  hint?: string
}

export interface InteractiveQuestion {
  id: string
  /** Determines UI input control: 'mcq' (option cards) or 'text' (open text area) */
  kind: QuestionnaireItemKind
  prompt: string
  helperText?: string
  category: TrackerCategory
  /** 'original-draft' maps from DraftQuestion items; 'ai-deep-dive' adds creative follow-up context */
  source: 'original-draft' | 'ai-deep-dive'
  required: boolean
  /** Provided when kind === 'mcq' */
  options?: QuestionnaireOption[]
  allowMultiple?: boolean
  /** Allows adding a quick custom note alongside an MCQ choice */
  allowCustomInput?: boolean
  /** Provided when kind === 'text' (or custom input note) */
  placeholder?: string
}

export interface ClientQuestionAnswer {
  questionId: string
  prompt: string
  kind: QuestionnaireItemKind
  category: TrackerCategory
  selectedOptionIds?: string[]
  selectedLabels?: string[]
  textValue?: string
}

export interface ClientFormSubmission {
  id: string
  submittedAt: string
  submittedByName: string
  submittedByEmail?: string
  answers: ClientQuestionAnswer[]
}

export type MeetingSummaryFactInput = Pick<TrackerFact, 'category' | 'label' | 'detail' | 'quote'>
export type MeetingSummaryTodoInput = Pick<TrackerTodo, 'category' | 'task' | 'severity' | 'priority' | 'linkedQuote'>

export interface MeetingSummary {
  id: string
  createdAt: string
  source: 'call-end' | 'interval'
  transcriptCount: number
  summary: string
  newFacts: MeetingSummaryFactInput[]
  newTodos: MeetingSummaryTodoInput[]
}

export interface BriefProject {
  meetingSummaries?: MeetingSummary[]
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
  interactiveQuestions?: InteractiveQuestion[]
  clientSubmission?: ClientFormSubmission
  followUps: FollowUpEntry[]
  shareUrl: string
  /** Finished live-call sessions (Google Meet) with their generated summaries */
  meetSessions?: MeetSession[]
}

/* ───────────── Live Meet (Clarifi side-by-side) ───────────── */

export type MeetSpeakerRole = 'client' | 'freelancer'

export interface MeetLine {
  id: string
  speaker: string
  role: MeetSpeakerRole
  text: string
  /** Seconds since the call started */
  at: number
}

export interface MeetBoardItem {
  id: string
  label: string
  category: TrackerCategory
  detail: string
  quote?: string
  speaker?: string
}

export interface MeetBoard {
  told: MeetBoardItem[]
  unclear: MeetBoardItem[]
  missing: MeetBoardItem[]
  decisions: string[]
  actionItems: string[]
  /** 0-100: share of the standard brief topics that have been covered */
  coveragePct: number
}

export interface MeetSummary {
  overview: string
  durationLabel: string
  lineCount: number
  coverageBefore: number
  coverageAfter: number
  board: MeetBoard
}

export interface MeetSession {
  id: string
  source: 'extension' | 'demo'
  startedAt: string
  meetUrl?: string
  lines: MeetLine[]
  summary: MeetSummary
}
