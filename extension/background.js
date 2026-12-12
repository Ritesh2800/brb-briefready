// Route each session between one workspace and one Meet tab.
const storage = chrome.storage.session
const post = (id, to, payload) => chrome.tabs.sendMessage(id, { ...payload, to }).catch(() => null)
const localSite = url => /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(url || '')
const meeting = url => /^https:\/\/meet\.google\.com\//.test(url || '')
const matches = (target, url) => !target || new URL(target).pathname === new URL(url).pathname

async function handle(msg, sender) {
  const tab = sender.tab
  if (!tab) return
  const { session: s, result } = await storage.get(['session', 'result'])
  if (localSite(tab.url)) {
    if (msg.type === 'start') {
      if (s) return
      const peer = msg.tabId ?? (await chrome.tabs.query({ url: 'https://meet.google.com/*' }))
        .find(t => matches(msg.meetUrl, t.url))?.id
      await storage.set({ session: { captureId: crypto.randomUUID(), site: tab.id, peer, projectId: msg.projectId, target: msg.meetUrl } })
      if (peer != null) await post(peer, 'meet', { type: 'start' })
    }
    if (s?.site === tab.id && msg.type === 'board' && s.peer != null) await post(s.peer, 'meet', msg)
    if (s?.site === tab.id && msg.type === 'stop') await finish(s)
    return
  }
  if (!meeting(tab.url)) return
  if (msg.type === 'get-state') {
    if (s && (s.peer === tab.id || (s.peer == null && matches(s.target, tab.url)))) {
      await storage.set({ session: { ...s, peer: tab.id } })
      return { active: true }
    }
    return {}
  }
  if (msg.type === 'list') {
    if (s) return { error: 'Finish the current Clarifi session first.' }
    const sites = await chrome.tabs.query({ url: ['http://localhost/*','http://127.0.0.1/*'] })
    const catalogs = await Promise.all(sites.map(async site => {
      const read = () => chrome.tabs.sendMessage(site.id, { to: 'site', type: 'catalog-request' })
      let catalog
      try { catalog = await read() }
      catch {
        // An already-open workspace can predate installation or extension reload.
        try {
          await chrome.scripting.executeScript({ target: { tabId: site.id }, files: ['site.js'] })
          catalog = await read()
        } catch { return null }
      }
      return catalog ? { ...catalog, site: site.id } : null
    }))
    const ready = catalogs.find(c => c?.available && Array.isArray(c.chats))
    if (ready) return ready
    if (catalogs.some(c => c && !c.available))
      return { error: 'Open your freelancer workspace in Clarifi, then retry here.' }
    return { error: sites.length
      ? 'No compatible Clarifi page responded. Open the updated app from clarifi-meet-updated and refresh its tab.'
      : 'Open Clarifi on localhost or 127.0.0.1 in this Chrome profile, then retry here.' }
  }
  if (msg.type === 'choose' && !s) {
    await post(msg.site, 'site', { type: 'choose', projectId: msg.projectId, tabId: tab.id, meetUrl: tab.url })
  }
  if (msg.type === 'open-chat' && result?.peer === tab.id) {
    await post(result.site, 'site', { type: 'open-chat', projectId: result.projectId })
    const site = await chrome.tabs.update(result.site, { active: true })
    await chrome.windows.update(site.windowId, { focused: true })
  }
  if (s?.peer !== tab.id) return
  if (msg.type === 'line') {
    const { id, speaker, text, at } = msg
    if (typeof id !== 'string' || typeof text !== 'string' || !text.trim()) return
    // Caption revisions overwrite their own entry. Keep the transcript while the site is backgrounded.
    await storage.set({ [`caption:${s.captureId}:${id}`]: { id, speaker, text, at } })
    await post(s.site, 'site', msg)
  }
  if (msg.type === 'meeting-ended') await finish(s)
}

async function finish(s) {
  const prefix = `caption:${s.captureId}:`
  const entries = Object.entries(await storage.get(null)).filter(([key]) => key.startsWith(prefix))
  const lines = entries.map(([, line]) => line).sort((a, b) =>
    a.at - b.at || a.id.localeCompare(b.id, undefined, { numeric: true }))
  await storage.set({ result: s })
  await storage.remove('session')
  await post(s.site, 'site', { type: 'meeting-ended', projectId: s.projectId, lines })
  if (entries.length) await storage.remove(entries.map(([key]) => key))
  if (s.peer != null) await post(s.peer, 'meet', { type: 'finished' })
}
let queue = Promise.resolve()
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  queue = queue.then(() => handle(msg, sender)).then(v => reply(v ?? null)).catch(() => reply(null))
  return true
})
chrome.tabs.onRemoved.addListener(id => {
  queue = queue.then(async () => {
    const { session } = await storage.get('session')
    if (session?.peer === id || session?.site === id) await finish(session)
  }).catch(() => {})
})

chrome.tabs.onUpdated.addListener((id, change) => {
  if (!change.url) return
  queue = queue.then(async () => {
    const { session } = await storage.get('session')
    if (session?.peer !== id) return
    const path = new URL(change.url).pathname
    if (!meeting(change.url) || path === '/' ||
        (session.target && path !== new URL(session.target).pathname)) await finish(session)
  }).catch(() => {})
})
