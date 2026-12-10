import { getBaseUrl, normalizeBaseUrl } from './config.js'

const input = document.getElementById('base-url')
const status = document.getElementById('status')

input.value = await getBaseUrl()

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    input.value = button.dataset.preset
  })
}

document.getElementById('save').addEventListener('click', async () => {
  const baseUrl = normalizeBaseUrl(input.value)
  if (!baseUrl) {
    status.style.color = '#dc2626'
    status.textContent = 'Enter a full http(s) URL, e.g. https://clarifi-briefready.vercel.app'
    return
  }
  input.value = baseUrl
  // The panel shares your Clarifi login only for sites the extension has access to. The live site
  // and localhost:3000 are granted at install; any other URL asks once.
  const origins = [`${baseUrl}/*`]
  const granted = (await chrome.permissions.contains({ origins })) || (await chrome.permissions.request({ origins }))
  if (!granted) {
    status.style.color = '#dc2626'
    status.textContent = 'Clarifi needs access to that site to use your login there. Not saved.'
    return
  }
  await chrome.storage.sync.set({ baseUrl })
  status.style.color = ''
  status.textContent = 'Saved. Open side panels reload automatically.'
})
