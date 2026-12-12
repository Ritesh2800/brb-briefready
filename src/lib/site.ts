/**
 * Canonical public URL of Clarifi, used for metadata, robots.txt, the sitemap and the
 * OpenRouter referer. Set NEXT_PUBLIC_SITE_URL to override it (e.g. for a staging domain).
 *
 * Links that must point at whichever host served the request (auth redirects, client form
 * links) keep using the request origin instead, so previews and localhost still work.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://clarifi.cv').replace(/\/+$/, '')

export const SITE_NAME = 'Clarifi'
export const SITE_TITLE = 'Clarifi — Turn messy client requests into crystal-clear project briefs'
export const SITE_DESCRIPTION = 'Turn unclear client requests into clear project briefs.'

/** Base Open Graph tags. A page that sets `openGraph` replaces the layout's, so spread this in. */
export const BASE_OPEN_GRAPH = {
  type: 'website',
  siteName: SITE_NAME,
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
} as const
