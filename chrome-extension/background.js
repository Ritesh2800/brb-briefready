// Clarifi extension service worker. Two modes:
//  1. Send to Clarifi: the right-click item hands the selected text to the side panel through
//     chrome.storage.session (sidepanel.js forwards it to the embedded /extension page).
//  2. Meet: routes a live call between one Clarifi workspace tab (site.js) and one Google Meet
//     tab (meet.js). Caption lines go Meet -> workspace, the Told / Unclear / Missing boards go
//     workspace -> Meet. The message protocol is described in src/lib/meetBridge.ts.

// The Clarifi web app. Keep in sync with APP_URL in sidepanel.js and the manifest.
const APP_ORIGIN = 'https://clarifi-briefready.vercel.app'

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
// chrome.storage.session keys: meetSession (the running call), meetResult (the last finished
// call, for "Go to chat"), meetCaption:<captureId>:<lineId> (the transcript, kept here so nothing
// is lost while the Clarifi tab is in the background).

const storage = chrome.storage.session
const CAPTION_PREFIX = 'meetCaption:'
const post = (tabId, to, payload) => chrome.tabs.sendMessage(tabId, { ...payload, to }).catch(() => null)
const isClarifi = (url) => typeof url === 'string' && new URL(url).origin === APP_ORIGIN
const isMeet = (url) => /^https:\/\/meet\.google\.com\//.test(url || '')
const samePath = (target, url) => !target || new URL(target).pathname === new URL(url).pathname

async function handle(msg, sender) {
  const tab = sender.tab
  if (!tab?.id || !msg || typeof msg.type !== 'string') return null
  const { meetSession: s, meetResult: result } = await storage.get(['meetSession', 'meetResult'])

  // From the Clarifi workspace (site.js)
  if (isClarifi(tab.url)) {
    if (msg.type === 'start') {
      // One call at a time. A leftover call from this same tab (e.g. after a reload) is replaced.
      if (s && s.site !== tab.id) return null
      if (s) await dropCaptions(s.captureId)
      const meetUrl = typeof msg.meetUrl === 'string' && isMeet(msg.meetUrl) ? msg.meetUrl : null
      const peerTab = Number.isInteger(msg.tabId)
        ? await chrome.tabs.get(msg.tabId).catch(() => null)
        : (await chrome.tabs.query({ url: 'https://meet.google.com/*' })).find((t) => meetUrl && samePath(meetUrl, t.url))
      const peer = peerTab && isMeet(peerTab.url) ? peerTab : null
      await storage.set({
        meetSession: {
          captureId: crypto.randomUUID(),
          site: tab.id,
          peer: peer?.id ?? null,
          peerPath: peer ? new URL(peer.url).pathname : null,
          projectId: String(msg.projectId),
          target: meetUrl,
        },
      })
      if (peer) await post(peer.id, 'meet', { type: 'start' })
    }
    if (s?.site === tab.id && msg.type === 'board' && s.peer != null) await post(s.peer, 'meet', msg)
    if (s?.site === tab.id && msg.type === 'stop') await finish(s)
    return null
  }

  if (!isMeet(tab.url)) return null

  // From a Google Meet tab (meet.js)
  if (msg.type === 'get-state') {
    if (s && (s.peer === tab.id || (s.peer == null && samePath(s.target, tab.url)))) {
      await storage.set({ meetSession: { ...s, peer: tab.id, peerPath: new URL(tab.url).pathname } })
      return { active: true }
    }
    return {}
  }
  if (msg.type === 'list') {
    if (s) return { error: 'Finish the current Clarifi call first.' }
    return listBriefs()
  }
  if (msg.type === 'choose' && !s && Number.isInteger(msg.site)) {
    const site = await chrome.tabs.get(msg.site).catch(() => null)
    if (!site || !isClarifi(site.url)) return { error: 'The Clarifi tab was closed. Retry.' }
    await post(site.id, 'site', { type: 'choose', projectId: String(msg.projectId), tabId: tab.id, meetUrl: tab.url })
    return { ok: true }
  }
  if (msg.type === 'open-chat' && result?.peer === tab.id) {
    const site = await chrome.tabs.get(result.site).catch(() => null)
    if (!site) return { error: 'The Clarifi tab was closed.' }
    await post(site.id, 'site', { type: 'open-chat', projectId: result.projectId })
    await chrome.tabs.update(site.id, { active: true })
    await chrome.windows.update(site.windowId, { focused: true })
    return { ok: true }
  }
  if (s?.peer !== tab.id) return null
  if (msg.type === 'line') {
    const { id, speaker, text, at } = msg
    if (typeof id !== 'string' || typeof text !== 'string' || !text.trim()) return null
    // Caption revisions overwrite their own entry.
    await storage.set({ [`${CAPTION_PREFIX}${s.captureId}:${id}`]: { id, speaker: String(speaker ?? ''), text, at: Number(at) || 0 } })
    await post(s.site, 'site', { type: 'line', id, speaker: String(speaker ?? ''), text, at: Number(at) || 0 })
  }
  if (msg.type === 'meeting-ended') await finish(s)
  return null
}

