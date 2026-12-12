import type { MeetBoard } from '@/types/brief'

/**
 * Talks to the "Clarifi for Google Meet" Chrome extension.
 * The extension's site content script (extension/site.js) relays these window messages
 * to the Meet tab and back, so no backend is needed.
 *
 * extension → web : pong · line · meeting-ended
 * web → extension : ping · start · board · stop
 */

const FROM_EXTENSION = 'clarifi-meet-extension'
const FROM_WEB = 'clarifi-web'

export type ExtensionMessage =
  | { type: 'catalog-request' }
  | { type: 'choose'; projectId: string; tabId: number; meetUrl: string }
  | { type: 'open-chat'; projectId: string }
  | { type: 'pong'; version: string }
  | { type: 'line'; id: string; speaker: string; text: string; at: number }
  | { type: 'meeting-ended'; projectId?: string; lines?: { id: string; speaker: string; text: string; at: number }[] }

export type WebMessage =
  | { type: 'ping' }
  | { type: 'catalog'; available: boolean; chats: { id: string; title: string }[] }
  | { type: 'start'; tabId?: number; projectId: string; meetUrl?: string; projectTitle: string; clientName: string; freelancerName: string }
  | { type: 'board'; board: MeetBoard }
  | { type: 'stop' }

export function sendToExtension(message: WebMessage) {
  window.postMessage({ source: FROM_WEB, ...message }, window.location.origin)
}

export function onExtensionMessage(handler: (msg: ExtensionMessage) => void): () => void {
  const listener = (ev: MessageEvent) => {
    if (ev.source !== window) return
    const data = ev.data as { source?: string } & ExtensionMessage
    if (!data || data.source !== FROM_EXTENSION) return
    handler(data)
  }
  window.addEventListener('message', listener)
  return () => window.removeEventListener('message', listener)
}

/** Resolves true if the extension answers within the timeout. */
export function detectExtension(timeoutMs = 900): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false
    const off = onExtensionMessage((msg) => {
      if (msg.type === 'pong' && !done) {
        done = true
        off()
        resolve(true)
      }
    })
    sendToExtension({ type: 'ping' })
    window.setTimeout(() => {
      if (!done) {
        done = true
        off()
        resolve(false)
      }
    }, timeoutMs)
  })
}
