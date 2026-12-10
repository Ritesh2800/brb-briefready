(() => {
  const FLUSH_INTERVAL_MS = 120000
  const BADGE_ATTR = 'data-clarifi-meet-badge'
  const MIN_SPEAKER_LEN = 1
  const MAX_SPEAKER_LEN = 48

  const entriesByKey = new Map()
  const orderedKeys = []
  let badgeCountEl = null
  let badgeStatusEl = null
  let callEndedSent = false
  let captionsAttempted = false

  function isOwnUi(node) {
    if (!node) return false
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement
    return Boolean(el && el.closest(`[${BADGE_ATTR}="true"]`))
  }

  function injectBadge() {
    if (document.querySelector(`[${BADGE_ATTR}="true"]`)) return
    const host = document.createElement('div')
    host.setAttribute(BADGE_ATTR, 'true')
    host.style.cssText = [
      'position:fixed',
      'left:16px',
      'bottom:84px',
      'z-index:2147483647',
      'max-width:300px',
      'padding:10px 12px',
      'border-radius:16px',
      'background:rgba(15,23,42,0.84)',
      'backdrop-filter:blur(14px)',
      '-webkit-backdrop-filter:blur(14px)',
      'border:1px solid rgba(255,255,255,0.16)',
      'box-shadow:0 12px 32px rgba(0,0,0,0.28)',
      'color:#f8fafc',
      'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
      'font-size:12px',
      'line-height:1.4',
    ].join(';')

    const topRow = document.createElement('div')
    topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;'

    const left = document.createElement('div')
    left.style.cssText = 'display:flex;align-items:center;gap:7px;font-weight:600;'

    const dot = document.createElement('span')
    dot.style.cssText =
      'width:8px;height:8px;border-radius:999px;background:#34d399;box-shadow:0 0 8px #34d399;flex-shrink:0;'

    const title = document.createElement('span')
    title.textContent = 'Clarifi is listening'

    left.appendChild(dot)
    left.appendChild(title)

    const flushBtn = document.createElement('button')
    flushBtn.type = 'button'
    flushBtn.textContent = 'Send now'
    flushBtn.style.cssText =
      'border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.12);color:#fff;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:600;cursor:pointer;'
    flushBtn.addEventListener('click', () => {
      flushTranscript('interval')
    })

    topRow.appendChild(left)
    topRow.appendChild(flushBtn)

    badgeCountEl = document.createElement('div')
    badgeCountEl.style.cssText = 'margin-top:4px;font-size:11px;color:#cbd5e1;'
    badgeCountEl.textContent = '0 caption lines queued · ~2 min sync'

    badgeStatusEl = document.createElement('div')
    badgeStatusEl.style.cssText = 'margin-top:4px;font-size:10px;color:#94a3b8;'
    badgeStatusEl.textContent = 'Notice: Inform participants before transcribing.'

    host.appendChild(topRow)
    host.appendChild(badgeCountEl)
    host.appendChild(badgeStatusEl)
    document.body.appendChild(host)
  }

  function updateBadge() {
    if (!badgeCountEl) return
    let pending = 0
    for (const key of orderedKeys) {
      const entry = entriesByKey.get(key)
      if (entry && entry.text && entry.text !== entry.sentText) pending += 1
    }
    badgeCountEl.textContent = `${pending} new caption line${pending === 1 ? '' : 's'} queued · ~2 min sync`
  }

  function tryEnableCaptions() {
    if (captionsAttempted) return
    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'))
    const captionBtn = buttons.find((btn) => {
      if (isOwnUi(btn)) return false
      const label = [
        btn.getAttribute('aria-label') || '',
        btn.getAttribute('data-tooltip') || '',
        btn.getAttribute('title') || '',
        btn.textContent || '',
      ]
        .join(' ')
        .trim()
      return /\bturn on captions\b|\bshow captions\b/i.test(label)
    })

    if (captionBtn) {
      const pressed = captionBtn.getAttribute('aria-pressed')
      if (pressed !== 'true') {
        captionBtn.click()
      }
      captionsAttempted = true
      return
    }

    const toggleBtn = buttons.find((btn) => {
      if (isOwnUi(btn)) return false
      const label = (btn.getAttribute('aria-label') || '').toLowerCase()
      return label.includes('captions') && btn.getAttribute('aria-pressed') === 'false'
    })
    if (toggleBtn) {
      toggleBtn.click()
      captionsAttempted = true
    }
  }

  function isVisible(el) {
    if (!el || !(el instanceof HTMLElement)) return false
    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false
    }
    const rect = el.getBoundingClientRect()
    return rect.width > 20 && rect.height > 10
  }

  function isChromeOrControl(el) {
    return Boolean(
      el.closest(
        `[${BADGE_ATTR}="true"], button, [role="button"], [role="menu"], [role="tooltip"], [role="dialog"], nav, header, input, textarea, select, svg`,
      ),
    )
  }

  function collectLeafTexts(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const text = (node.nodeValue || '').replace(/\s+/g, ' ').trim()
        if (!text) return NodeFilter.FILTER_REJECT
        const parent = node.parentElement
        if (!parent || isChromeOrControl(parent)) return NodeFilter.FILTER_REJECT
        if (parent.closest('[aria-hidden="true"]')) return NodeFilter.FILTER_REJECT
        const style = window.getComputedStyle(parent)
        if (style.display === 'none' || style.visibility === 'hidden') {
          return NodeFilter.FILTER_REJECT
        }
        return NodeFilter.FILTER_ACCEPT
      },
    })

    const parts = []
    let current = walker.nextNode()
    while (current) {
      const val = (current.nodeValue || '').replace(/\s+/g, ' ').trim()
      if (val) parts.push({ node: current, parent: current.parentElement, text: val })
      current = walker.nextNode()
    }
    return parts
  }

  function looksLikeCaptionLiveRegion(el) {
    if (!el || !(el instanceof HTMLElement)) return false
    if (isOwnUi(el) || isChromeOrControl(el) || !isVisible(el)) return false
    const role = (el.getAttribute('role') || '').toLowerCase()
    const ariaLive = (el.getAttribute('aria-live') || '').toLowerCase()
    const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase()

    if (ariaLabel.includes('caption') || ariaLabel.includes('subtitle')) return true
    if (el.hasAttribute('data-clarifi-caption-region')) return true
    if (ariaLive === 'polite' || ariaLive === 'assertive' || role === 'region' || role === 'log') {
      // Exclude Meet toast/alert banners by checking placement in lower/mid stage or multi-node structure
      const rect = el.getBoundingClientRect()
      return rect.height >= 24 && rect.width >= 160
    }
    return false
  }

  function findLiveCaptionRegions() {
    const candidates = Array.from(
      document.querySelectorAll('[aria-live], [role="region"], [role="log"], [data-clarifi-caption-region]'),
    )
    return candidates.filter(looksLikeCaptionLiveRegion)
  }

  function extractRowSpeakerAndText(rowEl) {
    const explicitSpeaker = rowEl.querySelector('[data-speaker]')
    const explicitText = rowEl.querySelector('[data-caption-text]')
    if (explicitSpeaker && explicitText) {
      const speaker = (explicitSpeaker.textContent || '').replace(/\s+/g, ' ').trim()
      const text = (explicitText.textContent || '').replace(/\s+/g, ' ').trim()
      if (text) return { speaker: speaker || 'Speaker', text }
    }

    const leaves = collectLeafTexts(rowEl)
    if (leaves.length === 0) return null

    if (leaves.length === 1) {
      const single = leaves[0].text
      const colonMatch = single.match(/^([^:]{2,40}):\s+(.+)$/)
      if (colonMatch) {
        return { speaker: colonMatch[1].trim(), text: colonMatch[2].trim() }
      }
      return { speaker: 'Speaker', text: single }
    }

    const first = leaves[0].text
    const rest = leaves
      .slice(1)
      .map((l) => l.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (
      first.length >= MIN_SPEAKER_LEN &&
      first.length <= MAX_SPEAKER_LEN &&
      rest.length > 0 &&
      !/[.!?]$/.test(first)
    ) {
      return { speaker: first, text: rest }
    }

    return {
      speaker: 'Speaker',
      text: leaves.map((l) => l.text).join(' ').replace(/\s+/g, ' ').trim(),
    }
  }

  const nodeIds = new WeakMap()
  let nextNodeId = 1

  function getRowKey(rowEl, speaker) {
    if (!nodeIds.has(rowEl)) {
      nodeIds.set(rowEl, `row-${nextNodeId++}`)
    }
    return `${nodeIds.get(rowEl)}::${speaker}`
  }

  function recordUtterance(rowEl, speaker, text) {
    const cleanText = text.replace(/\s+/g, ' ').trim()
    if (!cleanText || cleanText.length < 2) return
    if (/^(turn (on|off) captions|you left the meeting|present now)$/i.test(cleanText)) return

    const key = getRowKey(rowEl, speaker)
    const existing = entriesByKey.get(key)
    if (existing) {
      existing.text = cleanText
    } else {
      entriesByKey.set(key, { speaker, text: cleanText, sentText: '' })
      orderedKeys.push(key)
    }
    updateBadge()
  }

  function inspectRegion(regionEl) {
    // Inspect direct/nested child rows within the live region without assuming class names
    const childBlocks = Array.from(regionEl.children).filter(
      (child) => child instanceof HTMLElement && !isChromeOrControl(child) && isVisible(child),
    )

    if (childBlocks.length === 0) {
      const parsed = extractRowSpeakerAndText(regionEl)
      if (parsed) recordUtterance(regionEl, parsed.speaker, parsed.text)
      return
    }

    for (const block of childBlocks) {
      // If a block wraps multiple speaker rows, descend one level when children each have 2+ text leaves
      const nested = Array.from(block.children).filter(
        (c) => c instanceof HTMLElement && !isChromeOrControl(c) && collectLeafTexts(c).length >= 2,
      )
      if (nested.length >= 2) {
        for (const row of nested) {
          const parsed = extractRowSpeakerAndText(row)
          if (parsed) recordUtterance(row, parsed.speaker, parsed.text)
        }
      } else {
        const parsed = extractRowSpeakerAndText(block)
        if (parsed) recordUtterance(block, parsed.speaker, parsed.text)
      }
    }
  }

  function scanCaptionsFromMutations(mutations) {
    const regions = new Set(findLiveCaptionRegions())

    for (const mutation of mutations) {
      if (isOwnUi(mutation.target)) continue
      const targetEl =
        mutation.target.nodeType === Node.ELEMENT_NODE
          ? mutation.target
          : mutation.target.parentElement
      if (!targetEl || isChromeOrControl(targetEl)) continue

      const matchingRegion = targetEl.closest(
        '[aria-live], [role="region"], [role="log"], [data-clarifi-caption-region]',
      )
      if (matchingRegion && looksLikeCaptionLiveRegion(matchingRegion)) {
        regions.add(matchingRegion)
      }
    }

    for (const region of regions) {
      inspectRegion(region)
    }

    // Check if Meet transitioned to a post-call screen
    if (!callEndedSent && document.body) {
      const bodyText = document.body.innerText || ''
      if (/\byou left the meeting\b|\bthe call has ended\b/i.test(bodyText)) {
        callEndedSent = true
        flushTranscript('call-end')
      }
    }
  }

  function collectUnsentTranscript() {
    const batch = []
    for (const key of orderedKeys) {
      const entry = entriesByKey.get(key)
      if (!entry || !entry.text || entry.text === entry.sentText) continue
      batch.push({ speaker: entry.speaker, text: entry.text })
      entry.sentText = entry.text
    }
    return batch
  }

  function flushTranscript(source) {
    const transcript = collectUnsentTranscript()
    updateBadge()
    if (transcript.length === 0) return

    try {
      chrome.runtime.sendMessage(
        {
          type: 'CLARIFI_FLUSH_TRANSCRIPT',
          source,
          transcript,
        },
        (res) => {
          if (chrome.runtime.lastError) {
            if (badgeStatusEl) {
              badgeStatusEl.textContent = 'Extension paused; open Clarifi to sync.'
            }
            return
          }
          if (res && res.ok && badgeStatusEl) {
            const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            badgeStatusEl.textContent = `Last summary sent at ${time} (${source}).`
          }
        },
      )
    } catch {
      // ignore if extension context invalidated
    }
  }

  function init() {
    injectBadge()
    tryEnableCaptions()
    window.setTimeout(tryEnableCaptions, 2500)
    window.setTimeout(tryEnableCaptions, 6000)

    const observer = new MutationObserver((mutations) => {
      scanCaptionsFromMutations(mutations)
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    // Initial inspection in case captions already exist
    for (const region of findLiveCaptionRegions()) {
      inspectRegion(region)
    }

    window.setInterval(() => {
      flushTranscript('interval')
    }, FLUSH_INTERVAL_MS)

    const onCallEnd = () => {
      if (callEndedSent) return
      callEndedSent = true
      flushTranscript('call-end')
    }

    window.addEventListener('pagehide', onCallEnd)
    window.addEventListener('beforeunload', onCallEnd)

    // Also flush immediately if user clicks Meet's Leave call button
    document.addEventListener(
      'click',
      (ev) => {
        const target = ev.target instanceof Element ? ev.target.closest('button, [role="button"]') : null
        if (!target || isOwnUi(target)) return
        const label = (target.getAttribute('aria-label') || target.textContent || '').toLowerCase()
        if (label.includes('leave call') || label.includes('end call')) {
          onCallEnd()
        }
      },
      true,
    )
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true })
  } else {
    init()
  }
})()
