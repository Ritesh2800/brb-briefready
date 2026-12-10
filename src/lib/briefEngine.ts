import type {
  BriefAttachment,
  BriefProject,
  ClientFormSubmission,
  DraftQuestion,
  FreelancerProfile,
  GuidedAnswers,
  InteractiveQuestion,
  QuestionnaireOption,
  ReviewItem,
  TextHighlight,
  TrackerCategory,
  TrackerFact,
  TrackerTodo,
} from '@/types/brief'

export function buildShareUrl(projectId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://clarifi.app'
  return `${origin}/?client-form=${encodeURIComponent(projectId)}`
}

export function normalizeShareUrl(projectId: string, currentUrl?: string): string {
  if (
    currentUrl &&
    typeof window !== 'undefined' &&
    currentUrl.startsWith(window.location.origin) &&
    currentUrl.includes('client-form=')
  ) {
    return currentUrl
  }
  return buildShareUrl(projectId)
}

export const DEFAULT_GUIDED_ANSWERS: GuidedAnswers = {
  pricingModel: 'Fixed scope',
  contentOwner: 'To be decided',
  revisionRounds: '2 rounds',
  extraNotes: '',
}

export const SAMPLE_PRESETS: {
  id: string
  label: string
  clientName: string
  title: string
  text: string
  attachments: BriefAttachment[]
  sampleFollowUp1: string
  sampleFollowUp2: string
}[] = [
  {
    id: 'preset-modern-site',
    label: '"Modern website quickly"',
    clientName: 'Maya Lin · Northbound Studio',
    title: 'Northbound Marketing Website',
    text: `Hey! We need you to build a modern website quickly for our architecture studio Northbound. We definitely need a Home page, a Projects portfolio grid, and a Contact form that forwards leads to hello@northbound.co. Keep the layout simple and clean, and make sure it works smoothly on mobile. Would love to launch ASAP before our spring showcase if possible!`,
    attachments: [
      { id: 'att-1', name: 'Northbound-Moodboard.png', sizeLabel: '2.4 MB', kind: 'image' },
      { id: 'att-2', name: 'Studio-Bio-Notes.pdf', sizeLabel: '410 KB', kind: 'document' },
    ],
    sampleFollowUp1: `We need 5 pages total: Home, Studio, Projects, Journal, and Contact. Our launch target is May 15. We'll provide all project photography and architectural copy by April 28, and our budget range is $4,500–$6,000.`,
    sampleFollowUp2: `Let's include 2 rounds of design revisions, host it on Webflow or Vercel under our account, and our studio partner Maya will handle final sign-off.`,
  },
  {
    id: 'preset-saas-mvp',
    label: 'SaaS Dashboard MVP',
    clientName: 'Devon Ortiz · PulseMetric',
    title: 'PulseMetric Analytics MVP',
    text: `Hi there — looking for a product designer to redesign our SaaS analytics dashboard and onboarding flow. Right now users say the app feels cluttered. We want a sleek, intuitive UI in Figma with light mode only, plus a responsive billing settings view and export-to-CSV button. Timeline is tight (thinking around 4 weeks), and we already have a logo and brand palette ready to share. Let's keep things flexible on extra screens if needed.`,
    attachments: [
      { id: 'att-3', name: 'Current-App-Screenshots.pdf', sizeLabel: '5.1 MB', kind: 'brief' },
    ],
    sampleFollowUp1: `Core MVP covers 8 main Figma screens: Onboarding (3 steps), Overview Dashboard, Reports Table, Billing Settings, Team Permissions, and Empty States. Copy is ready from our PM, and target handoff date is June 10.`,
    sampleFollowUp2: `Budget cap is $7,500 fixed with 2 revision passes per milestone. Final acceptance will be signed off by our CTO once developer specs are annotated in Figma.`,
  },
  {
    id: 'preset-ecom-refresh',
    label: 'Boutique Store Refresh',
    clientName: 'Sienna Patel · Kora Botanicals',
    title: 'Kora Botanicals Storefront',
    text: `Hello! Our skincare store on Shopify needs a fresh homepage, product detail page, and cart drawer before our summer drop. We have 18 SKUs and want customers to filter by skin concern. Brand colors and product photos are ready, though we still need someone to help tighten the product descriptions. Hoping to get started soon with a reasonable budget.`,
    attachments: [
      { id: 'att-4', name: 'Kora-Product-Catalog.xlsx', sizeLabel: '820 KB', kind: 'document' },
    ],
    sampleFollowUp1: `Our summer drop launches July 1, so we want the live Shopify theme QA'd by June 24. Budget is $3,800–$4,800, and yes, please include copy polishing for the 18 SKU pages.`,
    sampleFollowUp2: `We'll need 2 revision rounds on the homepage and PDP templates, and I will give final launch approval.`,
  },
]

