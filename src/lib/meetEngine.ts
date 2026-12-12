import type {
  BriefProject,
  MeetBoard,
  MeetBoardItem,
  MeetLine,
  MeetSummary,
  TrackerCategory,
} from '@/types/brief'

/**
 * Live-call brain for Clarifi's Meet mode.
 * Every transcript line is matched against the standard "things a brief needs" topics.
 * Covered topics land in TOLD, vague phrases land in UNCLEAR, untouched topics stay MISSING.
 * Pure functions only, so the same logic drives the live panel, the summary and the brief sync.
 */

interface MeetTopic {
  id: string
  label: string
  category: TrackerCategory
  /** What the freelancer should still ask if this topic never comes up */
  ask: string
  /** Evidence that the topic was actually discussed */
  told: RegExp
  /** Matches existing review items / todos that this topic resolves */
  todoMatch: RegExp
}

const TOPICS: MeetTopic[] = [
  {
    id: 'budget',
    label: 'Budget',
    category: 'Constraints & Assets',
    ask: 'What is the total budget for this project?',
    told: /(\$|₹|€|£|rs\.?\s?)\s?\d|\b\d[\d,.]*\s?(k|lakh|lakhs|lac|dollars|rupees|usd|inr|eur)\b|\bbudget (is|of|around|up to)\b/i,
    todoMatch: /budget|price|pricing|cost|fee|rate|retainer|milestone/i,
  },
  {
    id: 'deadline',
    label: 'Deadline',
    category: 'Timeline & Dates',
    ask: 'What is the hard deadline or launch date?',
    told: /\b(by|before|until|on)\s+((mon|tues?|wednes|thurs?|fri|satur|sun)day|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s?\d{0,2}|the\s?\d{1,2}(st|nd|rd|th)|next (week|month)|end of (the )?(week|month|quarter))|\b\d+\s?(weeks?|days?|months?)\b|\bdeadline\b|\blaunch (on|date)\b/i,
    todoMatch: /deadline|date|timeline|launch|deliver by|when|timing|schedule/i,
  },
  {
    id: 'deliverables',
    label: 'Deliverables & pages',
    category: 'Deliverables & Scope',
    ask: 'Which exact pages, screens or files need to be delivered?',
    told: /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(pages?|screens?|sections?|logos?|designs?|posts?|articles?|variations?|concepts?)\b|\b(home ?page|landing page|about page|pricing page|dashboard|checkout|logo|brand guide|style guide|mobile app|blog)\b/i,
    todoMatch: /deliverable|scope|pages?|screens?|files?|assets? list|what exactly|features?/i,
  },
  {
    id: 'revisions',
    label: 'Revision rounds',
    category: 'Deliverables & Scope',
    ask: 'How many revision rounds are included?',
    told: /\b(\d+|one|two|three|four|unlimited)\s+(rounds?|revisions?|rounds of revisions?)\b|\brevisions? (rounds?|are|is)\b/i,
    todoMatch: /revision|round|feedback loop|changes/i,
  },
  {
    id: 'content',
    label: 'Content & copy',
    category: 'Constraints & Assets',
    ask: 'Who writes and supplies the copy and images?',
    told: /\b(i|we|you|client|they|freelancer)('ll| will| can)?\s*(provide|send|share|write|supply|handle|prepare)\b.{0,40}\b(copy|content|text|images?|photos?|videos?|assets?)\b|\b(copy|content|text|images?|photos?) (is|are) (ready|done|coming)\b/i,
    todoMatch: /content|copy|text|images?|photos?|owner|who writes/i,
  },
  {
    id: 'brand',
    label: 'Brand assets',
    category: 'Constraints & Assets',
    ask: 'Do you already have a logo, colours and brand guidelines?',
    told: /\b(logo|brand (colou?rs?|guidelines?|book|kit)|style guide|figma|fonts?|palette|brand identity)\b/i,
    todoMatch: /brand|logo|colou?r|style guide|figma|font|palette/i,
  },
  {
    id: 'audience',
    label: 'Target audience',
    category: 'Goals & Audience',
    ask: 'Who is the target audience for this?',
    told: /\b(target (audience|users?|customers?)|our (users?|customers?|audience)|audience (is|are)|for (founders|students|teachers|doctors|shoppers|developers|startups|smes?|businesses|parents|creators))\b/i,
    todoMatch: /audience|users?|customers?|persona|target/i,
  },
  {
    id: 'goal',
    label: 'Project goal',
    category: 'Goals & Audience',
    ask: 'What does success look like for this project?',
    told: /\b(goal|objective|purpose|we want to|we need to|we're trying to|so that|in order to|success (is|means|looks))\b/i,
    todoMatch: /goal|objective|purpose|success|outcome|kpi/i,
  },
  {
    id: 'platform',
    label: 'Platform & tech',
    category: 'Constraints & Assets',
    ask: 'Which platform or tech stack must be used?',
    told: /\b(wordpress|webflow|framer|shopify|react|next\.?js|wix|squarespace|android|ios|flutter|node|django|laravel|stripe|razorpay|cms|api)\b/i,
    todoMatch: /platform|tech|stack|cms|integration|hosting|tools?/i,
  },
  {
    id: 'approval',
    label: 'Who approves',
    category: 'Goals & Audience',
    ask: 'Who gives final approval on the work?',
    told: /\b(sign[- ]?off|approv(e|es|al|ed|er)|final say|decision[- ]?maker|my (boss|partner|cofounder|co-founder|team|manager)|stakeholders?)\b/i,
    todoMatch: /approv|stakeholder|decision|sign[- ]?off/i,
  },
  {
    id: 'payment',
    label: 'Payment terms',
    category: 'Timeline & Dates',
    ask: 'How and when will payments be made (advance, milestones)?',
    told: /\b(advance|deposit|upfront|50\s?%|half upfront|milestone payment|invoice|net ?\d+|pay (on|after|in)|payment (terms?|schedule|plan))\b/i,
    todoMatch: /payment|invoice|advance|deposit/i,
  },
]

const VAGUE =
  /\b(soon|asap|as soon as possible|around|roughly|approximately|maybe|perhaps|something like|kind of|sort of|not sure|tbd|to be decided|we'll see|a few|some pages|modern|clean|nice|premium|simple|pop|catchy)\b/i

const DECISION =
  /\b(let's go with|we'll go with|we will go with|agreed|decided|we decided|confirmed|locked in|that works|sounds good|deal|go ahead|finali[sz]e|final answer)\b/i

const ACTION =
  /\b(i'll|i will|we'll|we will)\s+(send|share|provide|prepare|review|draft|check|get back|email|upload|sign|schedule|book)\b/i

function trim(text: string, max = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  if (m === 0) return `${s}s`
  return `${m}m ${s.toString().padStart(2, '0')}s`
}

/** Freelancer = Meet's "You" label or the profile name; everybody else is treated as the client. */
export function resolveSpeakerRole(speaker: string, freelancerName: string): 'client' | 'freelancer' {
  const s = speaker.trim().toLowerCase()
  if (s === 'you' || s === 'me') return 'freelancer'
  const f = freelancerName.trim().toLowerCase()
  if (f && (s === f || s.startsWith(f.split(' ')[0]))) return 'freelancer'
  return 'client'
}

export function buildMeetBoard(lines: MeetLine[], project: Pick<BriefProject, 'todoItems' | 'originalText' | 'confirmedFacts'>): MeetBoard {
  const told: MeetBoardItem[] = []
  const unclear: MeetBoardItem[] = []
  const missing: MeetBoardItem[] = []
  const decisions: string[] = []
  const actionItems: string[] = []

  const toldTopics = coveredTopics(project)

  TOPICS.forEach((topic) => {
    // latest matching line wins (people correct themselves mid-call)
    const hit = [...lines].reverse().find((l) => topic.told.test(l.text))
    if (hit) {
      toldTopics.add(topic.id)
      told.push({
        id: `meet-told-${topic.id}`,
        label: topic.label,
        category: topic.category,
        detail: trim(hit.text),
        quote: trim(hit.text, 120),
        speaker: hit.speaker,
      })
    }
  })

  const seenVague = new Set<string>()
  lines.forEach((l) => {
    const m = l.text.match(VAGUE)
    if (m && l.role === 'client') {
      const key = m[0].toLowerCase()
      if (seenVague.has(key)) return
      seenVague.add(key)
      unclear.push({
        id: `meet-unclear-${l.id}`,
        label: `Vague: “${m[0]}”`,
        category: 'Deliverables & Scope',
        detail: trim(l.text),
        quote: trim(l.text, 120),
        speaker: l.speaker,
      })
    }
    // questions are not decisions: judge only the statements in the line
    const statements = l.text.split(/(?<=[.!?])\s+/).filter((x) => !x.trim().endsWith('?'))
    const decided = statements.find((x) => DECISION.test(x))
    if (decided) decisions.push(trim(decided.length < 25 ? l.text : decided, 140))
    if (ACTION.test(l.text)) actionItems.push(`${l.speaker}: ${trim(l.text, 130)}`)
  })

  TOPICS.forEach((topic) => {
    if (toldTopics.has(topic.id)) return
    missing.push({
      id: `meet-miss-${topic.id}`,
      label: topic.label,
      category: topic.category,
      detail: topic.ask,
    })
  })

  // Open todos from the written brief that the call did not resolve and no topic already covers
  project.todoItems
    .filter((t) => !t.done)
    .forEach((t) => {
      const coveredByTopic = TOPICS.some((topic) => topic.todoMatch.test(t.task))
      const resolvedByCall = TOPICS.some((topic) => toldTopics.has(topic.id) && topic.todoMatch.test(t.task))
      if (resolvedByCall || coveredByTopic) return
      missing.push({
        id: `meet-todo-${t.id}`,
        label: trim(t.task, 60),
        category: t.category,
        detail: 'Still open from the written brief.',
      })
    })

  return {
    told,
    unclear,
    missing,
    decisions: [...new Set(decisions)].slice(0, 6),
    actionItems: [...new Set(actionItems)].slice(0, 6),
    coveragePct: Math.round((toldTopics.size / TOPICS.length) * 100),
  }
}

export function buildMeetSummary(
  lines: MeetLine[],
  board: MeetBoard,
  coverageBefore: number,
): MeetSummary {
  const durationSec = lines.length ? lines[lines.length - 1].at : 0
  const toldLabels = board.told.map((t) => t.label.toLowerCase())
  const missingLabels = board.missing
    .filter((m) => m.id.startsWith('meet-miss-'))
    .map((m) => m.label.toLowerCase())

  const parts: string[] = []
  parts.push(
    `A ${formatDuration(durationSec)} call with ${lines.length} captured line${lines.length === 1 ? '' : 's'} moved the brief from ${coverageBefore}% to ${board.coveragePct}% covered.`,
  )
  if (toldLabels.length) parts.push(`Discussed and confirmed: ${toldLabels.join(', ')}.`)
  if (board.unclear.length)
    parts.push(`${board.unclear.length} point${board.unclear.length > 1 ? 's' : ''} stayed vague and need a follow-up.`)
  if (missingLabels.length) parts.push(`Never came up: ${missingLabels.join(', ')}.`)

  return {
    overview: parts.join(' '),
    durationLabel: formatDuration(durationSec),
    lineCount: lines.length,
    coverageBefore,
    coverageAfter: board.coveragePct,
    board,
  }
}

/** Coverage of the written brief before any call happened (confirmed facts matched against topics). */
function coveredTopics(project: Pick<BriefProject, 'originalText' | 'confirmedFacts'>) {
  return new Set(TOPICS.filter(topic =>
    topic.told.test(project.originalText) || project.confirmedFacts.some(fact =>
      fact.id === `meet-fact-meet-told-${topic.id}` || topic.told.test(fact.detail)
    )
  ).map(topic => topic.id))
}

export function baselineCoverage(project: Pick<BriefProject, 'originalText' | 'confirmedFacts'>): number {
  const hit = coveredTopics(project).size
  return Math.round((hit / TOPICS.length) * 100)
}

/**
 * Pushes what was said on the call into the real brief boards:
 * told → Confirmed column + Mentioned & Confirmed tracker,
 * unclear → Unclear column, never-discussed topics → Missing column,
 * and open to-dos that the call answered get ticked off.
 * Idempotent: earlier `meet-` items are replaced on every run, so it is safe to call after each new line.
 */
export function applyMeetToProject(
  project: BriefProject,
  board: MeetBoard,
): Pick<BriefProject, 'reviewItems' | 'confirmedFacts' | 'todoItems'> {
  const toldTopicIds = new Set(board.told.map((t) => t.id.replace('meet-told-', '')))
  const resolvedTopics = TOPICS.filter((t) => toldTopicIds.has(t.id))

  const baseReview = project.reviewItems
  const baseFacts = project.confirmedFacts

  // Existing missing/unclear cards that the call answered move to Confirmed
  const promoted = baseReview.map((r) => {
    if (r.status === 'confirmed') return r
    const answered = resolvedTopics.find((t) => t.todoMatch.test(`${r.title} ${r.explanation}`))
    if (!answered) return r
    const proof = board.told.find((b) => b.id === `meet-told-${answered.id}`)
    return {
      ...r,
      status: 'confirmed' as const,
      quote: proof?.quote ?? r.quote,
      explanation: `Confirmed on the live call${proof?.speaker ? ` by ${proof.speaker}` : ''}.`,
      round: 2 as const,
    }
  })

  const alreadyCovered = (label: string, status: 'confirmed' | 'missing' | 'unclear') =>
    promoted.some((r) => r.status === status && r.title.toLowerCase().includes(label.toLowerCase()))

  const newReview = [
    ...board.told
      .filter((t) => !alreadyCovered(t.label, 'confirmed'))
      .map((t) => ({
        id: `meet-rev-${t.id}`,
        status: 'confirmed' as const,
        category: t.category,
        title: `${t.label} (from call)`,
        quote: t.quote,
        explanation: `Said by ${t.speaker ?? 'a participant'} on the live call.`,
        round: 2 as const,
      })),
    ...board.unclear.map((u) => ({
      id: `meet-rev-${u.id}`,
      status: 'unclear' as const,
      category: u.category,
      title: u.label,
      quote: u.quote,
      explanation: 'Stayed vague during the call.',
      round: 2 as const,
    })),
    ...board.missing
      .filter((m) => m.id.startsWith('meet-miss-') && !alreadyCovered(m.label, 'missing'))
      .map((m) => ({
        id: `meet-rev-${m.id}`,
        status: 'missing' as const,
        category: m.category,
        title: `${m.label} not discussed`,
        explanation: 'Did not come up on the live call.',
        round: 2 as const,
        suggestedQuestion: m.detail,
      })),
  ]

  const newFacts = board.told.map((t) => ({
    id: `meet-fact-${t.id}`,
    category: t.category,
    label: `${t.label} (call)`,
    detail: t.detail,
    quote: t.quote,
    round: 2 as const,
  }))

  const todoItems = project.todoItems.map((t) =>
    !t.done && resolvedTopics.some((topic) => topic.todoMatch.test(t.task)) ? { ...t, done: true } : t,
  )

  return {
    reviewItems: [...promoted.filter(r => !newReview.some(n => n.id === r.id)), ...newReview],
    confirmedFacts: [...baseFacts.filter(f => !newFacts.some(n => n.id === f.id)), ...newFacts],
    todoItems,
  }
}

/** Scripted call used by "Run demo meeting" so the feature can be shown without a real Meet. */
export const DEMO_MEET_SCRIPT: { speaker: string; role: 'client' | 'freelancer'; text: string }[] = [
  { speaker: 'You', role: 'freelancer', text: 'Thanks for hopping on. I read your written reply, so let me confirm a few things.' },
  { speaker: 'Client', role: 'client', text: 'Sure. We want the new site to feel modern and clean, something like what Notion does.' },
  { speaker: 'You', role: 'freelancer', text: 'Got it. How many pages are we talking about?' },
  { speaker: 'Client', role: 'client', text: 'Five pages: home page, about page, pricing page, a blog and a contact page.' },
  { speaker: 'You', role: 'freelancer', text: 'And what is the budget you have in mind?' },
  { speaker: 'Client', role: 'client', text: 'Our budget is around $3,000 for the whole thing.' },
  { speaker: 'You', role: 'freelancer', text: 'Okay. Do you have a hard deadline?' },
  { speaker: 'Client', role: 'client', text: 'We need it live by March 15th, we have a product launch that week.' },
  { speaker: 'You', role: 'freelancer', text: 'I can include two rounds of revisions in that price. Sounds good?' },
  { speaker: 'Client', role: 'client', text: 'Two rounds of revisions works. Agreed. We already have a logo and brand colours in Figma.' },
  { speaker: 'You', role: 'freelancer', text: 'Perfect. Who will write the copy for the pages?' },
  { speaker: 'Client', role: 'client', text: 'I will send the copy for the home page soon, the rest we will see.' },
  { speaker: 'You', role: 'freelancer', text: "I'll send over a proposal with the milestone plan by tomorrow." },
  { speaker: 'Client', role: 'client', text: 'Great, my co-founder will do the final approval on the designs.' },
]
