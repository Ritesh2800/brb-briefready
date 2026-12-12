(() => {
if (globalThis.clarifiBridgeInstalled) return
globalThis.clarifiBridgeInstalled = true
// Runs on the BriefReady website. Bridges window.postMessage <-> the extension.
// Protocol is defined in src/lib/meetBridge.ts

const FROM_WEB = 'clarifi-web'
const FROM_EXTENSION = 'clarifi-meet-extension'
let catalog
let pending = new Set()
const VERSION = chrome.runtime.getManifest().version

window.addEventListener('message', (ev) => {
  if (ev.source !== window || ev.origin !== window.location.origin) return
  const data = ev.data
  if (!data || data.source !== FROM_WEB) return

  if (data.type === 'catalog') {
    catalog = { chats: data.chats, available: data.available !== false }
    for (const resolve of pending) resolve(catalog)
    pending.clear()
    return
  }
  if (data.type === 'ping') {
    window.postMessage({ source: FROM_EXTENSION, type: 'pong', version: VERSION }, window.location.origin)
    return
  }
  if (['start', 'board', 'stop'].includes(data.type)) {
    const { source: _s, ...payload } = data
    chrome.runtime.sendMessage({ to: 'meet', ...payload }).catch(() => {})
  }
})

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!msg || msg.to !== 'site') return
  if (msg.type === 'catalog-request') {
    if (catalog) { reply(catalog); return }
    const resolve = value => {
      clearTimeout(timer)
      pending.delete(resolve)
      reply(value)
    }
    const timer = setTimeout(() => resolve(null), 2500)
    pending.add(resolve)
    window.postMessage({ source: FROM_EXTENSION, type: msg.type }, location.origin)
    return true
  }
  const { to: _to, ...payload } = msg
  window.postMessage({ source: FROM_EXTENSION, ...payload }, window.location.origin)
})

})()
