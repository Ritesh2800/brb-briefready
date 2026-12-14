// Builds the client questionnaire (one question per screen at /f/<token>) from a brief's questions.
// Pure and shared: the public form API builds it from the database, and the freelancer's
// "Client Form" dialog builds the same list so they see exactly what the client will see.

import type {
  BriefProject,
  InteractiveQuestion,
  QuestionnaireOption,
  TrackerCategory,
} from '@/types/brief'

/** The parts of a brief question the questionnaire needs (the public API has no more than this). */
export interface QuestionSeed {
  id: string
  question: string
  priority: string
  reason?: string
  category?: string
}

interface McqBlueprint {
  pattern: RegExp
  category: TrackerCategory
  helperText: string
  options: QuestionnaireOption[]
  allowMultiple?: boolean
  placeholder: string
}

// Multiple-choice templates for common scope questions. Matched against the question text and reason;
// every template also lets the client add a note, so no answer is forced into a box.
const MCQ_BLUEPRINTS: McqBlueprint[] = [
  {
    pattern: /\b(launch|target date|deadline|asap|quickly|turnaround|timeline|schedule)\b/i,
    category: 'Timeline & Dates',
    helperText: 'Helps map milestones and review windows accurately.',
    placeholder: 'Exact target date or upcoming event (optional)...',
    options: [
      { id: 'sprint', label: 'As soon as possible (2–3 weeks)', hint: 'Fast-tracked, focused delivery' },
      { id: 'standard', label: 'Within 4–6 weeks', hint: 'Standard collaborative pace' },
      { id: 'event', label: 'Tied to a specific event or launch date', hint: 'Share the date below' },
      { id: 'flexible', label: 'Flexible — let’s plan realistic dates together' },
    ],
  },
  {
    pattern: /\b(pages?|screens?|views?|sitemap|templates?)\b/i,
    category: 'Deliverables & Scope',
    helperText: 'Defines the exact scope so nothing surprises anyone mid-project.',
    placeholder: 'List the pages or screens you already have in mind...',
    options: [
      { id: 'lean', label: '1–3 core pages / screens', hint: 'Landing + key conversion flow' },
      { id: 'studio', label: '4–6 tailored pages', hint: 'Complete marketing or studio presence' },
      { id: 'expanded', label: '7–12+ pages or app views', hint: 'Multi-flow product or content hub' },
      { id: 'advise', label: 'Recommend the right structure for our goal' },
    ],
  },
  {
    pattern: /\b(copy|copywriting|content|imagery|photos|assets|media)\b/i,
    category: 'Constraints & Assets',
    helperText: 'Clarifies what is ready before design starts.',
    placeholder: 'Links to existing Figma, Drive or copy (optional)...',
    options: [
      { id: 'ready', label: 'Final copy & visuals are ready now' },
      { id: 'rough', label: 'Rough notes ready — would love light polish' },
      { id: 'create', label: 'Need copywriting & art direction included' },
      { id: 'hybrid', label: 'Mix of existing brand assets + new creation' },
    ],
  },
  {
    pattern: /\b(modern|clean|simple|aesthetic|style|visual|vibe|brand|look)\b/i,
    category: 'Goals & Audience',
    helperText: 'Gives a clear visual direction before exploring layouts.',
    placeholder: 'Drop 1–2 website/product URLs whose look you love (optional)...',
    options: [
      { id: 'minimal', label: 'Minimal & Editorial', hint: 'High whitespace, crisp typography' },
      { id: 'architectural', label: 'Bold & Architectural', hint: 'Structured grid, confident contrast' },
      { id: 'tactile', label: 'Warm & Fluid', hint: 'Tactile surfaces & subtle motion' },
      { id: 'tech', label: 'Modern SaaS / High-Precision', hint: 'Product-first clarity' },
    ],
  },
  {
    pattern: /\b(devices?|browsers?|desktop|tablet|mobile)\b/i,
    category: 'Deliverables & Scope',
    helperText: 'Sets which screens and browsers get designed and tested.',
    placeholder: 'Specific devices, browsers or mobile-only behaviour (optional)...',
    allowMultiple: true,
    options: [
      { id: 'desktop', label: 'Desktop' },
      { id: 'mobile', label: 'Mobile phones' },
      { id: 'tablet', label: 'Tablets' },
      { id: 'legacy', label: 'Older browsers need support too' },
    ],
  },
  {
    pattern: /\b(integrat\w*|connect to|crm|analytics|api|third-party)\b/i,
    category: 'Constraints & Assets',
    helperText: 'Lets the right connections be planned before the build starts.',
    placeholder: 'Name the tools or services, with links if handy (optional)...',
    allowMultiple: true,
    options: [
      { id: 'crm', label: 'CRM or email marketing tool' },
      { id: 'analytics', label: 'Analytics / tracking' },
      { id: 'payments', label: 'Payments' },
      { id: 'custom-api', label: 'Our own API or database' },
      { id: 'none', label: 'Nothing to connect' },
    ],
  },
]

const CATEGORIES: readonly string[] = [
  'Goals & Audience',
  'Deliverables & Scope',
  'Timeline & Dates',
  'Constraints & Assets',
] satisfies TrackerCategory[]

