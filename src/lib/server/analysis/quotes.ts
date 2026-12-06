// Quote verification: every quote the model returns must exist in the source text.
// Matching tolerates differences in case, whitespace and typographic quotes/dashes,
// and returns offsets into the ORIGINAL text so the UI can highlight the exact span.

const CHAR_MAP: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '‚': "'",
  '‛': "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '–': '-',
  '—': '-',
  '−': '-',
  ' ': ' ',
  '…': '.',
}

interface Normalized {
  text: string
  /** map[i] = index in the original string of normalized char i */
  map: number[]
}

function normalize(input: string): Normalized {
  let text = ''
  const map: number[] = []
  let lastWasSpace = true // trims leading whitespace
  for (let i = 0; i < input.length; i++) {
    let ch = CHAR_MAP[input[i]] ?? input[i]
    if (input[i] === '…') {
      // "…" -> "..." (keep 1:1 mapping on the first dot)
      ch = '...'
    }
    if (/\s/.test(ch)) {
      if (lastWasSpace) continue
      text += ' '
      map.push(i)
      lastWasSpace = true
      continue
    }
    for (const c of ch.toLowerCase()) {
      text += c
      map.push(i)
    }
    lastWasSpace = false
  }
  if (text.endsWith(' ')) {
    text = text.slice(0, -1)
    map.pop()
  }
  return { text, map }
}

/** Strip wrapping quotes / ellipses / trailing punctuation the model tends to add. */
function cleanQuote(quote: string): string {
  return quote
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/^(\.\.\.|…)\s*|\s*(\.\.\.|…)$/g, '')
    .replace(/[.,;:!?]+$/, '')
    .trim()
}

export interface QuoteMatch {
  start: number
  end: number
  /** The exact text as it appears in the source. */
  text: string
}

/** Find `quote` in `source`. Returns null when it is not there (=> unverifiable). */
export function findQuote(source: string, quote: string): QuoteMatch | null {
  const cleaned = cleanQuote(quote)
  if (cleaned.length < 2) return null

  const exact = source.indexOf(cleaned)
  if (exact >= 0) return { start: exact, end: exact + cleaned.length, text: cleaned }

  const src = normalize(source)
  const q = normalize(cleaned)
  if (!q.text) return null
  const idx = src.text.indexOf(q.text)
  if (idx < 0) return null

  const start = src.map[idx]
  const end = src.map[idx + q.text.length - 1] + 1
  return { start, end, text: source.slice(start, end) }
}

export interface QuoteSource {
  /** 'original' | 'round1' | 'round2' | 'attachment:<name>' */
  id: string
  label: string
  round: 0 | 1 | 2
  text: string
}

export interface VerifiedQuote extends QuoteMatch {
  source: QuoteSource
}

/** Look for the quote in each source, in order. */
export function verifyQuote(sources: QuoteSource[], quote: string | undefined | null): VerifiedQuote | null {
  if (!quote) return null
  for (const source of sources) {
    const match = findQuote(source.text, quote)
    if (match) return { ...match, source }
  }
  return null
}
