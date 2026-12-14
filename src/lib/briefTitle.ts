// Names a brief from the client's own words, so the history shows what each brief is about.
// The AI review suggests a better name a moment later; this is the instant (and no-AI) fallback.

/** Titles that only mean "nobody named this brief yet". */
export const PLACEHOLDER_TITLES = ['New Client Brief', 'Untitled Client Brief']

const FALLBACK = 'Client Brief'
const MAX_WORDS = 6
const MAX_CHARS = 60

const GREETING_WORD = '(hi|hello|hey|hiya|dear|good (morning|afternoon|evening)|greetings)'
/** "Hi Sam,", "Hello there!", "Good morning team -": a greeting plus up to 3 name words, then punctuation. */
const GREETING = new RegExp(`^${GREETING_WORD}\\b((\\s+[\\p{L}.'-]+){0,3})?\\s*([,!.:-]+\\s*|$)`, 'iu')
/** "Hi we need ...": only the greeting word itself. */
const GREETING_ONLY = new RegExp(`^${GREETING_WORD}\\b[\\s,!.:-]*`, 'i')
const THANKS = /^(thanks|thank you|many thanks)\b[^.!?\n]*[.!?]?\s*/i
/** Openers like "quick one:" or "so," before the actual request. */
const FILLER = /^(quick (one|question|note|request)|so|ok|okay|well|just checking|following up)\b[\s,:;!.-]*/i

/** "I need ...", "We're looking for ...": the project is what follows. */
const LEAD_IN =
  /^((i|we)('m| am|'re| are)?\s+)?(would like|'d like|need|want|wanted|looking for|hoping (to|for)|planning (to|on)|thinking (of|about)|interested in|after)\s+(to\s+)?(get|have|build|make|create|hire (you|someone) to|someone to|a quote for|help with)?\s*/i
const ASK = /^(can|could|would) you( please)?\s+(help( me| us)?( with)?\s+)?/i
/** "design a logo" → "logo": the verb is implied by the brief. */
const MAKE_VERB = /^(design|build|make|create|develop|do|set up|put together)\s+(?=(a|an|the|some|our|my)\s)/i
const ARTICLE = /^(a|an|the|some|our|my)\s+/i

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'for', 'in', 'of', 'on', 'or', 'per', 'the', 'to', 'with', 'by'])
/** Words a title should not end on. */
const DANGLING = new Set([...SMALL_WORDS, 'my', 'our', 'your', 'their', 'his', 'her', 'its', 'some'])

function titleCase(words: string[]): string {
  return words
    .map((w, i) => {
      const lower = w.toLowerCase()
      if (i > 0 && SMALL_WORDS.has(lower)) return lower
      // Keep words the client already capitalised (brands, acronyms) as they wrote them.
      return /[A-Z]/.test(w.slice(1)) ? w : w.charAt(0).toUpperCase() + w.slice(1)
    })
    .join(' ')
}

/** A short title from a client request, e.g. "Hi! We need a new bakery website..." → "New Bakery Website". */
export function titleFromText(text: string): string {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  for (const line of lines) {
    let s = line.replace(THANKS, '')
    s = (GREETING.test(s) ? s.replace(GREETING, '') : s.replace(GREETING_ONLY, '')).replace(FILLER, '').trim()
    // A greeting line like "Hi Sam," leaves nothing: try the next line.
    if (!s) continue
    // First sentence; skip a short lead-in clause such as "quick one:".
    const clauses = (s.split(/(?<=[.!?])\s/)[0] ?? s).split(/[;:]\s|\s[–—-]\s/)
    s = clauses.find((c) => c.trim().split(/\s+/).length > 2) ?? clauses[0]
    s = s.trim().replace(FILLER, '').replace(LEAD_IN, '').replace(ASK, '').replace(MAKE_VERB, '').replace(ARTICLE, '')
    const words = s
      .replace(/[^\p{L}\p{N}&'’+#.\- ]+/gu, ' ')
      .split(/\s+/)
      .map((w) => w.replace(/^[.\-']+|[.\-']+$/g, ''))
      .filter(Boolean)
    // Cut at a natural break ("website for my bakery that ..." → "website for my bakery").
    const stop = words.findIndex(
      (w, i) =>
        i >= 2 &&
        (/^(that|which|who|so|because|but|by|before|asap|launching)$/i.test(w) ||
          // "launch a podcast and need cover art": a second request starts here.
          (/^and$/i.test(w) && /^(need|needs|want|wants|would|also|we|i|it|they)$/i.test(words[i + 1] ?? ''))),
    )
    const picked = (stop > 0 ? words.slice(0, stop) : words).slice(0, MAX_WORDS)
    while (picked.length > 1 && DANGLING.has(picked[picked.length - 1].toLowerCase())) picked.pop()
    if (picked.length === 0) continue
    return cleanTitle(titleCase(picked)) || FALLBACK
  }
  return FALLBACK
}

/** Tidy a title (from the AI or the heuristic) for the history list. */
export function cleanTitle(raw: string): string {
  const s = raw
    .replace(/\s+/g, ' ')
    .replace(/^["'“”‘’\s]+|["'“”‘’.!?,;:\s]+$/g, '')
    .trim()
  if (s.length <= MAX_CHARS) return s
  const cut = s.slice(0, MAX_CHARS)
  const space = cut.lastIndexOf(' ')
  return (space > 20 ? cut.slice(0, space) : cut).trim()
}