type VagueRule = {
  pattern: RegExp
  term: string
  explanation: string
  question: string
  category: TrackerCategory
}

const VAGUE_RULES: VagueRule[] = [
  {
    pattern: /\bmodern\b/gi,
    term: 'modern',
    explanation: '"Modern" is subjective—does this mean minimalist editorial, bold typography, dark SaaS, or motion-heavy?',
    question: 'Could you share 2–3 reference websites that capture what "modern" looks like to your team?',
    category: 'Goals & Audience',
  },
  {
    pattern: /\bsimple(?:\s+and\s+clean)?\b|\bclean\b|\bsleek\b|\bintuitive\b/gi,
    term: 'simple / clean',
    explanation: 'Unclear visual & structural bar—could mean a minimal single-column layout or reduced navigation depth.',
    question: 'What specific elements or clutter from your current setup should we remove to achieve a "simple" experience?',
    category: 'Deliverables & Scope',
  },
  {
    pattern: /\bquickly\b|\bASAP\b|\bsoon\b|\btight\b/gi,
    term: 'quickly / ASAP',
    explanation: 'Urgency without a calendar date—no launch day, review turnaround, or kickoff milestone is fixed.',
    question: 'What exact launch date or external deadline (e.g., showcase, campaign, or product drop) are we working toward?',
    category: 'Timeline & Dates',
  },
  {
    pattern: /\bflexible\b|\bif needed\b|\betc\.?\b/gi,
    term: 'flexible scope',
    explanation: 'Open-ended scope wording can lead to unbudgeted extra screens or mid-project scope creep.',
    question: 'Which deliverables are strictly required for v1 versus optional add-ons for a second phase?',
    category: 'Deliverables & Scope',
  },
  {
    pattern: /\breasonable budget\b|\breasonable\b/gi,
    term: 'reasonable budget',
    explanation: 'No numeric budget band is stated—expectations may differ significantly on scope depth.',
    question: 'What target budget range have you allocated for this phase so I can right-size the scope?',
    category: 'Constraints & Assets',
  },
  {
    pattern: /\bsmoothly on mobile\b|\bresponsive\b/gi,
    term: 'mobile / responsive',
    explanation: 'Mentions mobile support, but does not specify breakpoints, mobile-only interactions, or device testing targets.',
    question: 'Are there mobile-specific journeys (like sticky CTAs or mobile navigation patterns) that need special focus?',
    category: 'Deliverables & Scope',
  },
]

type ConfirmedDetector = {
  pattern: RegExp
  category: TrackerCategory
  titleBuilder: (match: string) => string
  explanation: string
}

const CONFIRMED_DETECTORS: ConfirmedDetector[] = [
  {
    pattern: /(?:Home\s*page|homepage|Projects\s*portfolio\s*grid|portfolio\s*grid|Contact\s*form[^.,;]*|Onboarding\s*flow|billing\s*settings\s*view|export-to-CSV\s*button|product\s*detail\s*page|cart\s*drawer|dashboard)/gi,
    category: 'Deliverables & Scope',
    titleBuilder: (m) => `Deliverable: ${capitalize(m.trim())}`,
    explanation: 'Explicitly named page, view, or functional deliverable requested by the client.',
  },
  {
    pattern: /(?:Shopify|Figma|Webflow|Vercel|light mode only|18 SKUs|filter by skin concern|forwards leads to [^\s.,;]+|around \d+\s*weeks?)/gi,
    category: 'Constraints & Assets',
    titleBuilder: (m) => `Constraint / Spec: ${capitalize(m.trim())}`,
    explanation: 'Concrete platform, format, integration, or quantitative constraint stated in the message.',
  },
  {
    pattern: /(?:already have a logo and brand palette|Brand colors and product photos are ready|architecture studio Northbound|skincare store)/gi,
    category: 'Constraints & Assets',
    titleBuilder: (m) => `Asset / Context: ${capitalize(m.trim())}`,
    explanation: 'Client explicitly noted available brand assets or business context.',
  },
  {
    pattern: /(?:before our spring showcase|before our summer drop|kickoff|May \d+|June \d+|July \d+|\$\d[\d,]*(?:\s*[–-]\s*\$?\d[\d,]*)?)/gi,
    category: 'Timeline & Dates',
    titleBuilder: (m) => `Milestone / Constraint: ${m.trim()}`,
    explanation: 'Concrete event milestone, date, or numeric budget mentioned by the client.',
  },
]

function capitalize(str: string): string {
  if (!str) return str
  return str.charAt(0).toUpperCase() + str.slice(1)
}

