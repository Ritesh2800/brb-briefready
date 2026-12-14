import type { MeetBoard } from '@/types/brief'

/**
 * Talks to the Meet mode of the Clarifi Chrome extension. The extension's site content script
 * (chrome-extension/site.js) relays these window messages to the Meet tab and back through the
 * extension's service worker, so no backend is involved.
 *
 * extension → web : pong · catalog-request · choose · open-chat · line · meeting-ended
 * web → extension : ping · catalog · start · board · stop
 *
 * (The side panel's "Send to Clarifi" mode uses a different channel: postMessage into the
 * embedded /extension page.)
 */

const FROM_EXTENSION = 'clarifi-meet-extension'
const FROM_WEB = 'clarifi-web'

export interface RawMeetLine {
  id: string
  speaker: string
  text: string
  /** Seconds since the call started */
  at: number
}

export type ExtensionMessage =
  | { type: 'pong'; version: string }
  | { type: 'catalog-request' }
  | { type: 'choose'; projectId: string; tabId: number; meetUrl: string }
  | { type: 'open-chat'; projectId: string }
  | ({ type: 'line' } & RawMeetLine)
  | { type: 'meeting-ended'; projectId?: string; lines?: RawMeetLine[] }

export type WebMessage =
  | { type: 'ping' }
  | { type: 'catalog'; available: boolean; chats: { id: string; title: string }[] }
  | { type: 'start'; tabId?: number; projectId: string; meetUrl?: string }
  | { type: 'board'; board: MeetBoard }
  | { type: 'stop' }

export function sendToExtension(message: WebMessage) {
  window.postMessage({ source: FROM_WEB, ...message }, window.location.origin)
}

export function onExtensionMessage(handler: (msg: ExtensionMessage) => void): () => void {
  const listener = (ev: MessageEvent) => {
    if (ev.source !== window || ev.origin !== window.location.origin) return
    const data = ev.data as ({ source?: string } & ExtensionMessage) | null
    if (!data || data.source !== FROM_EXTENSION) return
    handler(data)
  }
  window.addEventListener('message', listener)
  return () => window.removeEventListener('message', listener)
}

export function isRawMeetLine(value: unknown): value is RawMeetLine {
  const v = value as RawMeetLine | null
  return Boolean(
    v &&
      typeof v.id === 'string' &&
      typeof v.speaker === 'string' &&
      typeof v.text === 'string' &&
      v.text.trim() &&
      typeof v.at === 'number' &&
      Number.isFinite(v.at),
  )
}

/** Resolves the extension version if it answers within the timeout, else null. */
export function detectExtension(timeoutMs = 900): Promise<string | null> {
  return new Promise((resolve) => {
    let done = false
    const finish = (version: string | null) => {
      if (done) return
      done = true
      off()
      resolve(version)
    }
    const off = onExtensionMessage((msg) => {
      if (msg.type === 'pong') finish(typeof msg.version === 'string' ? msg.version : '')
    })
    sendToExtension({ type: 'ping' })
    window.setTimeout(() => finish(null), timeoutMs)
  })
}
