(() => {
  function relayToPage(pairingCode, summary) {
    window.postMessage(
      {
        source: 'clarifi-extension',
        type: 'CLARIFI_MEETING_SUMMARY',
        pairingCode,
        summary,
      },
      window.location.origin,
    )
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== 'CLARIFI_MEETING_SUMMARY') return false
    relayToPage(message.pairingCode || '', message.summary)
    sendResponse({ ok: true })
    return false
  })

  function pullPending() {
    try {
      chrome.runtime.sendMessage({ type: 'CLARIFI_PULL_PENDING' }, (res) => {
        if (chrome.runtime.lastError || !res || !Array.isArray(res.items)) return
        for (const item of res.items) {
          relayToPage(item.pairingCode || '', item.summary)
        }
      })
    } catch {
      // ignore
    }
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return
    const data = event.data
    if (data && data.source === 'clarifi-app' && data.type === 'CLARIFI_APP_READY') {
      pullPending()
    }
  })

  pullPending()
})()