function dedupeHighlights(raw: TextHighlight[]): TextHighlight[] {
  const sorted = [...raw].sort((a, b) => a.start - b.start || b.end - b.start)
  const out: TextHighlight[] = []
  let lastEnd = -1
  for (const h of sorted) {
    if (h.start >= lastEnd) {
      out.push(h)
      lastEnd = h.end
    }
  }
  return out
}

export function analyzeClientRequest(params: {
  rawText: string
  attachments: BriefAttachment[]
  guided: GuidedAnswers
  profile: FreelancerProfile
  round?: 0 | 1 | 2
}): {
  highlights: TextHighlight[]
  reviewItems: ReviewItem[]
  confirmedFacts: TrackerFact[]
  todoItems: TrackerTodo[]
  questions: DraftQuestion[]
  interactiveQuestions: InteractiveQuestion[]
  draftIntro: string
  draftClosing: string
} {
  const { rawText, attachments, guided, profile, round = 0 } = params
  const text = rawText.trim()
  const highlights: TextHighlight[] = []
  const reviewItems: ReviewItem[] = []
  const confirmedFacts: TrackerFact[] = []
  const todoItems: TrackerTodo[] = []
  const questions: DraftQuestion[] = []
  const seenTitles = new Set<string>()

  // 1. Detect explicit confirmed phrases in the raw client text
  CONFIRMED_DETECTORS.forEach((detector, dIdx) => {
    const regex = new RegExp(detector.pattern.source, detector.pattern.flags)
    let match: RegExpExecArray | null
    while ((match = regex.exec(text)) !== null) {
      const phrase = match[0]
      const title = detector.titleBuilder(phrase)
      if (seenTitles.has(title.toLowerCase())) continue
      seenTitles.add(title.toLowerCase())

      const reviewId = `rev-conf-${dIdx}-${match.index}`
      highlights.push({
        id: `hl-conf-${dIdx}-${match.index}`,
        start: match.index,
        end: match.index + phrase.length,
        text: phrase,
        status: 'confirmed',
        reviewId,
        reason: detector.explanation,
      })
      reviewItems.push({
        id: reviewId,
        status: 'confirmed',
        category: detector.category,
        title,
        quote: phrase,
        explanation: detector.explanation,
        round,
      })
      confirmedFacts.push({
        id: `fact-${dIdx}-${match.index}`,
        category: detector.category,
        label: title.replace(/^(Deliverable|Constraint \/ Spec|Asset \/ Context|Milestone \/ Constraint):\s*/i, ''),
        detail: detector.explanation,
        quote: phrase,
        round,
      })
    }
  })

  // Fallback sentence-level confirmed extraction if custom paste doesn't hit specific demo phrases
  if (confirmedFacts.length === 0 && text.length > 0) {
    const firstSentence = text.split(/(?<=[.!?])\s+/)[0]?.slice(0, 120) ?? text.slice(0, 120)
    const idx = text.indexOf(firstSentence)
    if (idx >= 0 && firstSentence.length > 5) {
      const revId = 'rev-conf-fallback'
      highlights.push({
        id: 'hl-conf-fallback',
        start: idx,
        end: idx + firstSentence.length,
        text: firstSentence,
        status: 'confirmed',
        reviewId: revId,
        reason: 'Primary request statement captured from client message.',
      })
      reviewItems.push({
        id: revId,
        status: 'confirmed',
        category: 'Goals & Audience',
        title: 'Primary Request Context',
        quote: firstSentence,
        explanation: 'Core project goal identified in the opening statement.',
        round,
      })
      confirmedFacts.push({
        id: 'fact-fallback',
        category: 'Goals & Audience',
        label: 'Initial project intent stated',
        detail: firstSentence,
        quote: firstSentence,
        round,
      })
    }
  }

  // Incorporate attachment confirmations
  if (attachments.length > 0) {
    confirmedFacts.push({
      id: 'fact-attachments',
      category: 'Constraints & Assets',
      label: `${attachments.length} reference file${attachments.length > 1 ? 's' : ''} attached`,
      detail: attachments.map((a) => a.name).join(', '),
      round,
    })
  }

  // 2. Detect vague / unclear terms
  const seenVague = new Set<string>()
  VAGUE_RULES.forEach((rule, rIdx) => {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags)
    let match: RegExpExecArray | null
    while ((match = regex.exec(text)) !== null) {
      const phrase = match[0]
      const reviewId = `rev-unclear-${rIdx}-${match.index}`
      highlights.push({
        id: `hl-unclear-${rIdx}-${match.index}`,
        start: match.index,
        end: match.index + phrase.length,
        text: phrase,
        status: 'unclear',
        reviewId,
        reason: rule.explanation,
      })
      if (!seenVague.has(rule.term)) {
        seenVague.add(rule.term)
        reviewItems.push({
          id: reviewId,
          status: 'unclear',
          category: rule.category,
          title: `Vague term: "${phrase}"`,
          quote: phrase,
          explanation: rule.explanation,
          round,
        })
        todoItems.push({
          id: `todo-unclear-${rIdx}`,
          category: rule.category,
          task: `Clarify "${phrase}" — ${rule.explanation.split('—')[0].trim()}`,
          severity: 'unclear',
          priority: rule.category === 'Timeline & Dates' ? 'high' : 'medium',
          done: false,
          linkedQuote: phrase,
          round,
        })
        questions.push({
          id: `q-unclear-${rIdx}`,
          priority: rule.category === 'Timeline & Dates' ? 'high' : 'medium',
          question: rule.question,
          reason: `Triggered by vague phrasing "${phrase}"`,
          included: true,
          category: rule.category,
        })
      }
    }
  })

  // 3. Detect missing critical decisions
  const hasExactPageCount = /\b\d+\s*(pages?|screens?|views?|templates?)\b/i.test(text)
  const hasExplicitDate = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d{1,2}\/\d{1,2}\b/i.test(text)
  const hasBudget = /\$\s*\d+|\b\d+k\b|\bbudget\s*(is|of|:)\s*\$?\d+/i.test(text)
  const hasContentOwnership = /\b(provide|write|supply|ready)\s+(all\s+)?(the\s+)?(copy|content|text|descriptions|photos|photography)\b/i.test(text) || /\bcopy is ready\b/i.test(text)
  const hasRevisions = /\b\d+\s*rounds?\s*(of\s*)?(revisions?|feedback)\b|\brevision\b/i.test(text)
  const hasSignOff = /\b(sign-?off|approval|stakeholder|CTO|partner\s+\w+\s+will)\b/i.test(text)

  const missingSpecs: {
    missing: boolean
    id: string
    category: TrackerCategory
    title: string
    explanation: string
    todoTask: string
    priority: 'high' | 'medium' | 'low'
    question: string
  }[] = [
    {
      missing: !hasExactPageCount,
      id: 'miss-pages',
      category: 'Deliverables & Scope',
      title: 'Exact Page / Screen Count',
      explanation: 'No concrete total number of pages, templates, or screen states is settled (unresolved: To be confirmed).',
      todoTask: 'Confirm final list of pages / screens included in scope',
      priority: 'high',
      question: 'Besides the core items you mentioned, how many total pages or screens do you expect in this first release?',
    },
    {
      missing: !hasExplicitDate,
      id: 'miss-date',
      category: 'Timeline & Dates',
      title: 'Target Launch & Review Dates',
      explanation: 'No calendar launch date or feedback turnaround window is defined (unresolved: To be confirmed).',
      todoTask: 'Lock target launch date and client feedback turnaround window',
      priority: 'high',
      question: 'What exact target date are you aiming to launch by, and how quickly can your team review drafts?',
    },
    {
      missing: !hasContentOwnership,
      id: 'miss-content',
      category: 'Constraints & Assets',
      title: 'Content & Copywriting Ownership',
      explanation:
        guided.contentOwner === 'To be decided'
          ? 'Who supplies final text, copy, and photography is unstated (unresolved: To be confirmed).'
          : `Freelancer noted "${guided.contentOwner}" in guided setup — confirm directly with the client.`,
      todoTask: 'Confirm who writes & delivers final copy and media assets',
      priority: 'high',
      question: 'Will your team provide the final copy and imagery before design begins, or should I include content prep in the scope?',
    },
    {
      missing: !hasBudget,
      id: 'miss-budget',
      category: 'Constraints & Assets',
      title: 'Budget Band & Payment Terms',
      explanation: `No budget range specified yet for a ${guided.pricingModel.toLowerCase()} engagement (unresolved: To be confirmed).`,
      todoTask: 'Align on target budget range & milestone payment structure',
      priority: 'medium',
      question: `Since I typically structure projects on a ${guided.pricingModel.toLowerCase()} basis, do you have a budget range in mind for this phase?`,
    },
    {
      missing: !hasRevisions || !hasSignOff,
      id: 'miss-done',
      category: 'Goals & Audience',
      title: 'Definition of Done, Revisions & Sign-off',
      explanation: `Final approver and revision limit (default ${guided.revisionRounds}) are not confirmed by the client (unresolved: To be confirmed).`,
      todoTask: `Confirm final decision-maker & ${guided.revisionRounds} revision cap`,
      priority: 'medium',
      question: `Who holds final sign-off on deliverables, and does ${guided.revisionRounds} of revisions per milestone work for your team?`,
    },
  ]

  missingSpecs.forEach((spec) => {
    if (spec.missing) {
      reviewItems.push({
        id: `rev-${spec.id}`,
        status: 'missing',
        category: spec.category,
        title: spec.title,
        explanation: spec.explanation,
        round,
      })
      todoItems.push({
        id: `todo-${spec.id}`,
        category: spec.category,
        task: spec.todoTask,
        severity: 'missing',
        priority: spec.priority,
        done: false,
        round,
      })
      questions.push({
        id: `q-${spec.id}`,
        priority: spec.priority,
        question: spec.question,
        reason: `Missing decision: ${spec.title}`,
        included: true,
        category: spec.category,
      })
    } else {
      // Confirmed in text or follow-up!
      confirmedFacts.push({
        id: `fact-resolved-${spec.id}`,
        category: spec.category,
        label: spec.title,
        detail: 'Explicitly settled in client correspondence.',
        round,
      })
    }
  })

  // Apply freelancer guided notes if present
  if (guided.extraNotes.trim()) {
    confirmedFacts.push({
      id: 'fact-guided-notes',
      category: 'Constraints & Assets',
      label: 'Freelancer Scope Guardrail',
      detail: guided.extraNotes.trim(),
      round,
    })
  }

  // Sort prioritized questions (high -> medium -> low), cap cleanly at 6 max
  const prioWeight = { high: 0, medium: 1, low: 2 }
  questions.sort((a, b) => prioWeight[a.priority] - prioWeight[b.priority])

  const greetingByTone: Record<FreelancerProfile['tone'], string> = {
    Warm: `Thanks so much for sending this over! I'm excited about what you're building and want to make sure we lock down a few quick details before putting together a clear scope and timeline.`,
    Concise: `Thanks for sharing the project details. To prepare an accurate scope and timeline without guesswork, could you confirm these quick items?`,
    Consultative: `Thank you for the project overview—this looks like a great fit for my ${profile.discipline.toLowerCase()} workflow. Before finalizing deliverables and milestones, let's align on the open items below:`,
  }

  const closingByTone: Record<FreelancerProfile['tone'], string> = {
    Warm: `Once you share those details (or fill out the quick link), I'll send back a finalized deliverables checklist and kickoff plan. Looking forward to it!`,
    Concise: `Once confirmed, I'll lock the final brief, milestones, and kickoff schedule.`,
    Consultative: `As soon as we clarify these points, I'll update the scope checklist and send over a locked project plan with exact dates and deliverables.`,
  }

  const slicedQuestions = questions.slice(0, 6)
  const interactiveQuestions = generateInteractiveQuestions({
    questions: slicedQuestions,
    rawText,
    guided,
    profile,
  })

  return {
    highlights: dedupeHighlights(highlights),
    reviewItems: reviewItems.map((item) => {
      const matchingQ =
        questions.find(
          (q) =>
            (item.quote && q.reason.toLowerCase().includes(item.quote.toLowerCase())) ||
            q.reason.toLowerCase().includes(item.title.toLowerCase()),
        ) ?? null
      return {
        ...item,
        suggestedQuestion:
          matchingQ?.question ??
          (item.quote
            ? `Could you clarify what you have in mind for "${item.quote}"?`
            : `Could you share details on ${item.title.toLowerCase()}?`),
      }
    }),
    confirmedFacts,
    todoItems,
    questions: slicedQuestions,
    interactiveQuestions,
    draftIntro: greetingByTone[profile.tone],
    draftClosing: closingByTone[profile.tone],
  }
}

