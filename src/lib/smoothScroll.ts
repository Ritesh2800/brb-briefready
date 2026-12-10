/**
 * Zero-layout-thrash fluid wheel scroller for the main document viewport.
 * - Lets native Precision Touchpad / pixel-smooth gestures run untouched on the compositor thread
 * - Applies a calm, continuous ease for notched mouse wheels
 * - Leaves inner scrollable panels (sidebars, Kanban columns, modals, textareas) untouched
 */
export function attachFluidScroll(): () => void {
  if (typeof window === 'undefined') return () => {}
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}

  let currentY = window.scrollY
  let targetY = window.scrollY
  let maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  let rafId = 0
  let lastTime = 0
  let driving = false

  const refreshMax = () => {
    maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  }

  const clampY = (y: number) => (y < 0 ? 0 : y > maxY ? maxY : y)

  const hasConsumableScrollParent = (start: EventTarget | null, deltaY: number): boolean => {
    let el = start instanceof Element ? start : null
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.tagName === 'TEXTAREA') return true
      // Fast bailout: skip getComputedStyle unless the element actually overflows vertically
      if (el.scrollHeight > el.clientHeight + 2) {
        const overflowY = getComputedStyle(el).overflowY
        if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
          const atTop = el.scrollTop <= 0
          const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
          if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
            return true
          }
          if (el.closest('[role="dialog"], [data-glass-popup]')) {
            return true
          }
        }
      }
      el = el.parentElement
    }
    return false
  }

  const step = (now: number) => {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 1 / 20) : 1 / 60
    lastTime = now

    // A slightly longer settle keeps consecutive wheel steps feeling connected
    // instead of stopping between notches.
    const factor = 1 - Math.exp(-dt * 13)
    currentY += (targetY - currentY) * factor

    if (Math.abs(targetY - currentY) < 0.35) {
      currentY = targetY
      window.scrollTo({ top: currentY, behavior: 'instant' })
      rafId = 0
      driving = false
      lastTime = 0
      return
    }

    window.scrollTo({ top: currentY, behavior: 'instant' })
    rafId = requestAnimationFrame(step)
  }

  const onWheel = (ev: WheelEvent) => {
    if (ev.ctrlKey || ev.metaKey || ev.defaultPrevented || Math.abs(ev.deltaY) < 0.5) return

    // Let native Precision Touchpads / pixel-smooth gestures run at native 120Hz compositor speed
    const isTrackpadStream =
      ev.deltaMode === 0 && (Math.abs(ev.deltaY) < 32 || !Number.isInteger(ev.deltaY))
    if (isTrackpadStream) return

    if (hasConsumableScrollParent(ev.target, ev.deltaY)) return

    ev.preventDefault()

    const pixelDelta =
      ev.deltaMode === 1
        ? ev.deltaY * 32
        : ev.deltaMode === 2
          ? ev.deltaY * window.innerHeight
          : ev.deltaY

    if (!driving) {
      refreshMax()
      currentY = window.scrollY
      targetY = window.scrollY
    }

    targetY = clampY(targetY + pixelDelta)
    if (!rafId) {
      driving = true
      lastTime = 0
      rafId = requestAnimationFrame(step)
    }
  }

  const onNativeScroll = () => {
    if (!driving) {
      currentY = window.scrollY
      targetY = window.scrollY
    }
  }

  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('scroll', onNativeScroll, { passive: true })
  window.addEventListener('resize', refreshMax, { passive: true })

  return () => {
    if (rafId) cancelAnimationFrame(rafId)
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('scroll', onNativeScroll)
    window.removeEventListener('resize', refreshMax)
  }
}
