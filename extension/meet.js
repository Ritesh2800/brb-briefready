// Clarifi for Google Meet · content script (runs inside meet.google.com)
// 1. Turns on Meet's live captions and reads them.
// 2. Streams every caption line to the BriefReady tab (via background.js).
// 3. Shows a small Clarifi panel beside the call with the transcript and the told / missing boards
//    that the BriefReady tab computes.
//
// Google changes Meet's markup now and then. Everything that depends on it lives in SELECTORS below,
// so if captions stop flowing, that is the only place to adjust.

const SELECTORS = {
  captionRegion: 'div[role="region"][aria-label*="aption" i]',
  captionButtons: 'button[aria-label*="aption" i]',
  leftMeeting: ['You left the meeting', 'Return to home screen', 'You\u2019ve left the meeting'],
}

const state = {
  active: false,
  startedAt: 0,
  observer: null,
  scanTimer: null,
  enableTimer: null,
  endTimer: null,
  blocks: new Map(), // block element -> { id, text, sentAt, timer }
  utteranceCounter: 0,
  lines: [], // for the panel: { id, speaker, text }
  board: null,
  ended: false,
  ui: null,
}

/* ───────── messaging ───────── */

function send(message) {
  chrome.runtime.sendMessage({ to: 'site', ...message }).catch(() => {})
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.to !== 'meet') return
  if (msg.type === 'start') activate()
  if (msg.type === 'stop') deactivate()
  if (msg.type === 'board') {
    state.board = msg.board
    renderPanel()
  }
})

// If the page reloads mid-call, resume when Clarifi had started a session
chrome.runtime.sendMessage({ to: 'bg', type: 'get-state' }).then((s) => {
  if (s && s.active) activate()
}).catch(() => {})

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
    // avoid counting a wrapper and its child twice
    for (const known of seen) if (known.contains(block) || block.contains(known)) return
    seen.add(block)

    let entry = state.blocks.get(block)
    if (!entry) {
      entry = { id: nextId(), text: '', timer: null }
      state.blocks.set(block, entry)
    }

    // Meet re-uses a block for the same speaker's next sentence: detect a reset and start a new line
    const prev = entry.text
    if (prev && !parsed.text.startsWith(prev.slice(0, Math.min(prev.length, 12)))) {
      entry.id = nextId()
    }
    if (parsed.text === prev) return
    entry.text = parsed.text

    window.clearTimeout(entry.timer)
    entry.timer = window.setTimeout(() => emitLine(entry.id, parsed.speaker, entry.text), 450)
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
  if (state.lines.length > 60) state.lines.shift()
  renderPanel()
}