/** Asks every open Clarifi tab for its brief list; the first signed-in workspace answers. */
async function listBriefs() {
  const sites = await chrome.tabs.query({ url: `${APP_ORIGIN}/*` })
  const catalogs = await Promise.all(
    sites.map(async (site) => {
      const read = () => chrome.tabs.sendMessage(site.id, { to: 'site', type: 'catalog-request' })
      let catalog
      try {
        catalog = await read()
      } catch {
        // A Clarifi tab opened before the extension was installed or reloaded has no site.js yet.
        try {
          await chrome.scripting.executeScript({ target: { tabId: site.id }, files: ['site.js'] })
          catalog = await read()
        } catch {
          return null
        }
      }
      return catalog ? { ...catalog, site: site.id } : null
    }),
  )
  const ready = catalogs.find((c) => c?.available && Array.isArray(c.chats))
  if (ready) return ready
  if (catalogs.some((c) => c && !c.available)) return { error: 'Sign in to your Clarifi workspace, then retry here.' }
  return {
    error: sites.length
      ? 'Clarifi did not answer. Reload the Clarifi tab, then retry here.'
      : `Open Clarifi (${new URL(APP_ORIGIN).host}) in this Chrome window and sign in, then retry here.`,
  }
}

async function dropCaptions(captureId) {
  const prefix = `${CAPTION_PREFIX}${captureId}:`
  const keys = Object.keys(await storage.get(null)).filter((key) => key.startsWith(prefix))
  if (keys.length) await storage.remove(keys)
}

/** Ends the call: hands the whole transcript to the workspace and tells the Meet tab. */
async function finish(s) {
  const prefix = `${CAPTION_PREFIX}${s.captureId}:`
  const entries = Object.entries(await storage.get(null)).filter(([key]) => key.startsWith(prefix))
  const lines = entries
    .map(([, line]) => line)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id, undefined, { numeric: true }))
  await storage.set({ meetResult: s })
  await storage.remove('meetSession')
  await post(s.site, 'site', { type: 'meeting-ended', projectId: s.projectId, lines })
  if (entries.length) await storage.remove(entries.map(([key]) => key))
  if (s.peer != null) await post(s.peer, 'meet', { type: 'finished' })
}

// Messages are handled one at a time, so two caption lines can't race on the session.
let queue = Promise.resolve()
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  queue = queue
    .then(() => handle(msg, sender))
    .then((value) => reply(value ?? null))
    .catch(() => reply(null))
  return true
})

chrome.tabs.onRemoved.addListener((tabId) => {
  queue = queue
    .then(async () => {
      const { meetSession } = await storage.get('meetSession')
      if (meetSession?.peer === tabId || meetSession?.site === tabId) await finish(meetSession)
    })
    .catch(() => {})
})

// The Meet tab left the call's page (to Meet's home screen or another meeting): the call is over.
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (!change.url) return
  queue = queue
    .then(async () => {
      const { meetSession } = await storage.get('meetSession')
      if (meetSession?.peer !== tabId) return
      const path = new URL(change.url).pathname
      const callPath = meetSession.peerPath ?? (meetSession.target && new URL(meetSession.target).pathname)
      if (!isMeet(change.url) || path === '/' || (callPath && path !== callPath)) {
        await finish(meetSession)
      }
    })
    .catch(() => {})
})
