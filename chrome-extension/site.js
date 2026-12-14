// Meet mode, on the Clarifi web app: bridges the page's window.postMessage <-> the extension.
// The protocol is described in src/lib/meetBridge.ts. Runs in the top frame only, so the
// /extension page embedded in the side panel is not affected.
;(() => {
  if (globalThis.clarifiMeetBridge) return
  globalThis.clarifiMeetBridge = true

  const FROM_WEB = 'clarifi-web'
  const FROM_EXTENSION = 'clarifi-meet-extension'
  const VERSION = chrome.runtime.getManifest().version

  /** Last brief list the page published: { available, chats } */
  let catalog = null
  const waiting = new Set()

  const toPage = (payload) => window.postMessage({ source: FROM_EXTENSION, ...payload }, window.location.origin)

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return
    const data = event.data
    if (!data || data.source !== FROM_WEB) return

    if (data.type === 'catalog') {
      catalog = { chats: Array.isArray(data.chats) ? data.chats : [], available: data.available !== false }
      for (const resolve of waiting) resolve(catalog)
      waiting.clear()
      return
    }
    if (data.type === 'ping') {
      toPage({ type: 'pong', version: VERSION })
      return
    }
    if (data.type === 'start' || data.type === 'board' || data.type === 'stop') {
      const { source: _source, ...payload } = data
      chrome.runtime.sendMessage({ to: 'meet', ...payload }).catch(() => {})
    }
  })

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (!msg || msg.to !== 'site') return
    if (msg.type === 'catalog-request') {
      if (catalog) {
        reply(catalog)
        return
      }
      const resolve = (value) => {
        clearTimeout(timer)
        waiting.delete(resolve)
        reply(value)
      }
      const timer = setTimeout(() => resolve(null), 2500)
      waiting.add(resolve)
      toPage({ type: 'catalog-request' })
      return true
    }
    const { to: _to, ...payload } = msg
    toPage(payload)
  })
})()
