// Meet mode, inside meet.google.com: while Clarifi's Meet side panel is listening to this call,
// turns on Meet's live captions, reads them and sends each line to background.js. The side panel
// shows them as the live Confirmed / Unclear / Missing board. Nothing is shown inside Meet.
//
// Google changes Meet's markup now and then. Everything that depends on it lives in SELECTORS,
// so if captions stop flowing, that is the place to adjust.

const SELECTORS = {
  captionRegion: 'div[role="region"][aria-label*="aption" i]',
  captionButtons: 'button[aria-label*="aption" i]',
  leftMeeting: ['You left the meeting', 'Return to home screen', 'You’ve left the meeting'],
}

/** Read captions at most this often while they change. Meet can reuse a caption block for the
 * speaker's next sentence, so a long gap would lose the end of the previous one. */
const SCAN_MS = 120

const state = {
  active: false,
  startedAt: 0,
  observer: null,
  region: null,
  scanTimer: null,
  enableTimer: null,
  watchTimer: null,
  blocks: new WeakMap(), // caption block element -> { id, text }
  counter: 0,
  ended: false,
}

const send = (message) => chrome.runtime.sendMessage(message).catch(() => {})

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.to !== 'meet') return
  if (msg.type === 'start') activate()
  if (msg.type === 'stop') deactivate()
})

// After a reload mid-call, carry on if the call is still being captured.
chrome.runtime
  .sendMessage({ type: 'get-state' })
  .then((s) => {
    if (s?.active) activate()
  })
  .catch(() => {})

/* ───────── captions ───────── */

function findCaptionRegion() {
  return document.querySelector(SELECTORS.captionRegion)
}

function tryEnableCaptions() {
  if (findCaptionRegion()) return
  const buttons = Array.from(document.querySelectorAll(SELECTORS.captionButtons))
  const turnOn = buttons.find((b) => /turn on/i.test(b.getAttribute('aria-label') || ''))
  if (turnOn) turnOn.click()
}

function parseBlock(block) {
  const parts = (block.innerText || '')
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length < 2) return null
  const speaker = parts[0]
  const text = parts.slice(1).join(' ')
  if (speaker.length > 60 || !text) return null
  return { speaker, text }
}

function scanCaptions() {
  const region = findCaptionRegion()
  if (!region) return
  const candidates = region.querySelectorAll(':scope > div > div, :scope > div')
  const seen = new Set()

  candidates.forEach((block) => {
    const parsed = parseBlock(block)
    if (!parsed) return
    // Don't count a wrapper and its child twice.
    for (const known of seen) if (known.contains(block) || block.contains(known)) return
    seen.add(block)

    let entry = state.blocks.get(block)
    if (!entry) {
      entry = { id: nextId(), text: '' }
      state.blocks.set(block, entry)
    }

    // Meet reuses a block for the same speaker's next sentence: a reset starts a new line.
    const prev = entry.text
    if (prev && !parsed.text.startsWith(prev.slice(0, Math.min(prev.length, 12)))) entry.id = nextId()
    if (parsed.text === prev) return
    entry.text = parsed.text
    send({ type: 'line', id: entry.id, speaker: parsed.speaker, text: entry.text })
  })
}

function nextId() {
  state.counter += 1
  return `meet-${state.startedAt}-${state.counter}`
}

function checkMeetingEnded() {
  if (state.ended) return
  const candidates = document.querySelectorAll('h1, h2, [role="heading"], button, a[href="/"]')
  if (Array.from(candidates).some((el) => SELECTORS.leftMeeting.some((s) => el.textContent.includes(s)))) {
    scanCaptions()
    state.ended = true
    send({ type: 'meeting-ended' })
  }
}

/* ───────── lifecycle ───────── */

function activate() {
  if (state.active) return
  state.active = true
  state.ended = false
  state.startedAt = Date.now()

  tryEnableCaptions()
  state.enableTimer = window.setInterval(() => {
    tryEnableCaptions()
    if (findCaptionRegion()) window.clearInterval(state.enableTimer)
  }, 2000)

  state.observer = new MutationObserver(() => {
    if (state.scanTimer) return
    state.scanTimer = window.setTimeout(() => {
      state.scanTimer = null
      scanCaptions()
    }, SCAN_MS)
  })
  state.observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  // Once the caption region exists, watch only it; and keep checking whether the call ended.
  state.watchTimer = window.setInterval(() => {
    const region = findCaptionRegion()
    if (region && region !== state.region) {
      state.region = region
      state.observer.disconnect()
      state.observer.observe(region, { childList: true, subtree: true, characterData: true })
      scanCaptions()
    }
    checkMeetingEnded()
  }, 1500)
  window.addEventListener('pagehide', scanCaptions)
}

function deactivate() {
  if (!state.active) return
  scanCaptions()
  state.active = false
  state.observer?.disconnect()
  state.observer = null
  window.clearInterval(state.enableTimer)
  window.clearInterval(state.watchTimer)
  window.clearTimeout(state.scanTimer)
  state.scanTimer = null
  state.blocks = new WeakMap()
  state.region = null
  window.removeEventListener('pagehide', scanCaptions)
}
