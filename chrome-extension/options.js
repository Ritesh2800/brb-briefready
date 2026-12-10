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
  await chrome.storage.sync.set({ baseUrl })
  status.style.color = ''
  status.textContent = 'Saved. Open side panels reload automatically.'
})
