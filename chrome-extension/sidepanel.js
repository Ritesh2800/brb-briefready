// Side panel: embeds the Clarifi /extension page and talks to it with postMessage. The page itself
// runs the review and renders the result. Two panels share this script:
//  - sidepanel.html (every tab): forwards each "Send to Clarifi" selection.
//  - meetpanel.html (a Google Meet call's own panel): starts listening to the call and forwards
//    its caption lines, which the page shows as the live Confirmed / Unclear / Missing board.

// The Clarifi web app. The manifest's host_permissions must include it so Chrome sends the
// Clarifi login cookie to the embedded page.
const APP_URL = 'https://clarifi-briefready.vercel.app'

const READY_TIMEOUT_MS = 20_000

const MEET = location.pathname.endsWith('/meetpanel.html')

const frame = document.getElementById('clarifi')
const offline = document.getElementById('offline')

const appOrigin = new URL(APP_URL).origin
let ready = false
let readyTimer = 0

function load() {
  ready = false
  offline.hidden = true
  document.getElementById('offline-url').textContent = `${APP_URL}/extension`

  clearTimeout(readyTimer)
  readyTimer = setTimeout(() => {
    if (!ready) offline.hidden = false
  }, READY_TIMEOUT_MS)

  frame.src = `${APP_URL}/extension${MEET ? '?mode=meet' : ''}`
}

/** Sends the queued selection, if any, then clears it so reopening the panel doesn't rerun it. */
async function flush() {
  if (!ready || MEET) return
  const { pendingSelection } = await chrome.storage.session.get('pendingSelection')
  if (!pendingSelection?.text) return
  frame.contentWindow.postMessage(
    {
      source: 'clarifi-extension',
      type: 'analyze',
      id: pendingSelection.id,
      text: pendingSelection.text,
      pageTitle: pendingSelection.pageTitle,
      pageUrl: pendingSelection.pageUrl,
    },
    appOrigin,
  )
  await chrome.storage.session.remove('pendingSelection')
}

window.addEventListener('message', (event) => {
  if (event.source !== frame.contentWindow || event.origin !== appOrigin) return
  if (event.data?.source !== 'clarifi-panel') return
  if (event.data.type === 'ready') {
    ready = true
    clearTimeout(readyTimer)
    offline.hidden = true
    if (MEET) void openCall(false)
    else void flush()
  } else if (MEET && event.data.type === 'meet-stop') {
    if (meetTabId != null) void chrome.runtime.sendMessage({ type: 'meet-stop', tabId: meetTabId })
  } else if (MEET && event.data.type === 'meet-restart') {
    void openCall(true)
  } else if (event.data.type === 'open') {
    // Log in, or open a brief in the workspace, in a normal tab. Only Clarifi's own pages.
    const path = String(event.data.path ?? '/')
    if (path.startsWith('/') && !path.startsWith('//')) chrome.tabs.create({ url: appOrigin + path })
  }
})

chrome.storage.session.onChanged.addListener((changes) => {
  if (changes.pendingSelection?.newValue) void flush()
  if (MEET && meetTabId != null) {
    const mine = Object.keys(changes).some((k) => k === `meet:${meetTabId}` || k.startsWith(`meetLine:${meetTabId}:`))
    if (mine) scheduleCall()
  }
})

// ---------------------------------------------------------------------------
// Meet panel
// ---------------------------------------------------------------------------

/** The Meet tab this panel belongs to (the active tab when it opened). */
let meetTabId = null
let callTimer = 0

/** Starts (or resumes) listening to the call, then shows it. */
async function openCall(restart) {
  if (meetTabId == null) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    meetTabId = tab?.id ?? null
  }
  if (meetTabId == null) return
  const res = await chrome.runtime.sendMessage({ type: 'meet-open', tabId: meetTabId, restart }).catch(() => null)
  if (res?.error) post({ type: 'meet-none', message: res.error })
  await sendCall()
}

/** Caption lines arrive several times a second: send the call at most every 150 ms. */
function scheduleCall() {
  if (callTimer) return
  callTimer = setTimeout(() => {
    callTimer = 0
    void sendCall()
  }, 150)
}

async function sendCall() {
  if (!ready || meetTabId == null) return
  const all = await chrome.storage.session.get(null)
  const call = all[`meet:${meetTabId}`]
  if (!call) return
  const prefix = `meetLine:${meetTabId}:`
  const lines = Object.entries(all)
    .filter(([key]) => key.startsWith(prefix))
    .map(([, line]) => line)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id, undefined, { numeric: true }))
  post({ type: 'meet', status: call.status, startedAt: call.startedAt, meetUrl: call.meetUrl, lines })
}

function post(message) {
  frame.contentWindow?.postMessage({ source: 'clarifi-extension', ...message }, appOrigin)
}

document.getElementById('retry').addEventListener('click', load)

load()
