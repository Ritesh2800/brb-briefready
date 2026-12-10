// Side panel: embeds the Clarifi /extension page and forwards each "Send to Clarifi" selection
// into it with postMessage. The page itself runs the review and renders the result.

import { getBaseUrl } from './config.js'

const READY_TIMEOUT_MS = 20_000

const frame = document.getElementById('clarifi')
const offline = document.getElementById('offline')

let appOrigin = ''
let ready = false
let readyTimer = 0

async function load() {
  const baseUrl = await getBaseUrl()
  appOrigin = new URL(baseUrl).origin
  ready = false
  offline.hidden = true
  document.getElementById('offline-url').textContent = `${baseUrl}/extension`

  clearTimeout(readyTimer)
  readyTimer = setTimeout(() => {
    if (!ready) offline.hidden = false
  }, READY_TIMEOUT_MS)

  frame.src = `${baseUrl}/extension`
}

/** Sends the queued selection, if any, then clears it so reopening the panel doesn't rerun it. */
async function flush() {
  if (!ready) return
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
    void flush()
  } else if (event.data.type === 'open') {
    // Log in, or open a brief in the workspace, in a normal tab. Only Clarifi's own pages.
    const path = String(event.data.path ?? '/')
    if (path.startsWith('/') && !path.startsWith('//')) chrome.tabs.create({ url: appOrigin + path })
  }
})

chrome.storage.session.onChanged.addListener((changes) => {
  if (changes.pendingSelection?.newValue) void flush()
})

// Reload when the URL is changed on the Options page.
chrome.storage.sync.onChanged.addListener((changes) => {
  if (changes.baseUrl) void load()
})

document.getElementById('retry').addEventListener('click', () => void load())
document.getElementById('options').addEventListener('click', () => chrome.runtime.openOptionsPage())

void load()