interface McqBlueprint {
  pattern: RegExp
  helperText: string
  options: QuestionnaireOption[]
  allowMultiple?: boolean
  allowCustomInput?: boolean
  placeholder?: string
}

const MCQ_BLUEPRINTS: McqBlueprint[] = [
  {
    pattern: /\b(launch|target date|deadline|asap|quickly|turnaround|timeline|schedule)\b/i,
    helperText: 'Helps us map sprint milestones and review windows accurately.',
    allowCustomInput: true,
    placeholder: 'Exact target date or upcoming event milestone (optional)...',
    options: [
      { id: 'sprint', label: 'As soon as possible (2–3 weeks)', hint: 'Fast-tracked focused delivery' },
      { id: 'standard', label: 'Within 4–6 weeks', hint: 'Standard collaborative pace' },
      { id: 'event', label: 'Tied to a specific event or launch date', hint: 'Share the date below' },
      { id: 'flexible', label: 'Flexible — let’s plan realistic dates together' },
    ],
  },
  {
    pattern: /\b(budget|pricing|cost|invest|milestone|payment)\b/i,
    helperText: 'Aligns deliverables and polish with your planned investment band.',
    allowCustomInput: true,
    placeholder: 'Any specific ceiling or milestone split preference (optional)...',
    options: [
      { id: 'mvp', label: '$1.5k – $3k · Focused Sprint' },
      { id: 'core', label: '$3k – $6k · Full Custom Build' },
      { id: 'flagship', label: '$6k – $12k+ · Flagship Studio Scope' },
      { id: 'open', label: 'Milestone-based / Recommend best tier' },
    ],
  },
  {
    pattern: /\b(pages?|screens?|views?|sitemap|templates?)\b/i,
    helperText: 'Defines exact scope so nothing surprises you mid-project.',
    allowCustomInput: true,
    placeholder: 'List specific extra pages or screens you already have in mind...',
    options: [
      { id: 'lean', label: '1–3 core pages / screens', hint: 'Landing + key conversion flow' },
      { id: 'studio', label: '4–6 tailored pages', hint: 'Complete marketing or studio presence' },
      { id: 'expanded', label: '7–12+ pages or app views', hint: 'Multi-flow product or content hub' },
      { id: 'advise', label: 'Recommend optimal structure for our goal' },
    ],
  },
  {
    pattern: /\b(copy|copywriting|content|imagery|photos|assets|media)\b/i,
    helperText: 'Clarifies handoff readiness before design sprints kick off.',
    allowCustomInput: true,
    placeholder: 'Any existing Figma, Drive, or copy links to mention (optional)...',
    options: [
      { id: 'ready', label: 'Final copy & visuals are ready now' },
      { id: 'rough', label: 'Rough notes ready — would love light polish' },
      { id: 'create', label: 'Need full copywriting & art direction included' },
      { id: 'hybrid', label: 'Mix of existing brand assets + new creation' },
    ],
  },
  {
    pattern: /\b(modern|clean|simple|aesthetic|style|visual|vibe|brand|look)\b/i,
    helperText: 'Gives us a clear aesthetic compass before exploring layouts.',
    allowCustomInput: true,
    placeholder: 'Drop 1–2 website/product URLs whose look you love (optional)...',
    options: [
      { id: 'minimal', label: 'Minimal & Editorial', hint: 'High whitespace, crisp typography' },
      { id: 'architectural', label: 'Bold & Architectural', hint: 'Structured grid, confident contrast' },
      { id: 'tactile', label: 'Warm & Fluid', hint: 'Tactile surfaces & subtle motion' },
      { id: 'tech', label: 'Modern SaaS / High-Precision', hint: 'Product-first clarity' },
    ],
  },
  {
    pattern: /\b(sign-?off|approv|revisions?|decision-?maker|stakeholder)\b/i,
    helperText: 'Keeps feedback rounds predictable and kickoff smooth.',
    allowCustomInput: true,
    placeholder: 'Names/roles of anyone joining reviews (optional)...',
    options: [
      { id: 'solo', label: 'Just me — fast direct sign-off' },
      { id: 'partners', label: '2–3 co-founders / core partners' },
      { id: 'committee', label: 'Wider team or leadership review' },
    ],
  },
]

