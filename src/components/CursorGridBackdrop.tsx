import { useEffect, useRef } from 'react'

/**
 * Smooth cursor-reactive background grid:
 * - Keeps the balancing background light independent from the grid
 * - Reveals a soft, low-contrast grid + subtle feathered glow only in a radius around
 *   the user's pointer via lerped CSS variables on RAF (0 React re-renders, 60fps smooth)
 */
export function CursorGridBackdrop() {
  const spotlightRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const spot = spotlightRef.current
    const glow = glowRef.current
    if (!spot || !glow) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let targetX = window.innerWidth * 0.5
    let targetY = window.innerHeight * 0.25
    let curX = targetX
    let curY = targetY
    let rafId = 0
    let scrollSettleTimer = 0
    let active = false
    const litEls = new Set<HTMLElement>()
    const SPOT_REACH = 260

    const applyGlassSpotlight = (x: number, y: number, shown: boolean) => {
      const candidates = document.querySelectorAll<HTMLElement>(
        '.lg3d-stage, .lg3d-tile, .lg3d-tile-accent',
      )
      if (!shown) {
        for (const el of litEls) {
          el.style.setProperty('--spot-a', '0')
        }
        litEls.clear()
        return
      }

      // Batched layout reads first, followed by localized non-inheriting CSS var writes
      const measured: { el: HTMLElement; rect: DOMRect }[] = []
      for (const el of candidates) {
        measured.push({ el, rect: el.getBoundingClientRect() })
      }

      const nextLit = new Set<HTMLElement>()
      for (const { el, rect } of measured) {
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          x >= rect.left - SPOT_REACH &&
          x <= rect.right + SPOT_REACH &&
          y >= rect.top - SPOT_REACH &&
          y <= rect.bottom + SPOT_REACH
        ) {
          el.style.setProperty('--spot-x', `${(x - rect.left).toFixed(1)}px`)
          el.style.setProperty('--spot-y', `${(y - rect.top).toFixed(1)}px`)
          el.style.setProperty('--spot-a', '1')
          nextLit.add(el)
        } else if (litEls.has(el)) {
          el.style.setProperty('--spot-a', '0')
        }
      }
      litEls.clear()
      for (const el of nextLit) litEls.add(el)
    }

    const applyVars = (x: number, y: number) => {
      const px = `${x.toFixed(1)}px`
      const py = `${y.toFixed(1)}px`
      spot.style.setProperty('--grid-x', px)
      spot.style.setProperty('--grid-y', py)
      glow.style.setProperty('--grid-x', px)
      glow.style.setProperty('--grid-y', py)
      applyGlassSpotlight(x, y, active)
    }

    applyVars(curX, curY)

    const tick = () => {
      rafId = 0
      const dx = targetX - curX
      const dy = targetY - curY
      if (reducedMotion || (Math.abs(dx) < 0.35 && Math.abs(dy) < 0.35)) {
        curX = targetX
        curY = targetY
        applyVars(curX, curY)
        return
      }
      curX += dx * 0.14
      curY += dy * 0.14
      applyVars(curX, curY)
      rafId = requestAnimationFrame(tick)
    }

    const reveal = () => {
      if (!active) {
        active = true
        // Keep the cursor-only grid deliberately quieter than the glass lighting.
        spot.style.opacity = '0.75'
        glow.style.opacity = '1'
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
      reveal()
      if (!rafId) rafId = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      // Updating every glass card's cursor highlight during a scroll can force
      // layout work alongside scrolling. Refresh once the scroll settles instead.
      if (!active) return
      window.clearTimeout(scrollSettleTimer)
      scrollSettleTimer = window.setTimeout(() => {
        if (!rafId) rafId = requestAnimationFrame(tick)
      }, 90)
    }

    const onPointerLeave = () => {
      active = false
      spot.style.opacity = '0'
      glow.style.opacity = '0'
      applyGlassSpotlight(curX, curY, false)
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('mouseleave', onPointerLeave)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', onScroll)
      document.documentElement.removeEventListener('mouseleave', onPointerLeave)
      applyGlassSpotlight(curX, curY, false)
      window.clearTimeout(scrollSettleTimer)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Light mode: compact dynamic blue gradients at the center and all four corners */}
      <div className="absolute inset-0 opacity-100 blur-2xl dark:hidden">
        {/* Center dynamic blue hourglass orbs */}
        <div
          className="clarifi-backdrop-blob clarifi-blob-center-top absolute top-[33%] left-[50%] h-[250px] w-[300px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(96, 165, 250, 0.2) 0%, rgba(186, 230, 253, 0.13) 48%, transparent 74%)',
          }}
        />
        <div
          className="clarifi-backdrop-blob clarifi-blob-center-core absolute top-[49%] left-[50%] h-[150px] w-[150px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(circle at center, rgba(59, 130, 246, 0.16) 0%, transparent 70%)',
          }}
        />
        <div
          className="clarifi-backdrop-blob clarifi-blob-center-bottom absolute top-[65%] left-[50%] h-[230px] w-[260px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.2) 0%, rgba(147, 197, 253, 0.12) 50%, transparent 76%)',
          }}
        />

        {/* Top-Left corner dynamic blue gradient pair */}
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-tl absolute -top-10 -left-10 h-[230px] w-[270px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(96, 165, 250, 0.21) 0%, rgba(186, 230, 253, 0.13) 46%, transparent 72%)',
          }}
        />
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-tl-core absolute top-4 left-4 h-[140px] w-[150px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(circle at center, rgba(59, 130, 246, 0.16) 0%, rgba(147, 197, 253, 0.08) 50%, transparent 72%)',
          }}
        />

        {/* Top-Right corner dynamic blue gradient pair */}
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-tr absolute -top-10 -right-10 h-[230px] w-[270px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.21) 0%, rgba(147, 197, 253, 0.12) 46%, transparent 72%)',
          }}
        />
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-tr-core absolute top-4 right-4 h-[140px] w-[150px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(circle at center, rgba(59, 130, 246, 0.16) 0%, rgba(186, 230, 253, 0.08) 50%, transparent 72%)',
          }}
        />

        {/* Bottom-Left corner dynamic blue gradient pair */}
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-bl absolute -bottom-10 -left-10 h-[230px] w-[270px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.21) 0%, rgba(147, 197, 253, 0.12) 46%, transparent 72%)',
          }}
        />
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-bl-core absolute bottom-4 left-4 h-[140px] w-[150px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(circle at center, rgba(59, 130, 246, 0.16) 0%, rgba(186, 230, 253, 0.08) 50%, transparent 72%)',
          }}
        />

        {/* Bottom-Right corner dynamic blue gradient pair */}
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-br absolute -right-10 -bottom-10 h-[230px] w-[270px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(96, 165, 250, 0.21) 0%, rgba(186, 230, 253, 0.13) 46%, transparent 72%)',
          }}
        />
        <div
          className="clarifi-backdrop-blob clarifi-blob-corner-br-core absolute right-4 bottom-4 h-[140px] w-[150px] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(circle at center, rgba(59, 130, 246, 0.16) 0%, rgba(147, 197, 253, 0.08) 50%, transparent 72%)',
          }}
        />
      </div>
      <div
        className="absolute inset-0 opacity-0 blur-3xl dark:opacity-100"
        style={{
          background: [
            // Deep centered midnight-sapphire hourglass aura
            'radial-gradient(ellipse 320px 260px at 50% 33%, rgba(37, 99, 235, 0.24) 0%, rgba(30, 64, 175, 0.12) 50%, transparent 78%)',
            'radial-gradient(ellipse 140px 150px at 50% 49%, rgba(15, 29, 72, 0.3) 0%, transparent 72%)',
            'radial-gradient(ellipse 280px 240px at 50% 65%, rgba(29, 78, 216, 0.26) 0%, rgba(59, 130, 246, 0.11) 52%, transparent 80%)',
            // Subtle dark graphite-slate wing light so side sections stay smoky translucent glass instead of flat #000
            'radial-gradient(ellipse 360px 300px at 14% 26%, rgba(51, 65, 85, 0.28) 0%, rgba(30, 41, 59, 0.13) 54%, transparent 80%)',
            'radial-gradient(ellipse 320px 280px at 22% 76%, rgba(39, 49, 66, 0.25) 0%, transparent 78%)',
            'radial-gradient(ellipse 360px 300px at 86% 24%, rgba(51, 65, 85, 0.26) 0%, rgba(30, 41, 59, 0.12) 54%, transparent 80%)',
            'radial-gradient(ellipse 320px 280px at 80% 74%, rgba(39, 49, 66, 0.25) 0%, transparent 78%)',
          ].join(', '),
        }}
      />

      {/* Subtle feathered ambient brightness tint following cursor (no harsh white flash) */}
      <div
        ref={glowRef}
        className="absolute inset-0 opacity-0 transition-opacity duration-500 ease-out"
        style={{
          background:
            'radial-gradient(200px circle at var(--grid-x, 50%) var(--grid-y, 25%), var(--br-cursor-glow), transparent 68%)',
        }}
      />

      {/* Crisp grid layer revealed lightly around the cursor radius */}
      <div
        ref={spotlightRef}
        className="bg-glass-grid-spotlight absolute inset-0 opacity-0 transition-opacity duration-500 ease-out"
        style={{
          WebkitMaskImage:
            'radial-gradient(200px circle at var(--grid-x, 50%) var(--grid-y, 25%), rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.24) 45%, transparent 100%)',
          maskImage:
            'radial-gradient(200px circle at var(--grid-x, 50%) var(--grid-y, 25%), rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.24) 45%, transparent 100%)',
        }}
      />
    </div>
  )
}
