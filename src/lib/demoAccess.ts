// Time-limited demo account for hackathon judges.
// The credentials are public on purpose (shown on the landing page and the log-in dialog), so they
// live here instead of in an env var. The window is enforced on the server: after DEMO_EXPIRES_AT
// /auth/password refuses the demo login and the proxy signs out any demo session still open.

export const DEMO_EMAIL = 'judge@clarifi.cv'
export const DEMO_PASSWORD = 'Clarifi-Judge-2026'

/** One week from 14 Dec 2026: the end of 21 Dec 2026, India time. */
export const DEMO_EXPIRES_AT = new Date('2026-12-21T23:59:59+05:30')

/** "21 Dec 2026", for the UI. */
export const DEMO_EXPIRES_LABEL = '21 Dec 2026'

export function isDemoEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === DEMO_EMAIL
}

export function isDemoActive(now: Date = new Date()): boolean {
  return now.getTime() <= DEMO_EXPIRES_AT.getTime()
}

export const DEMO_EXPIRED_MESSAGE = `The judge demo account expired on ${DEMO_EXPIRES_LABEL}. Sign up free to keep using Clarifi.`

export const DEMO_LOCKED_MESSAGE = 'This is the shared judge demo account, so its email, password and deletion are locked.'
