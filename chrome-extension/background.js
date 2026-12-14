// Clarifi extension service worker. Two modes, both shown in Chrome's side panel:
//  1. Send to Clarifi: the right-click item hands the selected text to the side panel through
//     chrome.storage.session (sidepanel.js forwards it to the embedded /extension page).
//  2. Meet: a Google Meet call gets its own side panel (meetpanel.html). Opening it starts the
//     capture: meet.js turns on Meet's captions and sends each line here, the lines are kept in
//     chrome.storage.session, and the panel shows them as the live Confirmed / Unclear / Missing board.

// ---------------------------------------------------------------------------
// Mode 1: Send to Clarifi
// ---------------------------------------------------------------------------

const MENU_ID = 'send-to-clarifi'

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Send to Clarifi',
      contexts: ['selection'],
    })
  })
})

// Clicking the toolbar icon opens the panel too.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return

  // sidePanel.open() must run synchronously inside the click (user gesture), before any await.
  if (tab?.windowId !== undefined) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch((error) => console.warn('[clarifi] open panel:', error))
  }

  void queueSelection(info, tab)
})

/** Stores the selection for the side panel. Prefers the page's own text, which keeps line breaks. */
async function queueSelection(info, tab) {
  let text = info.selectionText
  if (tab?.id !== undefined) {
    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id, frameIds: [info.frameId ?? 0] },
        func: () => window.getSelection()?.toString() ?? '',
      })
      if (typeof result?.result === 'string' && result.result.trim()) text = result.result
    } catch {
      // chrome:// pages, the Web Store, PDFs etc. can't be scripted: keep selectionText.
    }
  }

  await chrome.storage.session.set({
    pendingSelection: {
      id: crypto.randomUUID(),
      text,
      pageTitle: tab?.title ?? '',
      pageUrl: tab?.url ?? info.pageUrl ?? '',
      at: Date.now(),
    },
  })
}

// ---------------------------------------------------------------------------
// Mode 2: Meet
// ---------------------------------------------------------------------------
// chrome.storage.session keys, per Meet tab:
//   meet:<tabId>               { status: 'live' | 'ended', startedAt, meetUrl }
//   meetLine:<tabId>:<lineId>  { id, speaker, text, at }  (caption revisions overwrite their line)

