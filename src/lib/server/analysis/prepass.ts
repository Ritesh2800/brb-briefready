// Rule-based pre-pass. Runs before the model (its findings are passed in as hints)
// and is also the fallback analysis when the model is unavailable.
// Everything here is deterministic and only reports phrases that literally occur in the text.

import type { TrackerCategory } from '@/types/brief'

export interface VagueHit {
  term: string
  phrase: string
  start: number
  end: number
  category: TrackerCategory
  explanation: string
  question: string
}

export interface SignalHit {
  kind: 'date' | 'money' | 'count' | 'duration' | 'deliverable'
  phrase: string
  start: number
  end: number
}

const VAGUE_RULES: {
  term: string
  pattern: RegExp
  category: TrackerCategory
  explanation: string
  question: string
}[] = [
  {
    term: 'modern',
    pattern: /\b(modern|contemporary|fresh|trendy|cutting[- ]edge|next[- ]level)\b/gi,
    category: 'Goals & Audience',
    explanation: 'Style word with no shared definition: it could mean minimal, bold, editorial or animation-heavy.',
    question: 'Could you share 2-3 websites or products whose look matches what you have in mind?',
  },
  {
    term: 'simple / clean',
    pattern: /\b(simple|clean|sleek|minimal(?:ist)?|intuitive|user[- ]friendly|elegant|beautiful|professional[- ]looking)\b/gi,
    category: 'Deliverables & Scope',
    explanation: 'Quality word without a measurable bar: unclear what has to be removed, kept or simplified.',
    question: 'What should be noticeably simpler or cleaner than today? Any examples of what to avoid?',
  },
  {
    term: 'urgent timing',
    pattern: /\b(asap|a\.s\.a\.p\.?|quickly|quick|soon|urgent(?:ly)?|right away|fast|tight timeline|tight)\b/gi,
    category: 'Timeline & Dates',
    explanation: 'Urgency without a calendar date: no launch day, review turnaround or milestone is fixed.',
    question: 'What exact date do you need this live by, and is there an event or deadline driving it?',
  },
  {
    term: 'open-ended scope',
    pattern: /\b(flexible|if needed|as needed|and so on|etc\.?|some (?:extra|other) (?:pages|screens|features)|maybe|possibly|nice to have)\b/gi,
    category: 'Deliverables & Scope',
    explanation: 'Open-ended wording can turn into unbudgeted extra work later.',
    question: 'Which items are must-haves for the first version, and which can wait for a later phase?',
  },
  {
    term: 'unstated budget',
    pattern: /\b(reasonable(?: budget| price| cost)?|affordable|cheap|low[- ]cost|competitive (?:price|rate)|not too expensive)\b/gi,
    category: 'Constraints & Assets',
    explanation: 'Budget is described, not stated: no number or range to size the scope against.',
    question: 'What budget range have you set aside for this, so I can size the scope to fit?',
  },
  {
    term: 'responsive / mobile',
    pattern: /\b(responsive|mobile[- ]friendly|works? (?:well |smoothly |great )?on mobile|mobile)\b/gi,
    category: 'Deliverables & Scope',
    explanation: 'Mobile is mentioned but devices, breakpoints and mobile-only behaviour are not defined.',
    question: 'Which devices matter most, and is there anything that should work differently on mobile?',
  },
  {
    term: 'best practices',
    pattern: /\b(seo[- ]friendly|seo optimi[sz]ed|best practices|high[- ]quality|scalable|secure|fast[- ]loading)\b/gi,
    category: 'Deliverables & Scope',
    explanation: 'Quality goal without acceptance criteria: unclear how it will be checked at sign-off.',
    question: 'How will we judge this as done? Is there a target (e.g. a speed score or specific keywords)?',
  },
]

const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'

const SIGNAL_RULES: { kind: SignalHit['kind']; pattern: RegExp }[] = [
  {
    kind: 'date',
    pattern: new RegExp(
      `\\b(?:(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTHS})(?:,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?|(?:end|mid|start|beginning) of (?:${MONTHS}|next month|q[1-4])|q[1-4](?:\\s+\\d{4})?)\\b`,
      'gi',
    ),
  },
  {
    kind: 'money',
    pattern: /(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?(?:\s?(?:-|–|to)\s?[$€£₹]?\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?)?|\b\d[\d,]*(?:\.\d+)?\s?[kK]?\s?(?:usd|eur|gbp|inr|dollars|euros|pounds|rupees|lakhs?)\b)/g,
  },
  {
    kind: 'count',
    pattern: /\b\d+\s+(?:pages?|screens?|views?|templates?|sections?|products?|skus?|languages?|users?|revisions?|rounds?|logos?|concepts?|posts?|articles?)\b/gi,
  },
  {
    kind: 'deliverable',
    pattern:
      /\b(?:home ?page|about(?: us)? page|contact (?:form|page)|landing page|pricing page|services page|blog|portfolio|(?:projects?|case stud(?:y|ies)) (?:grid|page|gallery|section)|dashboard|admin (?:panel|dashboard)|log ?in|sign[- ]?up(?: flow| page)?|checkout|(?:shopping )?cart(?: drawer)?|product (?:detail )?pages?|onboarding(?: flow)?|booking (?:form|system|page)|newsletter (?:sign[- ]?up|form)|faq(?: page)?|user profiles?|payments? integration|mobile app|ios app|android app|style ?guide|brand guidelines)\b/gi,
  },
  {
    kind: 'duration',
    pattern: /\b(?:\d+|one|two|three|four|five|six|eight|ten|twelve)\s+(?:days?|weeks?|months?)\b/gi,
  },
]

function collect(text: string, pattern: RegExp) {
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`)
  const hits: { phrase: string; start: number; end: number }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++
      continue
    }
    hits.push({ phrase: m[0], start: m.index, end: m.index + m[0].length })
  }
  return hits
}

export interface PrepassResult {
  vague: VagueHit[]
  signals: SignalHit[]
}

export function runPrepass(text: string): PrepassResult {
  const vague: VagueHit[] = []
  for (const rule of VAGUE_RULES) {
    for (const hit of collect(text, rule.pattern)) {
      vague.push({
        term: rule.term,
        ...hit,
        category: rule.category,
        explanation: rule.explanation,
        question: rule.question,
      })
    }
  }
  const signals: SignalHit[] = []
  for (const rule of SIGNAL_RULES) {
    for (const hit of collect(text, rule.pattern)) signals.push({ kind: rule.kind, ...hit })
  }
  vague.sort((a, b) => a.start - b.start)
  signals.sort((a, b) => a.start - b.start)
  return { vague, signals }
}

/** Short text summary of the pre-pass for the model prompt. */
export function describePrepass(result: PrepassResult): string {
  const lines: string[] = []
  if (result.vague.length) {
    lines.push('Vague terms found by rules (judge them in context; not all are problems):')
    for (const v of dedupeBy(result.vague, (x) => x.phrase.toLowerCase())) lines.push(`- "${v.phrase}" (${v.term})`)
  }
  if (result.signals.length) {
    lines.push('Concrete values found by rules (dates, money, counts, durations):')
    for (const s of dedupeBy(result.signals, (x) => x.phrase.toLowerCase())) lines.push(`- ${s.kind}: "${s.phrase}"`)
  }
  return lines.join('\n') || 'Rules found no vague terms or concrete values.'
}

export function dedupeBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const k = key(item)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
