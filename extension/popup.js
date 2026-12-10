const form = document.getElementById('settings-form')
const pairingInput = document.getElementById('pairing-code')
const urlInput = document.getElementById('summarize-url')
const statusEl = document.getElementById('status')
const lastSyncEl = document.getElementById('last-sync')

chrome.storage.local.get(['pairingCode', 'summarizeUrl', 'lastSummaryStatus'], (data) => {
  if (data.pairingCode) pairingInput.value = data.pairingCode
  if (data.summarizeUrl) urlInput.value = data.summarizeUrl
  if (data.lastSummaryStatus) {
    lastSyncEl.textContent = `Last sync: ${data.lastSummaryStatus}`
  }
})

form.addEventListener('submit', (e) => {
  e.preventDefault()
  const pairingCode = pairingInput.value.trim()
  const summarizeUrl = urlInput.value.trim()

  chrome.storage.local.set({ pairingCode, summarizeUrl }, () => {
    statusEl.textContent = summarizeUrl
      ? 'Saved! Using custom SUMMARIZE_URL.'
      : 'Saved! Using built-in mock summarizer.'
    window.setTimeout(() => {
      statusEl.textContent = ''
    }, 2500)
  })
})
