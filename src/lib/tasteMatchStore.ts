// Where the freelancer's Taste Match answers are kept, separately from the client's form submissions.
//
// Stored in this browser's localStorage, keyed by brief id: there is no database table or API route
// for them yet (adding one is a backend change). To move them to the server, keep these two
// functions' signatures and replace their bodies with calls to a new endpoint.

import type { FormSubmissionAnswer } from '@/types/brief'

export interface FreelancerPerspective {
  answers: FormSubmissionAnswer[]
  /** ISO timestamp of the last submit. */
  submittedAt: string
}

const STORAGE_KEY = 'clarifi_taste_match_v1'

type Stored = Record<string, FreelancerPerspective>

function readAll(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Stored) : {}
  } catch {
    return {}
  }
}

function isPerspective(value: unknown): value is FreelancerPerspective {
  const v = value as FreelancerPerspective | null
  return Boolean(v && Array.isArray(v.answers) && typeof v.submittedAt === 'string')
}

/** The freelancer's saved answers for a brief, or null if they haven't taken the test. */
export function loadPerspective(briefId: string): FreelancerPerspective | null {
  const entry = readAll()[briefId]
  return isPerspective(entry) ? entry : null
}

/** Saves the freelancer's answers for a brief. Throws if the browser blocks storage. */
export function savePerspective(briefId: string, perspective: FreelancerPerspective): void {
  const all = readAll()
  all[briefId] = perspective
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    throw new Error('Your browser blocked saving. Allow site storage and try again.')
  }
}