const MAX_QUESTIONS = 8
/** submit_client_form accepts at most 20 answers. */
const MAX_ANSWERS = 20

/**
 * Turns the brief's open questions into the client questionnaire: known topics become multiple choice
 * (with an optional note), everything else an open text answer. Up to three optional, technical
 * "extra" questions follow (fixed wording, skipped when the brief already covers the topic), as long
 * as there is room.
 */
export function buildQuestionnaire(questions: QuestionSeed[]): InteractiveQuestion[] {
  const items = questions.map((q): InteractiveQuestion => {
    const reason = q.reason ?? ''
    const known = CATEGORIES.includes(q.category ?? '') ? (q.category as TrackerCategory) : undefined
    const matched = MCQ_BLUEPRINTS.find((rule) => rule.pattern.test(`${q.question} ${reason}`))
    if (matched) {
      return {
        id: q.id,
        kind: 'mcq',
        prompt: q.question,
        helperText: matched.helperText,
        category: known ?? matched.category,
        source: 'original-draft',
        required: q.priority === 'high',
        options: matched.options,
        allowMultiple: matched.allowMultiple,
        allowCustomInput: true,
        placeholder: matched.placeholder,
      }
    }
    return {
      id: q.id,
      kind: 'text',
      prompt: q.question,
      helperText: 'Share concrete details, constraints, or links in your own words.',
      category: known ?? 'Deliverables & Scope',
      source: 'original-draft',
      required: q.priority === 'high',
      placeholder: 'Write your answer here — short bullets or rough notes are great...',
    }
  })

  const asked = questions.map((q) => q.question).join(' ')
  const deepDives: InteractiveQuestion[] = []
  if (!/\b(existing|current) (site|website|app|setup|files|code)\b|\b(migrat\w*|redesign|rebuild)\b/i.test(asked)) {
    deepDives.push({
      id: 'deep-existing',
      kind: 'mcq',
      prompt: 'Is there anything existing this builds on?',
      helperText: 'Tells whether the work starts from scratch or has to fit something already live.',
      category: 'Constraints & Assets',
      source: 'extra',
      required: false,
      allowMultiple: true,
      allowCustomInput: true,
      placeholder: 'Links to the current site, repo, Figma or files (optional)...',
      options: [
        { id: 'scratch', label: 'Starting from scratch' },
        { id: 'site', label: 'A current website or app to redesign or migrate' },
        { id: 'design', label: 'Existing designs or a Figma file' },
        { id: 'code', label: 'An existing codebase or CMS to extend' },
      ],
    })
  }
  deepDives.push({
    id: 'deep-references',
    kind: 'text',
    prompt: 'Any reference links you admire — or anything from your current setup you want to avoid repeating?',
    helperText: 'Optional, but it speeds up the first round a lot.',
    category: 'Goals & Audience',
    source: 'extra',
    required: false,
    placeholder: 'e.g. “Love linear.app’s typography; avoid cluttered stock photos or slow popups.”',
  })
  if (!/\b(cms|handoff|maintain|update|hosting|analytics)\b/i.test(asked)) {
    deepDives.push({
      id: 'deep-handoff',
      kind: 'mcq',
      prompt: 'After launch, how do you plan to update content or add new items?',
      helperText: 'Makes sure the right editing or handoff setup is planned from day one.',
      category: 'Constraints & Assets',
      source: 'extra',
      required: false,
      allowCustomInput: true,
      placeholder: 'Anything specific about hosting or editing (optional)...',
      options: [
        { id: 'cms', label: 'Self-serve CMS / easy visual editor for our team' },
        { id: 'code', label: 'Clean code / Figma handoff to internal devs' },
        { id: 'retainer', label: 'Occasional updates handled together post-launch' },
        { id: 'static', label: 'Mostly set-and-forget once live' },
      ],
    })
  }

  // Every brief question stays (up to the 20 answers a submission may hold); deep dives fill the rest up to 8.
  return [...items, ...deepDives].slice(0, Math.min(MAX_ANSWERS, Math.max(items.length, MAX_QUESTIONS)))
}

/** The questionnaire for a brief, as the client will see it. */
export function questionnaireFor(project: Pick<BriefProject, 'questions'>): InteractiveQuestion[] {
  return buildQuestionnaire(project.questions.filter((q) => q.included))
}

/** Plain-text answer stored for a question: chosen options, then the client's note. */
export function answerText(choices: string[], note: string): string {
  const picked = choices.join(', ')
  const text = note.trim()
  return [picked, text].filter(Boolean).join(' — ')
}

/** The client's own note inside an answerText() answer (empty if they only picked options). */
export function noteFromAnswer(answer: string, choices: string[]): string {
  const picked = choices.join(', ')
  if (!picked || !answer.startsWith(picked)) return answer
  return answer.slice(picked.length).replace(/^ — /, '').trim()
}

/** Whether the client sent answers through the form that the freelancer hasn't applied or dismissed. */
export function hasPendingAnswers(project: Pick<BriefProject, 'submissions'>): boolean {
  return project.submissions.some((s) => s.appliedRound === null)
}
