// Professional identity collected during onboarding: designation and marketplace profile links.
// Shared by the onboarding UI and PATCH /api/profile, so both sides validate the same way.

export const DESIGNATIONS = [
  'Freelancer',
  'Software Developer',
  'Web Developer',
  'UI/UX Designer',
  'Graphic Designer',
  'Content Writer',
  'Digital Marketer',
  'Video Editor',
  'Project Manager',
  'Business Owner / Founder',
  'Student',
  'Other',
] as const

export type Designation = (typeof DESIGNATIONS)[number]

export const DESIGNATION_OTHER_MAX = 80
export const PROFILE_URL_MAX = 300

export function isDesignation(value: unknown): value is Designation {
  return typeof value === 'string' && (DESIGNATIONS as readonly string[]).includes(value)
}

export type ProfileLinkKind = 'fiverr' | 'upwork'

const RULES: Record<ProfileLinkKind, { hosts: string[]; path: RegExp; example: string }> = {
  // fiverr.com/<username>
  fiverr: {
    hosts: ['fiverr.com', 'www.fiverr.com'],
    path: /^\/[A-Za-z0-9_.-]{2,60}\/?$/,
    example: 'https://www.fiverr.com/username',
  },
  // upwork.com/freelancers/<id or username> (and the older /fl/<username>)
  upwork: {
    hosts: ['upwork.com', 'www.upwork.com'],
    path: /^\/(?:freelancers|fl)\/~?[A-Za-z0-9_.-]{2,80}\/?$/,
    example: 'https://www.upwork.com/freelancers/username',
  },
}

/**
 * Checks a Fiverr / Upwork profile link. Empty input is allowed (the fields are optional) and
 * becomes ''. A link without a scheme gets https://. Returns the normalized https URL, or an
 * error message for the user.
 */
export function checkProfileUrl(
  kind: ProfileLinkKind,
  input: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
  const rule = RULES[kind]
  const label = kind === 'fiverr' ? 'Fiverr' : 'Upwork'
  if (input === undefined || input === null) return { ok: true, value: '' }
  if (typeof input !== 'string') return { ok: false, error: `Enter a valid ${label} profile URL.` }
  const raw = input.trim()
  if (!raw) return { ok: true, value: '' }
  if (raw.length > PROFILE_URL_MAX) return { ok: false, error: 'That link is too long.' }

  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { ok: false, error: `Enter a valid URL, like ${rule.example}` }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, error: `Enter a valid URL, like ${rule.example}` }
  }
  if (url.username || url.password || url.port || !rule.hosts.includes(url.hostname.toLowerCase())) {
    return { ok: false, error: `This must be ${kind === 'upwork' ? 'an' : 'a'} ${label} link, like ${rule.example}` }
  }
  if (!rule.path.test(url.pathname)) {
    return { ok: false, error: `Use your ${label} profile link, like ${rule.example}` }
  }
  return { ok: true, value: `https://www.${rule.hosts[0]}${url.pathname.replace(/\/$/, '')}` }
}
