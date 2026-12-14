// Where finished Meet calls (transcript + summary) are kept, per brief.
//
// Stored in this browser's localStorage, keyed by brief id, like the Taste Match answers: there is
// no database table for them yet. What the call changed on the brief itself (review cards, facts,
// tasks) is saved to the server as usual. To move sessions to the server, keep these functions'
// signatures and replace their bodies with calls to a new endpoint.

import type { MeetSession } from '@/types/brief'

const STORAGE_KEY = 'clarifi_meet_sessions_v1'
/** Calls kept per brief (oldest dropped first), so storage stays small. */
const MAX_PER_BRIEF = 10

type Stored = Record<string, MeetSession[]>

function readAll(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Stored) : {}
  } catch {
    return {}
  }
}

function isSession(value: unknown): value is MeetSession {
  const v = value as MeetSession | null
  return Boolean(v && typeof v.id === 'string' && Array.isArray(v.lines) && v.summary && v.summary.board)
}

/** Finished calls for a brief, oldest first. */
export function loadMeetSessions(briefId: string): MeetSession[] {
  const list = readAll()[briefId]
  return Array.isArray(list) ? list.filter(isSession) : []
}

/** Saves a finished call. Returns false if the browser blocks storage (the brief is still updated). */
export function saveMeetSession(briefId: string, session: MeetSession): boolean {
  const all = readAll()
  all[briefId] = [...(all[briefId] ?? []).filter(isSession), session].slice(-MAX_PER_BRIEF)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
    return true
  } catch {
    return false
  }
}

/** Whether the "talk it through live?" offer was already shown for a brief. */
const PROMPTED_KEY = 'clarifi_meet_prompted_v1'

export function wasMeetOffered(briefId: string): boolean {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(PROMPTED_KEY) ?? '[]')
    return Array.isArray(list) && list.includes(briefId)
  } catch {
    return true
  }
}

export function markMeetOffered(briefId: string) {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(PROMPTED_KEY) ?? '[]')
    const ids = Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
    if (!ids.includes(briefId)) localStorage.setItem(PROMPTED_KEY, JSON.stringify([...ids, briefId].slice(-200)))
  } catch {
    // Storage blocked: the offer may show again next visit.
  }
}