const storage = chrome.storage.session
const MEET_ROOM = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}(?:[/?#]|$)/i
const callKey = (tabId) => `meet:${tabId}`
const linePrefix = (tabId) => `meetLine:${tabId}:`

/**
 * A Meet room gets the Meet panel; any other tab the normal Send to Clarifi panel. A tab that left
 * its call keeps the Meet panel until the next call, so the finished call can still be saved.
 */
async function syncPanel(tabId, url) {
  const inRoom = MEET_ROOM.test(url || '')
  const { [callKey(tabId)]: call } = await storage.get(callKey(tabId))
  if (inRoom) {
    // A different meeting in the same tab starts fresh.
    if (call && roomOf(call.meetUrl) !== roomOf(url)) await clearCall(tabId)
    await chrome.sidePanel.setOptions({ tabId, path: 'meetpanel.html', enabled: true }).catch(() => {})
    return
  }
  if (call) {
    if (call.status === 'live') await endCall(tabId)
    return
  }
  const options = await chrome.sidePanel.getOptions({ tabId }).catch(() => null)
  if (options?.path === 'meetpanel.html') {
    await chrome.sidePanel.setOptions({ tabId, path: 'sidepanel.html', enabled: true }).catch(() => {})
  }
}

const roomOf = (url) => {
  try {
    return new URL(url).pathname.split('/')[1].toLowerCase()
  } catch {
    return ''
  }
}

async function setBadge(tabId, live) {
  await chrome.action.setBadgeText({ tabId, text: live ? 'LIVE' : '' }).catch(() => {})
  if (live) await chrome.action.setBadgeBackgroundColor({ tabId, color: '#e11d48' }).catch(() => {})
}

async function clearCall(tabId) {
  const keys = Object.keys(await storage.get(null)).filter((k) => k === callKey(tabId) || k.startsWith(linePrefix(tabId)))
  if (keys.length) await storage.remove(keys)
  await setBadge(tabId, false)
}

/** Starts listening in a Meet tab (the panel opened), unless a call there is already live. */
async function startCall(tab, restart) {
  if (!MEET_ROOM.test(tab.url || '')) return { error: 'Join a Google Meet call first.' }
  const { [callKey(tab.id)]: call } = await storage.get(callKey(tab.id))
  if (call && !(restart && call.status === 'ended')) {
    if (call.status === 'live') await chrome.tabs.sendMessage(tab.id, { to: 'meet', type: 'start' }).catch(() => {})
    return call
  }
  await clearCall(tab.id)
  const next = { status: 'live', startedAt: Date.now(), meetUrl: tab.url }
  await storage.set({ [callKey(tab.id)]: next })
  await setBadge(tab.id, true)
  await chrome.tabs.sendMessage(tab.id, { to: 'meet', type: 'start' }).catch(() => {})
  return next
}

async function endCall(tabId) {
  const { [callKey(tabId)]: call } = await storage.get(callKey(tabId))
  if (call?.status === 'live') await storage.set({ [callKey(tabId)]: { ...call, status: 'ended' } })
  await setBadge(tabId, false)
  await chrome.tabs.sendMessage(tabId, { to: 'meet', type: 'stop' }).catch(() => {})
}

async function handle(msg, sender) {
  if (!msg || typeof msg.type !== 'string') return null

  // From the Meet side panel (an extension page: no sender.tab)
  if (!sender.tab) {
    if (!Number.isInteger(msg.tabId)) return null
    const tab = await chrome.tabs.get(msg.tabId).catch(() => null)
    if (!tab) return null
    if (msg.type === 'meet-open') return startCall(tab, Boolean(msg.restart))
    if (msg.type === 'meet-stop') await endCall(tab.id)
    return null
  }

  // From meet.js in a Meet tab
  const tabId = sender.tab.id
  if (!MEET_ROOM.test(sender.tab.url || '')) return null
  const { [callKey(tabId)]: call } = await storage.get(callKey(tabId))
  if (msg.type === 'get-state') return { active: call?.status === 'live' }
  if (call?.status !== 'live') return null
  if (msg.type === 'line') {
    const { id, speaker, text } = msg
    if (typeof id !== 'string' || typeof text !== 'string' || !text.trim()) return null
    const key = `${linePrefix(tabId)}${id}`
    const { [key]: known } = await storage.get(key)
    // Seconds into the call, fixed when the line first appears (Meet keeps revising its text).
    const at = known?.at ?? Math.max(0, Math.round((Date.now() - call.startedAt) / 1000))
    await storage.set({ [key]: { id, speaker: String(speaker ?? '').slice(0, 80), text: text.slice(0, 4000), at } })
  }
  if (msg.type === 'meeting-ended') await endCall(tabId)
  return null
}

// Messages are handled one at a time, so caption lines can't race on the call state.
let queue = Promise.resolve()
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  queue = queue
    .then(() => handle(msg, sender))
    .then((value) => reply(value ?? null))
    .catch(() => reply(null))
  return true
})

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (!change.url && change.status !== 'complete') return
  queue = queue.then(() => syncPanel(tabId, tab.url)).catch(() => {})
})

chrome.tabs.onRemoved.addListener((tabId) => {
  queue = queue.then(() => clearCall(tabId)).catch(() => {})
})

// Meet tabs already open when the extension starts (install, update, browser start).
async function syncOpenMeetTabs() {
  const tabs = await chrome.tabs.query({ url: 'https://meet.google.com/*' })
  for (const tab of tabs) await syncPanel(tab.id, tab.url)
}
chrome.runtime.onInstalled.addListener(() => void syncOpenMeetTabs())
chrome.runtime.onStartup.addListener(() => void syncOpenMeetTabs())
