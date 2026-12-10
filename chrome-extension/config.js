// Where the Clarifi web app lives. The side panel embeds `${baseUrl}/extension`.
// Change it from the extension's Options page (e.g. to http://localhost:3000 while developing).
export const DEFAULT_BASE_URL = 'https://clarifi-briefready.vercel.app'

export async function getBaseUrl() {
  const { baseUrl } = await chrome.storage.sync.get({ baseUrl: DEFAULT_BASE_URL })
  return normalizeBaseUrl(baseUrl) || DEFAULT_BASE_URL
}

/** Returns the URL's origin (no trailing slash or path), or '' if it isn't http(s). */
export function normalizeBaseUrl(value) {
  try {
    const url = new URL(String(value).trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : ''
  } catch {
    return ''
  }
}