function checkMeetingEnded() {
  if (state.ended) return
  const body = document.body ? document.body.innerText : ''
  if (SELECTORS.leftMeeting.some((s) => body.includes(s))) {
    state.ended = true
    send({ type: 'meeting-ended' })
    setStatus('Call ended. Summary is ready in BriefReady.')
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

  let tries = 0
  state.enableTimer = window.setInterval(() => {
    tries += 1
    tryEnableCaptions()
    if (findCaptionRegion()) {
      setStatus('Listening to the call')
      window.clearInterval(state.enableTimer)
    } else if (tries > 25) {
      setStatus('Could not find captions. Turn them on with the CC button.')
      window.clearInterval(state.enableTimer)
    }
  }, 2000)

  state.observer = new MutationObserver(() => {
    if (state.scanTimer) return
    state.scanTimer = window.setTimeout(() => {
      state.scanTimer = null
      scanCaptions()
    }, 250)
  })
  state.observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  state.endTimer = window.setInterval(checkMeetingEnded, 3000)
  window.addEventListener('pagehide', onPageHide)
}

function onPageHide() {
  if (state.active && !state.ended && state.lines.length) send({ type: 'meeting-ended' })
}

function deactivate() {
  state.active = false
  state.observer?.disconnect()
  state.observer = null
  window.clearInterval(state.enableTimer)
  window.clearInterval(state.endTimer)
  window.clearTimeout(state.scanTimer)
  state.scanTimer = null
  state.blocks.forEach((e) => window.clearTimeout(e.timer))
  state.blocks.clear()
  window.removeEventListener('pagehide', onPageHide)
  unmountPanel()
}

/* ───────── side panel (shadow DOM, textContent only: transcripts are untrusted) ───────── */

const PANEL_CSS = `
:host { all: initial; }
.wrap { position: fixed; top: 72px; right: 16px; width: 320px; max-height: calc(100vh - 160px);
  display: flex; flex-direction: column; background: #14161a; color: #f4f4f5; border: 1px solid rgba(255,255,255,.14);
  border-radius: 20px; box-shadow: 0 24px 60px -20px rgba(0,0,0,.6); font: 12px/1.4 system-ui, sans-serif; z-index: 2147483647; overflow: hidden; }
.wrap.min .body { display: none; }
header { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-bottom: 1px solid rgba(255,255,255,.1); }
.title { font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 8px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #f43f5e; animation: pulse 1.4s infinite; }
@keyframes pulse { 50% { opacity: .35; } }
button.toggle { background: none; border: 0; color: inherit; opacity: .6; cursor: pointer; font-size: 16px; }
.status { padding: 6px 14px; font-size: 11px; color: #a1a1aa; }
.body { display: flex; flex-direction: column; min-height: 0; }
.tx { overflow-y: auto; max-height: 190px; padding: 4px 14px 10px; display: flex; flex-direction: column; gap: 6px; }
.line b { display: block; font: 600 9px ui-monospace, monospace; letter-spacing: .06em; text-transform: uppercase; color: #a1a1aa; }
.tabs { display: flex; gap: 4px; padding: 8px 10px 0; }
.tab { flex: 1; background: rgba(255,255,255,.07); border: 0; color: #d4d4d8; border-radius: 999px; padding: 5px 4px; font-size: 11px; cursor: pointer; }
.tab.on { background: #fff; color: #09090b; font-weight: 600; }
.list { overflow-y: auto; max-height: 190px; padding: 8px 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.item { background: rgba(255,255,255,.06); border-radius: 12px; padding: 7px 10px; }
.item strong { font-size: 11px; }
.item p { margin: 2px 0 0; color: #d4d4d8; font-size: 11px; }
.empty { color: #a1a1aa; padding: 4px; }
`

function mountPanel() {
  if (state.ui) return
  const host = document.createElement('div')
  host.id = 'clarifi-meet-panel'
  const root = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = PANEL_CSS
  root.appendChild(style)

  const wrap = el('div', 'wrap')
  const header = el('header')
  const title = el('div', 'title')
  title.append(el('span', 'dot'), document.createTextNode('Clarifi · Live call'))
  const toggle = el('button', 'toggle')
  toggle.textContent = '–'
  toggle.title = 'Collapse'
  toggle.addEventListener('click', () => wrap.classList.toggle('min'))
  header.append(title, toggle)

  const status = el('div', 'status')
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

function el(tag, className) {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

function setStatus(text) {
  if (state.ui) state.ui.status.textContent = text
}

function renderPanel() {
  const ui = state.ui
  if (!ui) return

  // transcript (last 8 lines)
  ui.tx.replaceChildren()
  state.lines.slice(-8).forEach((l) => {
    const row = el('div', 'line')
    const who = el('b')
    who.textContent = l.speaker
    const said = document.createElement('span')
    said.textContent = l.text
    row.append(who, said)
    ui.tx.appendChild(row)
  })
  ui.tx.scrollTop = ui.tx.scrollHeight

  // tabs + board
  const board = state.board
  const defs = [
    ['told', "What's told"],
    ['unclear', 'Unclear'],
    ['missing', "What's missing"],
  ]
  ui.tabs.replaceChildren()
  defs.forEach(([id, label]) => {
    const count = board ? board[id].length : 0
    const b = el('button', `tab${ui.tab === id ? ' on' : ''}`)
    b.textContent = `${label} ${count}`
    b.addEventListener('click', () => {
      ui.tab = id
      renderPanel()
    })
    ui.tabs.appendChild(b)
  })

  ui.list.replaceChildren()
  const items = board ? board[ui.tab] : []
  if (!items.length) {
    const empty = el('div', 'empty')
    empty.textContent = board
      ? 'Nothing here yet.'
      : 'Keep the BriefReady tab open. Boards update there and show up here.'
    ui.list.appendChild(empty)
  }
  items.forEach((it) => {
    const card = el('div', 'item')
    const name = el('strong')
    name.textContent = it.label
    const detail = el('p')
    detail.textContent = it.detail
    card.append(name, detail)
    ui.list.appendChild(card)
  })
}