export function generateInteractiveQuestions({
  questions,
  rawText,
  guided,
  profile,
}: {
  questions: DraftQuestion[]
  rawText: string
  guided: GuidedAnswers
  profile: FreelancerProfile
}): InteractiveQuestion[] {
  const included = questions.filter((q) => q.included)
  const items: InteractiveQuestion[] = included.map((q) => {
    const matched = MCQ_BLUEPRINTS.find((rule) => rule.pattern.test(`${q.question} ${q.reason}`))
    if (matched) {
      return {
        id: q.id,
        kind: 'mcq',
        prompt: q.question,
        helperText: matched.helperText,
        category: q.category,
        source: 'original-draft',
        required: q.priority === 'high',
        options: matched.options,
        allowMultiple: matched.allowMultiple,
        allowCustomInput: matched.allowCustomInput,
        placeholder: matched.placeholder,
      }
    }

    return {
      id: q.id,
      kind: 'text',
      prompt: q.question,
      helperText:
        q.reason && !q.reason.startsWith('Missing decision')
          ? q.reason
          : 'Share concrete details, constraints, or links in your own words.',
      category: q.category,
      source: 'original-draft',
      required: q.priority === 'high',
      placeholder: 'Write your answer here — short bullets or rough notes are great...',
    }
  })

  // Creative AI Deep-Dive extras contextualized to project brief & freelancer discipline
  const combined = `${rawText} ${included.map((i) => i.question).join(' ')}`
  const deepDives: InteractiveQuestion[] = [
    {
      id: 'ai-deep-impression',
      kind: 'mcq',
      prompt: 'When someone lands on the finished project for 5 seconds, what should click immediately?',
      helperText: 'Pick up to 2 priorities that define success for this release.',
      category: 'Goals & Audience',
      source: 'ai-deep-dive',
      required: false,
      allowMultiple: true,
      allowCustomInput: true,
      placeholder: 'Or describe your ideal visitor reaction in one sentence...',
      options: [
        { id: 'trust', label: 'Instant craft & studio credibility' },
        { id: 'conversion', label: 'Crystal-clear path to reach out / book' },
        { id: 'differentiation', label: 'Unmistakably different from competitors' },
        { id: 'clarity', label: 'Zero confusion about what we offer' },
      ],
    },
    {
      id: 'ai-deep-anti-pattern',
      kind: 'text',
      prompt: 'Any reference links you admire — or anything from your current setup you want to avoid repeating?',
      helperText: `Tailored for ${profile.discipline} kickoff calibration (${guided.pricingModel.toLowerCase()}).`,
      category: 'Goals & Audience',
      source: 'ai-deep-dive',
      required: false,
      placeholder: 'e.g., “Love linear.app’s typography; avoid cluttered stock photos or slow popups.”',
    },
  ]

  if (!/\b(cms|handoff|maintain|update|hosting|analytics)\b/i.test(combined)) {
    deepDives.push({
      id: 'ai-deep-handoff',
      kind: 'mcq',
      prompt: 'After launch, how do you envision updating content or new items?',
      helperText: 'Ensures we architect the right editing or handoff workflow from day one.',
      category: 'Constraints & Assets',
      source: 'ai-deep-dive',
      required: false,
      options: [
        { id: 'cms', label: 'Self-serve CMS / easy visual editor for our team' },
        { id: 'code', label: 'Clean code / Figma handoff to internal devs' },
        { id: 'retainer', label: 'Occasional updates handled together post-launch' },
        { id: 'static', label: 'Mostly set-and-forget once live' },
      ],
    })
  }

  return [...items, ...deepDives].slice(0, 8)
}

