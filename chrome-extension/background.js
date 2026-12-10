// Clarifi extension service worker: adds the "Send to Clarifi" right-click item and hands the
// selected text to the side panel through chrome.storage.session.

const MENU_ID = 'send-to-clarifi'

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Send to Clarifi',
      contexts: ['selection'],
    })
  })
})

// Clicking the toolbar icon opens the panel too.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return

  // sidePanel.open() must run synchronously inside the click (user gesture), before any await.
  if (tab?.windowId !== undefined) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch((error) => console.warn('[clarifi] open panel:', error))
  }

  void queueSelection(info, tab)
})

/** Stores the selection for the side panel. Prefers the page's own text, which keeps line breaks. */
async function queueSelection(info, tab) {
  let text = info.selectionText
  if (tab?.id !== undefined) {
    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id, frameIds: [info.frameId ?? 0] },
        func: () => window.getSelection()?.toString() ?? '',
      })
      if (typeof result?.result === 'string' && result.result.trim()) text = result.result
    } catch {
      // chrome:// pages, the Web Store, PDFs etc. can't be scripted: keep selectionText.
    }
  }

  await chrome.storage.session.set({
    pendingSelection: {
      id: crypto.randomUUID(),
      text,
      pageTitle: tab?.title ?? '',
      pageUrl: tab?.url ?? info.pageUrl ?? '',
      at: Date.now(),
    },
  })
}
