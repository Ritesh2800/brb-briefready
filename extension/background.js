const MENU_ID = 'clarifi-turn-into-brief'
const APP_URL = 'http://localhost:5173/'
const APP_TAB_PATTERN = 'http://localhost:5173/*'
const MAX_IMPORT_CHARS = 3000

function registerContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Turn into brief with Clarifi',
      contexts: ['selection'],
    })
  })
}

chrome.runtime.onInstalled.addListener(registerContextMenu)

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== MENU_ID) return
  const selected = (info.selectionText ?? '').trim().slice(0, MAX_IMPORT_CHARS)
  if (!selected) return
  const targetUrl = `${APP_URL}?import=${encodeURIComponent(selected)}`
  chrome.tabs.create({ url: targetUrl })
})

/**
 * Isolated summarizer entrypoint: swap the mock branch or configure SUMMARIZE_URL
 * in the extension popup to point at your real backend endpoint.
 */
async function summarizeTranscript(transcript, { summarizeUrl, pairingCode, source }) {
  const endpoint = (summarizeUrl || '').trim()
  if (endpoint && /^https?:\/\//i.test(endpoint)) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pairingCode,
        source,
        transcript,
      }),
    })
    if (!response.ok) {
      throw new Error(`Summarize endpoint failed with status ${response.status}`)
    }
    return await response.json()
  }

  return createMockSummary(transcript, source)
}

function createMockSummary(transcript, source) {
  const speakers = Array.from(
    new Set(transcript.map((entry) => entry.speaker).filter(Boolean)),
  )
  const combinedText = transcript.map((entry) => entry.text).join(' ')
  const firstEntry = transcript[0]
  const lastEntry = transcript[transcript.length - 1]

  const newFacts = []
  const newTodos = []

  const lower = combinedText.toLowerCase()
  if (/launch|deadline|week|month|q[1-4]|friday|monday|date|timeline/.test(lower)) {
    const timelineLine =
      transcript.find((e) =>
        /launch|deadline|week|month|q[1-4]|friday|monday|date|timeline/i.test(e.text),
      ) ?? firstEntry
    newFacts.push({
      category: 'Timeline & Dates',
      label: 'Target schedule discussed on Meet',
      detail: 'Timing expectations were raised during the live call.',
      quote: `${timelineLine.speaker}: ${timelineLine.text}`.slice(0, 140),
    })
  } else {
    newTodos.push({
      category: 'Timeline & Dates',
      task: 'Confirm target launch date and milestone check-ins mentioned on call',
      severity: 'missing',
      priority: 'high',
    })
  }

  if (/page|screen|flow|dashboard|portal|brand|redesign|feature|deliverable|mobile/.test(lower)) {
    const scopeLine =
      transcript.find((e) =>
        /page|screen|flow|dashboard|portal|brand|redesign|feature|deliverable|mobile/i.test(
          e.text,
        ),
      ) ?? firstEntry
    newFacts.push({
      category: 'Deliverables & Scope',
      label: 'Deliverable priorities noted in call',
      detail: 'Specific pages, workflows, or product scope were called out.',
      quote: `${scopeLine.speaker}: ${scopeLine.text}`.slice(0, 140),
    })
  }

  if (/budget|asset|figma|copy|brand|api|access|login|stakeholder/.test(lower)) {
    const assetLine =
      transcript.find((e) =>
        /budget|asset|figma|copy|brand|api|access|login|stakeholder/i.test(e.text),
      ) ?? lastEntry
    newTodos.push({
      category: 'Constraints & Assets',
      task: 'Confirm asset handoff, access permissions, or approval owner from call',
      severity: 'unclear',
      priority: 'medium',
      linkedQuote: `${assetLine.speaker}: ${assetLine.text}`.slice(0, 120),
    })
  }

  if (newFacts.length === 0 && firstEntry) {
    newFacts.push({
      category: 'Goals & Audience',
      label: 'Client call context captured',
      detail: `Captured ${transcript.length} caption line${transcript.length === 1 ? '' : 's'} from ${speakers.join(', ') || 'call participants'}.`,
      quote: `${firstEntry.speaker}: ${firstEntry.text}`.slice(0, 140),
    })
  }

  if (newTodos.length === 0) {
    newTodos.push({
      category: 'Deliverables & Scope',
      task: 'Verify final sign-off owner and acceptance criteria from the meeting',
      severity: 'unclear',
      priority: 'medium',
      linkedQuote: lastEntry ? `${lastEntry.speaker}: ${lastEntry.text}`.slice(0, 120) : undefined,
    })
  }

  const speakerList = speakers.length ? speakers.join(', ') : 'Participants'
  const excerpt = transcript
    .slice(-2)
    .map((e) => `${e.speaker}: "${e.text}"`)
    .join(' ')

  return {
    id: `meet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    source: source === 'call-end' ? 'call-end' : 'interval',
    transcriptCount: transcript.length,
    summary: `Live Meet summary (${speakerList}, ${transcript.length} caption lines): ${excerpt}`.slice(
      0,
      360,
    ),
    newFacts,
    newTodos,
  }
}

async function queuePendingSummary(item) {
  const { pendingSummaries = [] } = await chrome.storage.local.get(['pendingSummaries'])
  const next = [...pendingSummaries, item].slice(-20)
  await chrome.storage.local.set({ pendingSummaries: next })
}

async function deliverToClarifiTabs(payload) {
  const tabs = await chrome.tabs.query({ url: APP_TAB_PATTERN })
  let delivered = false
  for (const tab of tabs) {
    if (!tab.id || (tab.url && tab.url.includes('mock-meet.html'))) continue
    try {
      const res = await chrome.tabs.sendMessage(tab.id, {
        type: 'CLARIFI_MEETING_SUMMARY',
        ...payload,
      })
      if (res && res.ok) delivered = true
    } catch {
      // Tab may still be loading or content script not ready
    }
  }
  if (!delivered) {
    await queuePendingSummary(payload)
  }
  return delivered
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false

  if (message.type === 'CLARIFI_FLUSH_TRANSCRIPT') {
    ;(async () => {
      try {
        const transcript = Array.isArray(message.transcript) ? message.transcript : []
        if (transcript.length === 0) {
          sendResponse({ ok: true, skipped: true })
          return
        }
        const stored = await chrome.storage.local.get(['pairingCode', 'summarizeUrl'])
        const pairingCode = (message.pairingCode || stored.pairingCode || '').trim()
        const summarizeUrl = (stored.summarizeUrl || '').trim()

        const summary = await summarizeTranscript(transcript, {
          summarizeUrl,
          pairingCode,
          source: message.source === 'call-end' ? 'call-end' : 'interval',
        })

        const delivered = await deliverToClarifiTabs({ pairingCode, summary })
        await chrome.storage.local.set({
          lastSummaryStatus: `Sent ${transcript.length} lines at ${summary.createdAt}${delivered ? ' (delivered)' : ' (queued)'}`,
        })
        sendResponse({ ok: true, delivered, summary })
      } catch (err) {
        sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) })
      }
    })()
    return true
  }

  if (message.type === 'CLARIFI_PULL_PENDING') {
    ;(async () => {
      const { pendingSummaries = [] } = await chrome.storage.local.get(['pendingSummaries'])
      if (pendingSummaries.length > 0) {
        await chrome.storage.local.set({ pendingSummaries: [] })
      }
      sendResponse({ ok: true, items: pendingSummaries })
    })()
    return true
  }

  return false
})