export function syncInteractiveQuestions(
  project: BriefProject,
  nextQuestions: DraftQuestion[],
  profile?: FreelancerProfile,
): InteractiveQuestion[] {
  const effectiveProfile: FreelancerProfile = profile ?? {
    name: 'Alex Rivera',
    email: 'alex@clarifi.app',
    studioName: 'Clarifi Studio',
    discipline: 'Product & UI/UX Design',
    services: [],
    typicalClient: 'Startups',
    tone: 'Consultative',
    onboarded: true,
  }
  return generateInteractiveQuestions({
    questions: nextQuestions,
    rawText: project.originalText,
    guided: project.guidedAnswers,
    profile: effectiveProfile,
  })
}

export function formatSubmissionAsReply(submission: ClientFormSubmission): string {
  const lines = submission.answers
    .map((ans) => {
      const choices = ans.selectedLabels?.join(', ')
      const detail = [choices, ans.textValue].filter(Boolean).join(' — ')
      return detail ? `${ans.prompt}: ${detail}` : null
    })
    .filter(Boolean)
  return lines.join('\n')
}

/**
 * Rebuilds questions and tracker lists smoothly whenever a freelancer drags a review card
 * across Confirmed / Unclear / Missing columns.
 */
export function syncReviewItemMove(
  project: BriefProject,
  itemId: string,
  targetStatus: ReviewItem['status'],
): Pick<BriefProject, 'reviewItems' | 'questions' | 'interactiveQuestions' | 'confirmedFacts' | 'todoItems'> {
  const targetItem = project.reviewItems.find((r) => r.id === itemId)
  if (!targetItem || targetItem.status === targetStatus) {
    return {
      reviewItems: project.reviewItems,
      questions: project.questions,
      interactiveQuestions: project.interactiveQuestions,
      confirmedFacts: project.confirmedFacts,
      todoItems: project.todoItems,
    }
  }

  const movedLabel =
    targetStatus === 'confirmed'
      ? 'Marked confirmed by you'
      : targetStatus === 'unclear'
        ? 'Marked unclear by you'
        : 'Moved here by you'

  const nextReviewItems = project.reviewItems.map((r) =>
    r.id === itemId
      ? {
          ...r,
          status: targetStatus,
          movedByUser: true,
          explanation: movedLabel,
        }
      : r,
  )

  const cleanTitle = targetItem.title.replace(
    /^(Deliverable|Constraint \/ Spec|Asset \/ Context|Milestone \/ Constraint|Vague term):\s*/i,
    '',
  )

  // Rebuild questions cleanly from items that are unclear or missing, preserving user edits on existing questions
  const linkedQId = `q-move-${itemId}`
  let nextQuestions = [...project.questions]
  let nextConfirmed = [...project.confirmedFacts]
  let nextTodos = [...project.todoItems]

  if (targetStatus === 'confirmed') {
    // Remove question matched to this item
    nextQuestions = nextQuestions.filter(
      (q) =>
        q.id !== linkedQId &&
        !(targetItem.quote && q.reason.toLowerCase().includes(targetItem.quote.toLowerCase())) &&
        !q.reason.toLowerCase().includes(targetItem.title.toLowerCase()),
    )
    // Remove from todoItems and add to confirmedFacts
    nextTodos = nextTodos.filter(
      (t) =>
        t.id !== `todo-move-${itemId}` &&
        !(targetItem.quote && t.linkedQuote?.toLowerCase() === targetItem.quote.toLowerCase()) &&
        !t.task.toLowerCase().includes(cleanTitle.toLowerCase()),
    )
    if (!nextConfirmed.some((f) => f.id === `fact-move-${itemId}`)) {
      nextConfirmed.push({
        id: `fact-move-${itemId}`,
        category: targetItem.category,
        label: cleanTitle,
        detail: 'Marked confirmed by you during review.',
        quote: targetItem.quote,
        round: project.iteration,
      })
    }
  } else {
    // Moved to unclear or missing: remove from confirmedFacts, ensure a question & todo exist
    nextConfirmed = nextConfirmed.filter(
      (f) =>
        f.id !== `fact-move-${itemId}` &&
        !(targetItem.quote && f.quote?.toLowerCase() === targetItem.quote.toLowerCase()) &&
        f.label.toLowerCase() !== cleanTitle.toLowerCase(),
    )

    const questionText =
      targetItem.suggestedQuestion ??
      (targetItem.quote
        ? `Could you clarify more details about "${targetItem.quote}"?`
        : `Could you confirm your expectations for ${cleanTitle.toLowerCase()}?`)

    const alreadyHasQuestion = nextQuestions.some(
      (q) =>
        q.id === linkedQId ||
        (targetItem.quote && q.reason.toLowerCase().includes(targetItem.quote.toLowerCase())) ||
        q.reason.toLowerCase().includes(targetItem.title.toLowerCase()),
    )

    if (!alreadyHasQuestion) {
      nextQuestions.push({
        id: linkedQId,
        priority: targetStatus === 'missing' ? 'high' : 'medium',
        question: questionText,
        reason: targetItem.quote ? `Clarify "${targetItem.quote}"` : cleanTitle,
        included: true,
        category: targetItem.category,
      })
    }

    const todoId = `todo-move-${itemId}`
    const hasTodo = nextTodos.some(
      (t) =>
        t.id === todoId ||
        (targetItem.quote && t.linkedQuote?.toLowerCase() === targetItem.quote.toLowerCase()),
    )
    if (!hasTodo) {
      nextTodos.push({
        id: todoId,
        category: targetItem.category,
        task:
          targetStatus === 'missing'
            ? `Confirm ${cleanTitle}`
            : `Clarify ${cleanTitle}`,
        severity: targetStatus,
        priority: targetStatus === 'missing' ? 'high' : 'medium',
        done: false,
        linkedQuote: targetItem.quote,
        round: project.iteration,
      })
    } else {
      nextTodos = nextTodos.map((t) =>
        t.id === todoId ||
        (targetItem.quote && t.linkedQuote?.toLowerCase() === targetItem.quote.toLowerCase())
          ? { ...t, severity: targetStatus, done: false }
          : t,
      )
    }
  }

  return {
    reviewItems: nextReviewItems,
    questions: nextQuestions,
    interactiveQuestions: syncInteractiveQuestions(project, nextQuestions),
    confirmedFacts: nextConfirmed,
    todoItems: nextTodos,
  }
}

