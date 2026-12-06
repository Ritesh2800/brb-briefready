import { useEffect, useRef } from 'react'

/**
 * Smooth cursor-reactive background grid:
 * - Keeps an ultra-faint ambient grid across the minimal backdrop
 * - Reveals a soft, slightly brighter grid + subtle feathered glow in a radius around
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
    let active = false

    const applyVars = (x: number, y: number) => {
      const px = `${x.toFixed(1)}px`
      const py = `${y.toFixed(1)}px`
      spot.style.setProperty('--grid-x', px)
      spot.style.setProperty('--grid-y', py)
      glow.style.setProperty('--grid-x', px)
      glow.style.setProperty('--grid-y', py)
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
        spot.style.opacity = '1'
        glow.style.opacity = '1'
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
      reveal()
      if (!rafId) rafId = requestAnimationFrame(tick)
    }

    const onPointerLeave = () => {
      active = false
      spot.style.opacity = '0'
      glow.style.opacity = '0'
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', onPointerLeave)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('mouseleave', onPointerLeave)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Whisper-soft static ambient grid so the clean minimalist aesthetic holds at rest */}
      <div className="absolute inset-0 bg-glass-grid opacity-15 [mask-image:radial-gradient(ellipse_75%_65%_at_55%_25%,#000_20%,transparent_85%)]" />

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
