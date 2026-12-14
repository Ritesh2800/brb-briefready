// Meet mode, inside meet.google.com:
// 1. Offers to transcribe the call into a Clarifi brief, then turns on Meet's live captions and reads them.
// 2. Streams every caption line to the Clarifi workspace tab (through background.js).
// 3. Shows a small Clarifi panel beside the call with the transcript and the Told / Unclear /
//    Missing boards that the workspace tab works out.
//
// Google changes Meet's markup now and then. Everything that depends on it lives in SELECTORS,
// so if captions stop flowing, that is the place to adjust.

const SELECTORS = {
  captionRegion: 'div[role="region"][aria-label*="aption" i]',
  captionButtons: 'button[aria-label*="aption" i]',
  leftMeeting: ['You left the meeting', 'Return to home screen', 'You’ve left the meeting'],
}

const SCAN_MS = 120

/** A meeting room, e.g. /abc-defg-hij (not Meet's home screen or landing pages). */
const MEETING_PATH = /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}(\/|$)/i

const state = {
  active: false,
  startedAt: 0,
  observer: null,
  region: null,
  scanTimer: null,
  enableTimer: null,
  endTimer: null,
  blocks: new WeakMap(), // caption block element -> { id, text }
  utteranceCounter: 0,
  lines: [], // for the panel: { id, speaker, text }
  board: null,
  ended: false,
  ui: null,
}

/* ───────── messaging ───────── */

const send = (message) => chrome.runtime.sendMessage({ to: 'site', ...message }).catch(() => {})

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.to !== 'meet') return
  if (msg.type === 'start') {
    dismissPrompt()
    activate()
  }
  if (msg.type === 'finished') {
    deactivate()
    showPrompt(true)
  }
  if (msg.type === 'stop') deactivate()
  if (msg.type === 'board' && msg.board) {
    state.board = msg.board
    renderPanel()
  }
})

// If the page reloads mid-call, resume when Clarifi had started a call for it.
chrome.runtime
  .sendMessage({ to: 'bg', type: 'get-state' })
  .then((s) => {
    if (s?.active) activate()
    else offerIfMeeting()
  })
  .catch(() => {})

// Meet is a single-page app: offer again when it moves into a different meeting room.
let lastPath = location.pathname
setInterval(() => {
  if (location.pathname === lastPath) return
  lastPath = location.pathname
  if (!state.active) offerIfMeeting()
}, 1500)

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

    emitLine(entry.id, parsed.speaker, entry.text)
  })
}

function nextId() {
  state.utteranceCounter += 1
  return `meet-${state.startedAt}-${state.utteranceCounter}`
}

function emitLine(id, speaker, text) {
  const at = Math.round((Date.now() - state.startedAt) / 1000)
  send({ type: 'line', id, speaker, text, at })
  const existing = state.lines.find((l) => l.id === id)
  if (existing) existing.text = text
  else state.lines.push({ id, speaker, text })
  if (state.lines.length > 8) state.lines.shift()
  renderPanel()
}

function checkMeetingEnded() {
  if (state.ended) return
  const candidates = document.querySelectorAll('h1, h2, [role="heading"], button, a[href="/"]')
  if (Array.from(candidates).some((el) => SELECTORS.leftMeeting.some((s) => el.textContent.includes(s)))) {
    scanCaptions()
    state.ended = true
    send({ type: 'meeting-ended' })
    setStatus('Call ended. The summary is ready in Clarifi.')
  }
}

/* ───────── lifecycle ───────── */

