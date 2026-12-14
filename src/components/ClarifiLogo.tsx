import { motion, useSpring } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'

interface ClarifiHexagonProps {
  size?: number
  bounceUp?: boolean
  expressionKey?: number
  className?: string
}

/**
 * 3D glossy aqua-mint rounded hexagon mascot for Clarifi:
 * - Persistent single instance so gradient fills never flash grey during size transitions
 * - Eyes smoothly track the user's pointer across the viewport
 * - Plays a cheerful wink + smile expression with bouncy spring motion when `expressionKey` ticks
 */
export function ClarifiHexagon({
  size = 36,
  bounceUp = false,
  expressionKey = 0,
  className = '',
}: ClarifiHexagonProps) {
  const uid = useId().replace(/:/g, '')
  const rootRef = useRef<HTMLDivElement>(null)
  const [expressing, setExpressing] = useState(false)
  const [blinking, setBlinking] = useState(false)

  const eyeX = useSpring(0, { stiffness: 280, damping: 24, mass: 0.45 })
  const eyeY = useSpring(0, { stiffness: 280, damping: 24, mass: 0.45 })

  // Track cursor across the viewport so eyes gaze toward the pointer
  useEffect(() => {
    let rafId = 0
    let latestX = 0
    let latestY = 0
    let pending = false

    const updateGaze = () => {
      pending = false
      const el = rootRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = latestX - cx
      const dy = latestY - cy
      const dist = Math.hypot(dx, dy)
      if (dist < 1) {
        eyeX.set(0)
        eyeY.set(0)
        return
      }
      const norm = Math.min(1, dist / 240)
      const angle = Math.atan2(dy, dx)
      eyeX.set(Math.cos(angle) * 2.5 * norm)
      eyeY.set(Math.sin(angle) * 2.1 * norm)
    }

    const onPointerMove = (e: PointerEvent) => {
      latestX = e.clientX
      latestY = e.clientY
      if (!pending) {
        pending = true
        rafId = requestAnimationFrame(updateGaze)
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [eyeX, eyeY])

  // Trigger joyful wink / expression on scroll or click (non-blocking timer avoids lint & cascades)
  useEffect(() => {
    if (expressionKey === 0) return
    const enter = window.setTimeout(() => setExpressing(true), 0)
    const leave = window.setTimeout(() => setExpressing(false), 760)
    return () => {
      window.clearTimeout(enter)
      window.clearTimeout(leave)
    }
  }, [expressionKey])

  // Subtle natural blink every ~4.6s
  useEffect(() => {
    const interval = window.setInterval(() => {
      setBlinking(true)
      window.setTimeout(() => setBlinking(false), 130)
    }, 4600)
    return () => window.clearInterval(interval)
  }, [])

  const gradId = `clarifi-hex-${uid}`
  const specId = `clarifi-spec-${uid}`
  const rimId = `clarifi-rim-${uid}`

  return (
    <motion.div
      ref={rootRef}
      initial={false}
      animate={{
        width: size,
        height: size,
        y: bounceUp ? [0, -10, 2, -3, 0] : [0, -4, 1, 0],
        rotate: expressing ? [0, -12, 8, -3, 0] : 0,
      }}
      transition={{
        width: { type: 'spring', stiffness: 320, damping: 20, bounce: 0.42 },
        height: { type: 'spring', stiffness: 320, damping: 20, bounce: 0.42 },
        y: { duration: 0.56, ease: [0.22, 1, 0.36, 1] },
        rotate: { duration: 0.58, ease: [0.22, 1, 0.36, 1] },
      }}
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
    >
      <svg
        viewBox="0 0 100 94"
        width="100%"
        height="100%"
        aria-hidden
        className="block overflow-visible drop-shadow-[0_3px_8px_rgba(3,105,161,0.28)]"
      >
        <defs>
          {/* 3D Mint-Cream -> Cyan -> Deep Sapphire shading matching uploaded hexagon */}
          <radialGradient id={gradId} cx="30%" cy="24%" r="82%" fx="28%" fy="20%">
            <stop offset="0%" stopColor="#e8fdee" />
            <stop offset="28%" stopColor="#8ce6dd" />
            <stop offset="62%" stopColor="#1ca8d8" />
            <stop offset="100%" stopColor="#0452a3" />
          </radialGradient>

          {/* Soft glossy inner highlight */}
          <linearGradient id={specId} x1="18%" y1="6%" x2="65%" y2="62%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.68" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          {/* Lower-right Aqua Rim Bounce Light */}
          <linearGradient id={rimId} x1="35%" y1="45%" x2="92%" y2="85%">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.52" />
          </linearGradient>
        </defs>

        {/* Pillowy rounded flat-top hexagon silhouette */}
        <path
          d="M 33 8 L 67 8 Q 76 8 81 16 L 94 39 Q 99 47 94 55 L 81 78 Q 76 86 67 86 L 33 86 Q 24 86 19 78 L 6 55 Q 1 47 6 39 L 19 16 Q 24 8 33 8 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M 33 8 L 67 8 Q 76 8 81 16 L 94 39 Q 99 47 94 55 L 81 78 Q 76 86 67 86 L 33 86 Q 24 86 19 78 L 6 55 Q 1 47 6 39 L 19 16 Q 24 8 33 8 Z"
          fill={`url(#${specId})`}
        />
        <path
          d="M 33 8 L 67 8 Q 76 8 81 16 L 94 39 Q 99 47 94 55 L 81 78 Q 76 86 67 86 L 33 86 Q 24 86 19 78 L 6 55 Q 1 47 6 39 L 19 16 Q 24 8 33 8 Z"
          fill={`url(#${rimId})`}
        />

        {/* Cursor-tracking Face Group */}
        <motion.g style={{ x: eyeX, y: eyeY }}>
          {/* Left eye */}
          {blinking ? (
            <line
              x1="34"
              y1="47"
              x2="43"
              y2="47"
              stroke="#072c61"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          ) : (
            <circle cx="38.5" cy="46.5" r="4.8" fill="#072c61" />
          )}

          {/* Right eye: playful happy wink during scroll expression */}
          {expressing ? (
            <path
              d="M 56.5 47.5 Q 61.5 41.5 66.5 47.5"
              fill="none"
              stroke="#072c61"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          ) : blinking ? (
            <line
              x1="57"
              y1="47"
              x2="66"
              y2="47"
              stroke="#072c61"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          ) : (
            <circle cx="61.5" cy="46.5" r="4.8" fill="#072c61" />
          )}

          {/* Soft joyful cheek highlights during expression */}
          {expressing && (
            <>
              <circle cx="30" cy="54.5" r="3.4" fill="#cffafe" fillOpacity="0.65" />
              <circle cx="70" cy="54.5" r="3.4" fill="#cffafe" fillOpacity="0.65" />
            </>
          )}

          {/* Smile */}
          <path
            d={expressing ? 'M 43 52.5 Q 50 61 57 52.5' : 'M 44 53 Q 50 58.5 56 53'}
            fill="none"
            stroke="#072c61"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </motion.g>
      </svg>
    </motion.div>
  )
}

interface ClarifiBrandProps {
  scrolled: boolean
  expressionKey: number
  mascotDetached?: boolean
  onClick: () => void
}

/**
 * Pill-free floating `clarifi` brand mark:
 * - At top: large bold navy-to-aqua `clarifi` text with proportional Hexagon perched over the `i`
 * - On scroll: text retracts smoothly with zero grey crossfade while the single persistent
 *   Hexagon bounces up cleanly to 36px with a cheerful wink expression
 * - During first-time / demo tutorial: the Hexagon detaches out of the `i` dot to guide the user
 */
export function ClarifiBrand({
  scrolled,
  expressionKey,
  mascotDetached = false,
  onClick,
}: ClarifiBrandProps) {
  return (
    <motion.button
      type="button"
      aria-label={scrolled ? 'Clarifi Home — Scroll to top' : 'Clarifi Home'}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="relative inline-flex cursor-pointer items-end py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF]"
    >
      {/* Enlarged `clarif` prefix collapsing neatly on scroll */}
      <motion.span
        aria-hidden={scrolled}
        initial={false}
        animate={{
          maxWidth: scrolled ? 0 : 96,
          opacity: scrolled ? 0 : 1,
          marginRight: scrolled ? 0 : 2.5,
        }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="inline-block overflow-hidden whitespace-nowrap text-[24px] leading-[1.05] font-extrabold tracking-[-0.045em] select-none sm:text-[27px]"
      >
        <span className="bg-gradient-to-r from-[#092459] via-[#065292] to-[#008ca8] bg-clip-text text-transparent dark:from-[#bfdbfe] dark:via-[#67e8f9] dark:to-[#2dd4bf]">
          clarif
        </span>
      </motion.span>

      {/* Final `i`: narrow column keeps `i` stem close to `f` without Hexagon overlapping `f` or pill */}
      <motion.span
        initial={false}
        animate={{
          width: scrolled ? 36 : 7,
          marginRight: scrolled ? 0 : 5,
        }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        className={`relative inline-flex flex-col items-center justify-end overflow-visible ${
          scrolled ? '' : 'pb-[5.5px] sm:pb-[6px]'
        }`}
      >
        <span
          data-tutorial-target="logo-home"
          className="relative inline-flex items-center justify-center"
        >
          <motion.span
            initial={false}
            animate={{
              opacity: mascotDetached ? 0 : 1,
              scale: mascotDetached ? 0.35 : 1,
            }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex"
          >
            <ClarifiHexagon
              size={scrolled ? 36 : 13.5}
              bounceUp={scrolled}
              expressionKey={expressionKey}
            />
          </motion.span>
          {mascotDetached && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 m-auto size-2.5 animate-pulse rounded-full border border-cyan-500/60 bg-cyan-400/20"
            />
          )}
        </span>
        <motion.span
          aria-hidden
          initial={false}
          animate={{
            height: scrolled ? 0 : 14,
            marginTop: scrolled ? 0 : 2,
            opacity: scrolled ? 0 : 1,
          }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="block w-[4.6px] shrink-0 overflow-hidden rounded-[0.8px] bg-gradient-to-b from-[#0094b0] to-[#007e9e] dark:from-[#5eead4] dark:to-[#22d3ee]"
        />
      </motion.span>
    </motion.button>
  )
}

const HEX_PATH =
  'M 33 8 L 67 8 Q 76 8 81 16 L 94 39 Q 99 47 94 55 L 81 78 Q 76 86 67 86 L 33 86 Q 24 86 19 78 L 6 55 Q 1 47 6 39 L 19 16 Q 24 8 33 8 Z'
const SPARKLE_PATH = 'M 0 -6 Q 1 -1 6 0 Q 1 1 0 6 Q -1 1 -6 0 Q -1 -1 0 -6 Z'

/**
 * Full-screen loading state: the hexagon mascot hops on a loop (squash, stretch, a happy
 * squint and sparkles at the top, a squash and a ripple on landing). Pure CSS keyframes
 * (`clarifi-loader-*` in globals.css), so it keeps playing while the main thread is busy.
 */
export function ClarifiLoader({ label, size = 76 }: { label: string; size?: number }) {
  const uid = useId().replace(/:/g, '')
  const gradId = `clarifi-load-hex-${uid}`
  const specId = `clarifi-load-spec-${uid}`

  return (
    <div role="status" aria-live="polite" className="clarifi-loader flex min-h-dvh flex-col items-center justify-center gap-3">
      <svg viewBox="0 0 120 132" width={size} height={size * 1.1} aria-hidden className="overflow-visible">
        <defs>
          <radialGradient id={gradId} cx="30%" cy="24%" r="82%" fx="28%" fy="20%">
            <stop offset="0%" stopColor="#e8fdee" />
            <stop offset="28%" stopColor="#8ce6dd" />
            <stop offset="62%" stopColor="#1ca8d8" />
            <stop offset="100%" stopColor="#0452a3" />
          </radialGradient>
          <linearGradient id={specId} x1="18%" y1="6%" x2="65%" y2="62%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.68" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Ground: a contact shadow that shrinks as the mascot rises, and a ripple on landing */}
        <ellipse className="clarifi-loader-ripple" cx="60" cy="121" rx="30" ry="5" fill="none" stroke="#22b8d8" strokeWidth="1.5" />
        <ellipse className="clarifi-loader-shadow" cx="60" cy="121" rx="27" ry="5" fill="#0369a1" fillOpacity="0.16" />

        {/* Sparkles that twinkle at the top of each hop */}
        <g transform="translate(8 38)">
          <path className="clarifi-loader-sparkle" d={SPARKLE_PATH} fill="#22d3ee" />
        </g>
        <g transform="translate(108 20) scale(0.8)">
          <path className="clarifi-loader-sparkle clarifi-loader-sparkle-late" d={SPARKLE_PATH} fill="#38bdf8" />
        </g>
        <g transform="translate(116 52) scale(0.55)">
          <path className="clarifi-loader-sparkle clarifi-loader-sparkle-late" d={SPARKLE_PATH} fill="#5eead4" />
        </g>

        <g className="clarifi-loader-hop">
          <g className="clarifi-loader-squash">
            <g transform="translate(10 34)">
              <path d={HEX_PATH} fill={`url(#${gradId})`} />
              <path d={HEX_PATH} fill={`url(#${specId})`} />

              {/* Open eyes, swapped for happy ^ ^ eyes at the top of the hop */}
              <g className="clarifi-loader-eyes-open" fill="#072c61">
                <circle cx="38.5" cy="46.5" r="4.8" />
                <circle cx="61.5" cy="46.5" r="4.8" />
              </g>
              <g className="clarifi-loader-eyes-happy" fill="none" stroke="#072c61" strokeWidth="3.6" strokeLinecap="round">
                <path d="M 33.5 48 Q 38.5 42 43.5 48" />
                <path d="M 56.5 48 Q 61.5 42 66.5 48" />
              </g>
              <g className="clarifi-loader-eyes-happy">
                <circle cx="30" cy="55" r="3.4" fill="#cffafe" fillOpacity="0.7" />
                <circle cx="70" cy="55" r="3.4" fill="#cffafe" fillOpacity="0.7" />
              </g>
              <path d="M 43.5 53 Q 50 60 56.5 53" fill="none" stroke="#072c61" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          </g>
        </g>
      </svg>

      <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
        {label}
        <span aria-hidden className="clarifi-loader-dots">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  )
}
