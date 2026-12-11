// Client-side helpers for the auth backend (src/app/auth/*, src/app/api/*).
// The session lives in an HTTP-only-style Supabase cookie set by /auth/callback,
// so the browser only needs same-origin fetches; no tokens are handled here.

import type { Discipline, DraftTone, FreelancerProfile, TypicalClient } from '@/types/brief'
import { checkProfileUrl, isDesignation } from '@/lib/professionalProfile'

export type OAuthProvider = 'google' | 'github'

/** Shape of `public.profiles` as returned by GET /api/me and PATCH /api/profile. */
export interface DbProfile {
  id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  provider: string | null
  onboarding: Record<string, unknown>
  onboarding_completed: boolean
  /** Light / Dark preference (missing until migration 20261209000000 is applied). */
  theme?: 'light' | 'dark'
  created_at: string
  updated_at: string
}

export interface MeResponse {
  user: {
    id: string
    email?: string
    provider?: string
    providers?: string[]
    created_at: string
  }
  profile: DbProfile | null
}

/** Onboarding answers stored in `profiles.onboarding` (jsonb). */
export interface OnboardingAnswers {
  studioName: string
  discipline: Discipline
  services: string[]
  typicalClient: TypicalClient
  tone: DraftTone
  /** One of DESIGNATIONS, or '' (accounts onboarded before the question existed). */
  designation: string
  designationOther: string
  /** Optional, validated Fiverr / Upwork profile links ('' when not given). */
  fiverrUrl: string
  upworkUrl: string
}

export const DEFAULT_PROFILE: FreelancerProfile = {
  name: '',
  email: '',
  studioName: '',
  discipline: 'Product & UI/UX Design',
  services: ['Marketing Websites', 'Web / SaaS UI'],
  typicalClient: 'Startups',
  tone: 'Consultative',
  designation: '',
  designationOther: '',
  fiverrUrl: '',
  upworkUrl: '',
  onboarded: false,
}

/** URL that starts the Google / GitHub OAuth flow (server-side PKCE). */
export function loginUrl(provider: OAuthProvider, next = '/') {
  return `/auth/login?provider=${provider}&next=${encodeURIComponent(next)}`
}

export type PasswordAuthInput =
  | { mode: 'signup'; name?: string; email: string; password: string }
  | { mode: 'login'; email: string; password: string }

/**
 * Email + password sign-up / log-in (POST /auth/password). Resolves 'signed-in' once the session
 * cookie is set, or 'confirm-email' when the account must be confirmed from the inbox first.
 */