function activate() {
  if (state.active) return
  state.active = true
  state.ended = false
  state.startedAt = Date.now()
  state.lines = []
  mountPanel()
  setStatus('Turning on captions…')

  state.enableTimer = window.setInterval(() => {
    tryEnableCaptions()
    if (findCaptionRegion()) {
      setStatus('Listening to the call')
      window.clearInterval(state.enableTimer)
    }
  }, 2000)

  // Read captions at most every SCAN_MS while they change. Meet can reuse a caption block for the
  // speaker's next sentence, so a long gap would lose the end of the previous one.
  state.observer = new MutationObserver(() => {
    if (state.scanTimer) return
    state.scanTimer = window.setTimeout(() => {
      state.scanTimer = null
      scanCaptions()
    }, SCAN_MS)
  })
  state.observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  // Once the caption region exists, watch only it; and keep checking whether the call ended.
  state.endTimer = window.setInterval(() => {
    const region = findCaptionRegion()
    if (region && region !== state.region) {
      state.region = region
      state.observer.disconnect()
      state.observer.observe(region, { childList: true, subtree: true, characterData: true })
      scanCaptions()
    }
    checkMeetingEnded()
  }, 1500)
  window.addEventListener('pagehide', onPageHide)
}

function onPageHide() {
  // Send the last caption before Meet leaves this page.
  if (state.active && !state.ended) scanCaptions()
}

function deactivate() {
  state.active = false
  state.observer?.disconnect()
  state.observer = null
  window.clearInterval(state.enableTimer)
  window.clearInterval(state.endTimer)
  window.clearTimeout(state.scanTimer)
  state.scanTimer = null
  state.blocks = new WeakMap()
  state.region = null
  state.board = null
  window.removeEventListener('pagehide', onPageHide)
  unmountPanel()
}

/* ───────── panel + prompt (shadow DOM, textContent only: transcripts are untrusted) ───────── */

const PANEL_CSS = `
:host { all: initial; }
.wrap { box-sizing: border-box; position: fixed; top: 72px; right: 12px; width: min(344px, calc(100vw - 24px));
  max-height: calc(100vh - 160px); display: flex; flex-direction: column; background: #000; color: #f5f8f9;
  border: 1px solid #425056; border-radius: 20px; box-shadow: 0 12px 48px #06101366;
  font: 12px/1.4 system-ui, sans-serif; z-index: 2147483647; overflow: hidden; }
.wrap.min .body { display: none; }
header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid rgba(255,255,255,.1); }
.title { font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 8px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #f43f5e; animation: pulse 1.4s infinite; }
@keyframes pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .dot { animation: none; } }
button.toggle { background: #fff; color: #111; border: 0; border-radius: 999px; padding: 2px 12px; cursor: pointer; font-size: 14px; }
.status { padding: 9px 16px; font-size: 11px; color: #b9c9ce; }
.body { display: flex; flex-direction: column; min-height: 0; }
.tx { overflow-y: auto; max-height: 190px; padding: 4px 16px 10px; display: flex; flex-direction: column; gap: 6px; }
.line b { display: block; font: 600 9px ui-monospace, monospace; letter-spacing: .06em; text-transform: uppercase; color: #a1a1aa; }
.tabs { display: flex; gap: 4px; padding: 8px 10px 0; }
.tab { flex: 1; background: rgba(255,255,255,.1); border: 0; color: #e4e4e7; border-radius: 999px; padding: 5px 4px; font-size: 11px; cursor: pointer; }
.tab.on { background: #fff; color: #09090b; font-weight: 600; }
.list { overflow-y: auto; max-height: 190px; padding: 8px 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.item { background: #171717; border-radius: 12px; padding: 7px 10px; }
.item strong { font-size: 11px; }
.item p { margin: 2px 0 0; color: #d4d4d8; font-size: 11px; }
.empty { color: #a1a1aa; padding: 4px; }
button, select { font: inherit; }
button:focus-visible, select:focus-visible { outline: 2px solid #aaa; outline-offset: 2px; }
.prompt { padding: 18px; gap: 12px; overflow: auto; }
.brand { font-weight: 650; color: #fff; letter-spacing: .04em; }
.prompt strong { font-size: 18px; line-height: 1.3; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
.actions button, .actions select { padding: 9px 13px; border: 1px solid #506168; border-radius: 999px; color: #111; background: #fff; cursor: pointer; }
.actions button:first-of-type { border-color: transparent; font-weight: 650; }
.actions button.quiet { background: transparent; color: #f5f8f9; }
.actions button:hover { filter: brightness(1.12); }
.actions select { width: 100%; }
.actions button:disabled { opacity: .65; cursor: wait; }
.feedback { color: #e8d2a4; font-size: 12px; }
.feedback:empty { display: none; }
`