export function createInitialSeedProjects(profile: FreelancerProfile): BriefProject[] {
  const p1 = SAMPLE_PRESETS[1]
  const analyzed1 = analyzeClientRequest({
    rawText: p1.text,
    attachments: p1.attachments,
    guided: {
      pricingModel: 'Fixed scope',
      contentOwner: 'Client provides',
      revisionRounds: '2 rounds',
      extraNotes: 'Exclude backend API engineering; Figma handoff only.',
    },
    profile,
    round: 0,
  })

  return [
    {
      id: 'proj-seed-1',
      title: p1.title,
      clientName: p1.clientName,
      updatedAt: 'Yesterday · 4:15 PM',
      stage: 'split-review',
      iteration: 1,
      originalText: p1.text,
      attachments: p1.attachments,
      guidedAnswers: {
        pricingModel: 'Fixed scope',
        contentOwner: 'Client provides',
        revisionRounds: '2 rounds',
        extraNotes: 'Exclude backend API engineering; Figma handoff only.',
      },
      ...analyzed1,
      followUps: [
        {
          round: 1,
          clientReply: 'We can share the current analytics screenshots and Figma file tomorrow morning.',
          timestamp: 'Yesterday · 5:02 PM',
          resolvedCount: 1,
          summaryNote: 'Brand assets and screenshot archive confirmed for tomorrow morning.',
        },
      ],
      shareUrl: buildShareUrl('proj-seed-1'),
    },
  ]
}