export async function passwordAuth(input: PasswordAuthInput): Promise<'signed-in' | 'confirm-email'> {
  const res = await fetch('/auth/password', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const data = (await res.json().catch(() => null)) as { status?: string; message?: string } | null
  if (!res.ok) throw new Error(data?.message ?? `Could not ${input.mode === 'signup' ? 'sign up' : 'log in'} (${res.status})`)
  return data?.status === 'confirm-email' ? 'confirm-email' : 'signed-in'
}

/** Current user + profile, or null when signed out. Throws on other errors. */
export async function fetchMe(): Promise<MeResponse | null> {
  const res = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
  if (res.status === 401) return null
  if (!res.ok) throw new Error(`Could not load your account (${res.status})`)
  return (await res.json()) as MeResponse
}

export async function updateProfile(patch: {
  full_name?: string
  avatar_url?: string
  onboarding?: OnboardingAnswers
  onboarding_completed?: boolean
  theme?: 'light' | 'dark'
}): Promise<DbProfile> {
  const res = await fetch('/api/profile', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  if (res.status === 401) throw new Error('Your session expired. Please sign in again.')
  if (!res.ok) throw new Error(`Could not save your profile (${res.status})`)
  const data = (await res.json()) as { profile: DbProfile }
  return data.profile
}

/** Reads `{ message }` from an error response, with a fallback. */
async function errorFrom(res: Response, fallback: string): Promise<Error> {
  const data = (await res.json().catch(() => null)) as { message?: string } | null
  return new Error(data?.message ?? `${fallback} (${res.status})`)
}

async function postJson(path: string, body: unknown, method = 'POST') {
  return fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Emails a password-reset link (POST /auth/password/reset). Resolves the same whether or not the account exists. */
export async function requestPasswordReset(email: string): Promise<void> {
  const res = await postJson('/auth/password/reset', { email })
  if (!res.ok) throw await errorFrom(res, 'Could not send the reset link')
}

/** Sets a new password for the signed-in user (POST /auth/password/update). */
export async function updatePassword(password: string): Promise<void> {
  const res = await postJson('/auth/password/update', { password })
  if (!res.ok) throw await errorFrom(res, 'Could not update your password')
}

/** Starts an email change; the new address must be confirmed from the inbox (PATCH /api/account). */
export async function changeEmail(email: string): Promise<void> {
  const res = await postJson('/api/account', { email }, 'PATCH')
  if (!res.ok) throw await errorFrom(res, 'Could not change your email')
}

/** Permanently deletes the account, its briefs and files, and signs out (DELETE /api/account). */
export async function deleteAccount(): Promise<void> {
  const res = await fetch('/api/account', { method: 'DELETE', credentials: 'same-origin' })
  if (!res.ok) throw await errorFrom(res, 'Could not delete your account')
}

export async function signOut(): Promise<void> {
  await fetch('/auth/signout', { method: 'POST', credentials: 'same-origin', redirect: 'manual' })
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

const DISCIPLINES: readonly Discipline[] = [
  'Product & UI/UX Design',
  'Full-Stack Web Development',
  'Brand Identity & Visual Design',
  'No-Code / Webflow & Framer',
  'Copywriting & Content Strategy',
]
const CLIENTS: readonly TypicalClient[] = ['Startups', 'Agencies', 'SMBs', 'Enterprise']
const TONES: readonly DraftTone[] = ['Warm', 'Concise', 'Consultative']

/** Map the server profile onto the UI's FreelancerProfile. */
export function toFreelancerProfile(me: MeResponse): FreelancerProfile {
  const p = me.profile
  const o = (p?.onboarding ?? {}) as Partial<Record<keyof OnboardingAnswers, unknown>>
  const services = Array.isArray(o.services)
    ? o.services.filter((s): s is string => typeof s === 'string')
    : DEFAULT_PROFILE.services
  return {
    name: p?.full_name ?? '',
    // The auth user's email is the live one (it changes once an email change is confirmed).
    email: me.user.email ?? p?.email ?? '',
    studioName: typeof o.studioName === 'string' ? o.studioName : '',
    discipline: pick(o.discipline, DISCIPLINES, DEFAULT_PROFILE.discipline),
    services: services.length ? services : DEFAULT_PROFILE.services,
    typicalClient: pick(o.typicalClient, CLIENTS, DEFAULT_PROFILE.typicalClient),
    tone: pick(o.tone, TONES, DEFAULT_PROFILE.tone),
    designation: isDesignation(o.designation) ? o.designation : '',
    designationOther: o.designation === 'Other' && typeof o.designationOther === 'string' ? o.designationOther : '',
    fiverrUrl: storedUrl('fiverr', o.fiverrUrl),
    upworkUrl: storedUrl('upwork', o.upworkUrl),
    onboarded: Boolean(p?.onboarding_completed),
  }
}

/** A stored link, re-checked so a bad value never reaches the UI. */
function storedUrl(kind: 'fiverr' | 'upwork', value: unknown): string {
  const checked = checkProfileUrl(kind, value)
  return checked.ok ? checked.value : ''
}

/**
 * Build the PATCH /api/profile body for a UI profile. The whole onboarding object is sent, so
 * every answer (including designation and profile links) is kept on each save.
 * `completeOnboarding: false` saves the answers without finishing onboarding.
 */
export function toProfilePatch(profile: FreelancerProfile, { completeOnboarding = true } = {}) {
  const fullName = profile.name.trim()
  return {
    ...(fullName ? { full_name: fullName } : {}),
    onboarding: {
      studioName: profile.studioName.trim(),
      discipline: profile.discipline,
      services: profile.services,
      typicalClient: profile.typicalClient,
      tone: profile.tone,
      designation: profile.designation,
      designationOther: profile.designation === 'Other' ? profile.designationOther.trim() : '',
      fiverrUrl: profile.fiverrUrl.trim(),
      upworkUrl: profile.upworkUrl.trim(),
    },
    ...(completeOnboarding ? { onboarding_completed: true } : {}),
  }
}
