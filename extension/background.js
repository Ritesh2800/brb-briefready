// Clarifi for Google Meet · service worker
// Relays messages between the BriefReady tab (site.js) and the Meet tab (meet.js).
// Remembers whether Clarifi started a session, so Meet only captures when the freelancer asked for it.

const SITE_PATTERNS = ['http://localhost/*', 'http://127.0.0.1/*']
const MEET_PATTERNS = ['https://meet.google.com/*']

async function sendToTabs(patterns, message) {
  const tabs = await chrome.tabs.query({ url: patterns })
  tabs.forEach((tab) => {
    if (tab.id != null) chrome.tabs.sendMessage(tab.id, message).catch(() => {})
  })
}

async function getState() {
  const { session } = await chrome.storage.session.get('session')
  return session ?? { active: false }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return

  if (msg.to === 'bg' && msg.type === 'get-state') {
    getState().then(sendResponse)
    return true
  }

  if (msg.to === 'meet') {
    if (msg.type === 'start') {
      chrome.storage.session.set({
        session: {
          active: true,
          projectTitle: msg.projectTitle,
          clientName: msg.clientName,
          freelancerName: msg.freelancerName,
        },
      })
    }
    if (msg.type === 'stop') chrome.storage.session.set({ session: { active: false } })
    sendToTabs(MEET_PATTERNS, msg)
  }

  if (msg.to === 'site') {
    if (msg.type === 'meeting-ended') chrome.storage.session.set({ session: { active: false } })
    sendToTabs(SITE_PATTERNS, msg)
  }
})