function el(tag, className) {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

function mountPanel() {
  if (state.ui) return
  const host = document.createElement('div')
  host.id = 'clarifi-meet-panel'
  const root = host.attachShadow({ mode: 'closed' })
  const style = el('style')
  style.textContent = PANEL_CSS
  root.appendChild(style)

  const wrap = el('div', 'wrap')
  wrap.setAttribute('role', 'complementary')
  wrap.setAttribute('aria-label', 'Clarifi live call')
  const header = el('header')
  const title = el('div', 'title')
  title.append(el('span', 'dot'), document.createTextNode('Clarifi · Live call'))
  const toggle = el('button', 'toggle')
  toggle.textContent = '–'
  toggle.title = 'Collapse'
  toggle.setAttribute('aria-label', 'Collapse the Clarifi panel')
  toggle.addEventListener('click', () => {
    const min = wrap.classList.toggle('min')
    toggle.textContent = min ? '+' : '–'
    toggle.title = min ? 'Expand' : 'Collapse'
    toggle.setAttribute('aria-label', min ? 'Expand the Clarifi panel' : 'Collapse the Clarifi panel')
  })
  header.append(title, toggle)

  const status = el('div', 'status')
  status.setAttribute('role', 'status')
  const body = el('div', 'body')
  const tx = el('div', 'tx')
  const tabs = el('div', 'tabs')
  const list = el('div', 'list')
  body.append(tx, tabs, list)
  wrap.append(header, status, body)
  root.appendChild(wrap)
  document.documentElement.appendChild(host)

  state.ui = { host, status, tx, tabs, list, tab: 'told' }
  renderPanel()
}

function unmountPanel() {
  state.ui?.host.remove()
  state.ui = null
}

function setStatus(text) {
  if (state.ui) state.ui.status.textContent = text
}

function renderPanel() {
  const ui = state.ui
  if (!ui) return

  ui.tx.replaceChildren()
  state.lines.slice(-8).forEach((l) => {
    const row = el('div', 'line')
    const who = el('b')
    who.textContent = l.speaker
    const said = el('span')
    said.textContent = l.text
    row.append(who, said)
    ui.tx.appendChild(row)
  })
  ui.tx.scrollTop = ui.tx.scrollHeight

  const board = state.board
  const defs = [
    ['told', "What's told"],
    ['unclear', 'Unclear'],
    ['missing', "What's missing"],
  ]
  ui.tabs.replaceChildren()
  defs.forEach(([id, label]) => {
    const count = Array.isArray(board?.[id]) ? board[id].length : 0
    const b = el('button', `tab${ui.tab === id ? ' on' : ''}`)
    b.textContent = `${label} ${count}`
    b.setAttribute('aria-pressed', String(ui.tab === id))
    b.addEventListener('click', () => {
      ui.tab = id
      renderPanel()
    })
    ui.tabs.appendChild(b)
  })

  ui.list.replaceChildren()
  const items = Array.isArray(board?.[ui.tab]) ? board[ui.tab] : []
  if (!items.length) {
    const empty = el('div', 'empty')
    empty.textContent = board ? 'Nothing here yet.' : 'Keep the Clarifi tab open. The boards are worked out there and show up here.'
    ui.list.appendChild(empty)
  }
  items.forEach((it) => {
    const card = el('div', 'item')
    const name = el('strong')
    name.textContent = String(it.label ?? '')
    const detail = el('p')
    detail.textContent = String(it.detail ?? '')
    card.append(name, detail)
    ui.list.appendChild(card)
  })
}

/* ───────── "Transcribe this Meet with Clarifi?" ───────── */

const meetingCode = () => (MEETING_PATH.test(location.pathname) ? location.pathname.split('/')[1].toLowerCase() : null)
const dismissedKey = (code) => `clarifi-meet-dismissed:${code}`

function offerIfMeeting() {
  const code = meetingCode()
  if (!code) {
    dismissPrompt()
    return
  }
  try {
    if (sessionStorage.getItem(dismissedKey(code))) return
  } catch {
    // Storage blocked: offer anyway.
  }
  showPrompt(false)
}

let promptHost = null
function dismissPrompt() {
  promptHost?.remove()
  promptHost = null
}

function showPrompt(finished) {
  dismissPrompt()
  const host = document.createElement('div')
  host.id = 'clarifi-meet-prompt'
  promptHost = host
  const shadow = host.attachShadow({ mode: 'closed' })
  const style = el('style')
  style.textContent = PANEL_CSS
  const box = el('section', 'wrap prompt')
  box.setAttribute('aria-label', 'Clarifi')
  const brand = el('span', 'brand')
  brand.textContent = 'Clarifi'
  const title = el('strong')
  const feedback = el('div', 'feedback')
  feedback.setAttribute('role', 'status')
  const actions = el('div', 'actions')
  const button = (label, click, className) => {
    const b = el('button', className)
    b.textContent = label
    b.addEventListener('click', click)
    actions.append(b)
    return b
  }
  shadow.append(style, box)
  box.append(brand, title, feedback, actions)
  document.documentElement.append(host)

  const request = async (payload) => {
    try {
      return await chrome.runtime.sendMessage({ to: 'bg', ...payload })
    } catch {
      feedback.textContent = 'The Clarifi extension was updated. Refresh this Meet tab to reconnect.'
      return null
    }
  }
  const decline = () => {
    const code = meetingCode()
    try {
      if (code && !finished) sessionStorage.setItem(dismissedKey(code), '1')
    } catch {
      // Storage blocked: it may be offered again after a reload.
    }
    dismissPrompt()
  }

  if (finished) {
    title.textContent = 'Call ended. The summary is in Clarifi.'
    button('Open in Clarifi', async () => {
      const res = await request({ type: 'open-chat' })
      if (res?.error) feedback.textContent = res.error
      else dismissPrompt()
    })
    button('Dismiss', dismissPrompt, 'quiet')
    return
  }

  title.textContent = 'Transcribe this Meet with Clarifi?'
  button('Yes, transcribe', async (event) => {
    const trigger = event.currentTarget
    trigger.disabled = true
    trigger.textContent = 'Finding briefs…'
    feedback.textContent = ''
    const data = await request({ type: 'list' })
    if (!Array.isArray(data?.chats)) {
      feedback.textContent ||= data?.error || 'Could not reach Clarifi. Try again.'
      trigger.disabled = false
      trigger.textContent = 'Retry'
      return
    }
    title.textContent = 'Save this call to'
    actions.replaceChildren()
    const select = el('select')
    select.setAttribute('aria-label', 'Brief to save this call to')
    for (const chat of [{ id: 'new', title: 'A new brief' }, ...data.chats]) {
      select.add(new Option(String(chat.title ?? 'Untitled brief'), String(chat.id)))
    }
    actions.append(select)
    button('Start transcribing', async (e) => {
      const start = e.currentTarget
      start.disabled = true
      const res = await request({ type: 'choose', site: data.site, projectId: select.value })
      if (res?.error) {
        feedback.textContent = res.error
        start.disabled = false
        return
      }
      title.textContent = 'Starting…'
      feedback.textContent = 'Keep the Clarifi tab open during the call.'
    })
    button('Cancel', decline, 'quiet')
  })
  button('No thanks', decline, 'quiet')
}
