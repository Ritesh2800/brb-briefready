import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft02Icon,
  ArrowRight02Icon,
  Cancel01Icon,
  SparklesIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion, useSpring } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { ClarifiHexagon } from '@/components/ClarifiLogo'

export type TutorialStepId =
  | 'welcome'
  | 'enter-message'
  | 'confirmed'
  | 'unclear'
  | 'missing'
  | 'editable-draft'

interface TutorialStepConfig {
  id: TutorialStepId
  stepNum: string
  badge: string
  targetSelector: string
  secondaryTargetSelector?: string
  leadText: string
  continuationText: string
  hintText?: string
  accentColor: string
  accentGlow: string
  badgeClass: string
  /** Where the mascot perches relative to the target box */
  perch: 'above-center' | 'top-left' | 'top-center' | 'top-right'
  requiresStage?: 'composer' | 'split-review'
}

const TUTORIAL_STEPS: TutorialStepConfig[] = [
  {
    id: 'welcome',
    stepNum: '01 / 06',
    badge: 'Clarifi Guide',
    targetSelector: '[data-tutorial-target="composer-card"]',
    leadText: "Hi! Welcome to Clarifi — I'm your guide to get clarifications.",
    continuationText:
      "First, copy what you got from the client, see what's missing, edit your draft, and send to the client.",
    accentColor: '#06b6d4',
    accentGlow: 'rgba(6, 182, 212, 0.26)',
    badgeClass:
      'bg-cyan-500/12 text-cyan-800 border-cyan-500/25 dark:bg-cyan-400/15 dark:text-cyan-300 dark:border-cyan-400/25',
    perch: 'above-center',
    requiresStage: 'composer',
  },
  {
    id: 'enter-message',
    stepNum: '02 / 06',
    badge: 'Step 1 · Input',
    targetSelector: '[data-tutorial-target="composer-card"]',
    secondaryTargetSelector: '[data-tutorial-target="composer-submit"]',
    leadText: 'Enter the message you got from the client.',
    continuationText:
      'Paste it here (or click a sample pill above), then press Continue & Split Review.',
    hintText: 'Waiting for you to submit your client brief…',
    accentColor: '#0ea5e9',
    accentGlow: 'rgba(14, 165, 233, 0.28)',
    badgeClass:
      'bg-sky-500/12 text-sky-800 border-sky-500/25 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/25',
    perch: 'top-left',
    requiresStage: 'composer',
  },
  {
    id: 'confirmed',
    stepNum: '03 / 06',
    badge: 'Confirmed Box',
    targetSelector: '[data-tutorial-target="review-confirmed"]',
    leadText: "This is what's confirmed.",
    continuationText:
      'Concrete deliverables, constraints, and exact quotes I found clearly stated in their message.',
    accentColor: '#10b981',
    accentGlow: 'rgba(16, 185, 129, 0.28)',
    badgeClass:
      'bg-emerald-500/12 text-emerald-800 border-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/25',
    perch: 'top-left',
    requiresStage: 'split-review',
  },
  {
    id: 'unclear',
    stepNum: '04 / 06',
    badge: 'Unclear Box',
    targetSelector: '[data-tutorial-target="review-unclear"]',
    leadText: 'Things I found vague.',
    continuationText:
      'Subjective words like “modern” or “ASAP” that need specifics before you quote or start.',
    accentColor: '#f59e0b',
    accentGlow: 'rgba(245, 158, 11, 0.28)',
    badgeClass:
      'bg-amber-500/12 text-amber-800 border-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25',
    perch: 'top-center',
    requiresStage: 'split-review',
  },
  {
    id: 'missing',
    stepNum: '05 / 06',
    badge: 'Missing Box',
    targetSelector: '[data-tutorial-target="review-missing"]',
    leadText: "Information that's missing.",
    continuationText:
      "Important scope gaps the client didn't mention at all — like launch dates, budget, or sign-off.",
    accentColor: '#f43f5e',
    accentGlow: 'rgba(244, 63, 94, 0.26)',
    badgeClass:
      'bg-rose-500/12 text-rose-800 border-rose-500/25 dark:bg-rose-400/15 dark:text-rose-300 dark:border-rose-400/25',
    perch: 'top-right',
    requiresStage: 'split-review',
  },
  {
    id: 'editable-draft',
    stepNum: '06 / 06',
    badge: 'Editable Draft',
    targetSelector: '[data-tutorial-target="editable-draft"]',
    secondaryTargetSelector: '[data-tutorial-target="editable-draft-actions"]',
    leadText: 'Edit your draft to get clarification,',
    continuationText:
      'click on Preview, and send it straight to the client — either copy the message or copy the form link.',
    accentColor: '#06b6d4',
    accentGlow: 'rgba(6, 182, 212, 0.28)',
    badgeClass:
      'bg-cyan-500/12 text-cyan-800 border-cyan-500/25 dark:bg-cyan-400/15 dark:text-cyan-300 dark:border-cyan-400/25',
    perch: 'top-left',
    requiresStage: 'split-review',
  },
]

interface RectBox {
  left: number
  top: number
  width: number
  height: number
}

interface ClarifiTutorialGuideProps {
  active: boolean
  projectStage: 'composer' | 'split-review'
  onComplete: () => void
  onSkip: () => void
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

function measureSelector(selector?: string): RectBox | null {
  if (!selector || typeof document === 'undefined') return null
  const el = document.querySelector(selector)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return null
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

const MASCOT_GUIDE_SIZE = 60
const MASCOT_HOME_SIZE = 14

export function ClarifiTutorialGuide({
  active,
  projectStage,
  onComplete,
  onSkip,
}: ClarifiTutorialGuideProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const [phase, setPhase] = useState<'emerging' | 'guiding' | 'docking'>('emerging')
  const [expressionKey, setExpressionKey] = useState(1)
  const [jumpKey, setJumpKey] = useState(0)
  const [travelDir, setTravelDir] = useState<1 | -1>(1)
  const [targetRect, setTargetRect] = useState<RectBox | null>(null)
  const [secondaryRect, setSecondaryRect] = useState<RectBox | null>(null)
  const [mascotCoords, setMascotCoords] = useState<{ x: number; y: number }>({
    x: 240,
    y: 120,
  })

  const prevCoordsRef = useRef<{ x: number; y: number }>({ x: 240, y: 24 })
  const prevStageRef = useRef(projectStage)
  const dockTimerRef = useRef<number | null>(null)

  // Spring coordinates for the floating mascot so transitions glide & arc smoothly
  const springX = useSpring(240, { stiffness: 175, damping: 21, mass: 0.85 })
  const springY = useSpring(24, { stiffness: 175, damping: 21, mass: 0.85 })

  const step = TUTORIAL_STEPS[stepIndex] ?? TUTORIAL_STEPS[0]

  const computeMascotCoords = useCallback(
    (box: RectBox | null, currentStep: TutorialStepConfig): { x: number; y: number } => {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800
      if (!box) {
        return {
          x: clamp(vw / 2 - MASCOT_GUIDE_SIZE / 2, 16, vw - MASCOT_GUIDE_SIZE - 16),
          y: clamp(vh * 0.22, 82, vh - MASCOT_GUIDE_SIZE - 140),
        }
      }

      let rawX = box.left + box.width / 2 - MASCOT_GUIDE_SIZE / 2
      let rawY = box.top - MASCOT_GUIDE_SIZE * 0.72

      if (currentStep.perch === 'above-center') {
        rawX = box.left + box.width / 2 - MASCOT_GUIDE_SIZE / 2
        rawY = Math.max(82, box.top - 96)
      } else if (currentStep.perch === 'top-left') {
        rawX = box.left + 14
        rawY = box.top - MASCOT_GUIDE_SIZE * 0.62
      } else if (currentStep.perch === 'top-center') {
        rawX = box.left + box.width / 2 - MASCOT_GUIDE_SIZE / 2
        rawY = box.top - MASCOT_GUIDE_SIZE * 0.62
      } else if (currentStep.perch === 'top-right') {
        rawX = box.left + box.width - MASCOT_GUIDE_SIZE - 18
        rawY = box.top - MASCOT_GUIDE_SIZE * 0.62
      }

      return {
        x: clamp(rawX, 16, vw - MASCOT_GUIDE_SIZE - 16),
        y: clamp(rawY, 76, vh - MASCOT_GUIDE_SIZE - 140),
      }
    },
    [],
  )

  // Reset state whenever tutorial becomes active, emerging directly from logo-home
  useEffect(() => {
    if (!active) return

    const homeBox = measureSelector('[data-tutorial-target="logo-home"]')
    const startX = homeBox ? homeBox.left + homeBox.width / 2 - MASCOT_HOME_SIZE / 2 : 240
    const startY = homeBox ? homeBox.top + homeBox.height / 2 - MASCOT_HOME_SIZE / 2 : 22

    springX.jump(startX)
    springY.jump(startY)
    prevCoordsRef.current = { x: startX, y: startY }

    setStepIndex(0)
    setPhase('emerging')
    setExpressionKey((k) => k + 1)

    const t = window.setTimeout(() => {
      setPhase('guiding')
      setJumpKey((k) => k + 1)
      setExpressionKey((k) => k + 1)
    }, 60)

    return () => {
      window.clearTimeout(t)
      if (dockTimerRef.current) window.clearTimeout(dockTimerRef.current)
    }
  }, [active, springX, springY])

  // Auto-advance from Step 1 (enter-message) to Step 2 (confirmed) when untitled/new brief opens
  useEffect(() => {
    const prevStage = prevStageRef.current
    prevStageRef.current = projectStage
    if (!active || phase === 'docking') return

    if (prevStage === 'composer' && projectStage === 'split-review' && stepIndex <= 1) {
      const timer = window.setTimeout(() => {
        setStepIndex(2)
        setJumpKey((k) => k + 1)
        setExpressionKey((k) => k + 1)
      }, 460)
      return () => window.clearTimeout(timer)
    }

    if (prevStage === 'split-review' && projectStage === 'composer' && stepIndex >= 2) {
      const timer = window.setTimeout(() => {
        setStepIndex(1)
        setJumpKey((k) => k + 1)
        setExpressionKey((k) => k + 1)
      }, 120)
      return () => window.clearTimeout(timer)
    }
  }, [active, phase, projectStage, stepIndex])

  // Scroll the target box comfortably into view whenever the active step changes
  useEffect(() => {
    if (!active || phase !== 'guiding') return
    const el = document.querySelector(step.targetSelector)
    if (!el) return

    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight
    // Leave comfortable room (~230px) below the fixed navbar so the mascot + speech card sit above the card without covering its contents
    const idealTop = Math.max(235, Math.min(310, vh * 0.34))
    const needsScroll =
      rect.top < 200 || rect.bottom > vh - 72 || step.id === 'editable-draft'

    if (needsScroll) {
      const targetScrollTop = window.scrollY + rect.top - idealTop
      window.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' })
    }
  }, [active, phase, step])

  // Sync target Rect + Mascot position on scroll, resize, and during spring/scroll settle
  useEffect(() => {
    if (!active) return

    let rafId = 0
    const startTime = performance.now()

    const syncPositions = () => {
      if (phase === 'docking') {
        const homeBox = measureSelector('[data-tutorial-target="logo-home"]')
        const dockSize = homeBox ? clamp(homeBox.width, 13.5, 36) : MASCOT_HOME_SIZE
        const destX = homeBox ? homeBox.left + homeBox.width / 2 - dockSize / 2 : 240
        const destY = homeBox ? homeBox.top + homeBox.height / 2 - dockSize / 2 : 22
        springX.set(destX)
        springY.set(destY)
        setMascotCoords({ x: destX, y: destY })
        setTargetRect(null)
        setSecondaryRect(null)
        return
      }

      const box = measureSelector(step.targetSelector)
      const secBox = measureSelector(step.secondaryTargetSelector)
      setTargetRect(box)
      setSecondaryRect(secBox)

      if (phase === 'guiding') {
        const next = computeMascotCoords(box, step)
        const dx = next.x - prevCoordsRef.current.x
        if (Math.abs(dx) > 12) {
          setTravelDir(dx >= 0 ? 1 : -1)
        }
        prevCoordsRef.current = next
        springX.set(next.x)
        springY.set(next.y)
        setMascotCoords(next)
      }
    }

    syncPositions()

    const pump = () => {
      syncPositions()
      if (performance.now() - startTime < 850) {
        rafId = requestAnimationFrame(pump)
      }
    }
    rafId = requestAnimationFrame(pump)

    const onScrollOrResize = () => syncPositions()
    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [active, phase, step, computeMascotCoords, springX, springY])

  const beginDockAndClose = useCallback(
    (reason: 'complete' | 'skip') => {
      if (phase === 'docking') return
      setPhase('docking')
      setJumpKey((k) => k + 1)
      setExpressionKey((k) => k + 1)

      const homeBox = measureSelector('[data-tutorial-target="logo-home"]')
      if (homeBox) {
        const dockSize = clamp(homeBox.width, 13.5, 36)
        const destX = homeBox.left + homeBox.width / 2 - dockSize / 2
        const destY = homeBox.top + homeBox.height / 2 - dockSize / 2
        setTravelDir(destX >= prevCoordsRef.current.x ? 1 : -1)
        springX.set(destX)
        springY.set(destY)
      }

      dockTimerRef.current = window.setTimeout(() => {
        if (reason === 'complete') onComplete()
        else onSkip()
      }, 520)
    },
    [phase, onComplete, onSkip, springX, springY],
  )

  // Allow Esc to dismiss and dock back to logo
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') beginDockAndClose('skip')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, beginDockAndClose])

  const goToStep = (nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= TUTORIAL_STEPS.length) return
    setStepIndex(nextIndex)
    setJumpKey((k) => k + 1)
    setExpressionKey((k) => k + 1)
  }

  const handleNext = () => {
    if (step.id === 'enter-message' && projectStage === 'composer') {
      // Gently pulse/focus the composer input if the user hits Next before submitting
      const input = document.querySelector('[data-tutorial-target="composer-input"]') as HTMLElement | null
      input?.focus()
      setJumpKey((k) => k + 1)
      return
    }
    if (stepIndex === TUTORIAL_STEPS.length - 1) {
      beginDockAndClose('complete')
      return
    }
    goToStep(stepIndex + 1)
  }

  const handleFillSampleClick = () => {
    const sampleBtn = document.querySelector('[data-tutorial-sample="true"]') as HTMLButtonElement | null
    sampleBtn?.click()
    setExpressionKey((k) => k + 1)
  }

  // Compute smart speech card coordinates beside/above/below the mascot without covering target contents
  const bubbleLayout = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    const bubbleW = Math.min(352, vw - 28)
    const approxBubbleH = 180

    const canPlaceRight =
      vw >= 640 && mascotCoords.x + MASCOT_GUIDE_SIZE + 16 + bubbleW <= vw - 16
    const canPlaceLeft = vw >= 640 && mascotCoords.x - 16 - bubbleW >= 16

    // Prefer floating just above the target card's top edge so cards remain readable & clickable
    const aboveTop = clamp(mascotCoords.y - approxBubbleH + 54, 74, vh - approxBubbleH - 16)
    const belowTop = clamp(mascotCoords.y + MASCOT_GUIDE_SIZE + 12, 74, vh - approxBubbleH - 16)
    const desktopTop = mascotCoords.y >= 205 ? aboveTop : belowTop

    let left = clamp(
      mascotCoords.x + MASCOT_GUIDE_SIZE / 2 - bubbleW / 2,
      14,
      vw - bubbleW - 14,
    )
    let top = mascotCoords.y >= 235 ? aboveTop : belowTop

    if (step.perch === 'top-right' && canPlaceLeft) {
      left = mascotCoords.x - bubbleW - 16
      top = desktopTop
    } else if (canPlaceRight && step.perch !== 'above-center') {
      left = mascotCoords.x + MASCOT_GUIDE_SIZE + 16
      top = desktopTop
    } else if (canPlaceLeft && step.perch !== 'above-center') {
      left = mascotCoords.x - bubbleW - 16
      top = desktopTop
    }

    return { left, top, width: bubbleW }
  }, [mascotCoords, step.perch])

  if (!active) return null

  const isDocking = phase === 'docking'
  const showBubble = phase === 'guiding'
  const isWaitingForSubmit = step.id === 'enter-message' && projectStage === 'composer'
  const canGoBack = stepIndex > 0 && !(stepIndex === 2 && projectStage === 'split-review')

  return (
    <div
      aria-live="polite"
      aria-label="Clarifi Interactive Tutorial Guide"
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden"
    >
      {/* Non-blocking Target Spotlight Ring */}
      <AnimatePresence>
        {showBubble && targetRect && (
          <motion.div
            key={`spot-${step.id}`}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{
              opacity: 1,
              scale: 1,
              left: targetRect.left - 6,
              top: targetRect.top - 6,
              width: targetRect.width + 12,
              height: targetRect.height + 12,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{
              borderColor: step.accentColor,
              boxShadow: `0 0 0 1px ${step.accentColor}45, 0 14px 40px -10px ${step.accentGlow}`,
            }}
            className="pointer-events-none fixed rounded-[30px] border-2 transition-[border-color,box-shadow] duration-300"
          />
        )}
      </AnimatePresence>

      {/* Secondary Action Pulse Ring (e.g., Continue button or Preview/Copy actions) */}
      <AnimatePresence>
        {showBubble && secondaryRect && (
          <motion.div
            key={`sec-${step.id}`}
            initial={{ opacity: 0 }}
            animate={{
              opacity: [0.45, 0.9, 0.45],
              left: secondaryRect.left - 5,
              top: secondaryRect.top - 5,
              width: secondaryRect.width + 10,
              height: secondaryRect.height + 10,
            }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
              left: { duration: 0.25 },
              top: { duration: 0.25 },
            }}
            style={{ borderColor: step.accentColor }}
            className="pointer-events-none fixed rounded-2xl border border-dashed"
          />
        )}
      </AnimatePresence>

      {/* Floating Mascot (Detached Clarifi Hexagon) with Parabolic Arc & Squash-Stretch */}
      <motion.div
        style={{ x: springX, y: springY }}
        className="pointer-events-auto fixed top-0 left-0 z-[47]"
      >
        <motion.div
          key={`arc-${jumpKey}`}
          initial={false}
          animate={{
            y: [0, -52, 6, -10, 0],
            scaleX: [1, 1.14, 0.88, 1.16, 0.96, 1],
            scaleY: [1, 0.86, 1.14, 0.84, 1.05, 1],
            rotate: [0, -6 * travelDir, 14 * travelDir, -5 * travelDir, 0],
          }}
          transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center"
        >
          {/* Gentle ambient float while idling on a waypoint */}
          <motion.button
            type="button"
            aria-label="Clarifi guide mascot — click to bounce"
            onClick={() => {
              setExpressionKey((k) => k + 1)
              setJumpKey((k) => k + 1)
            }}
            animate={
              isDocking
                ? { y: 0 }
                : {
                    y: [0, -5, 0],
                  }
            }
            transition={
              isDocking
                ? { duration: 0.2 }
                : { duration: 2.5, repeat: Infinity, ease: 'easeInOut' }
            }
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            className="relative cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {/* Soft aura glow behind mascot */}
            <span
              aria-hidden
              style={{ background: step.accentGlow }}
              className="pointer-events-none absolute -inset-2.5 rounded-full blur-md transition-colors duration-300"
            />
            <ClarifiHexagon
              size={isDocking ? MASCOT_HOME_SIZE : MASCOT_GUIDE_SIZE}
              bounceUp={!isDocking}
              expressionKey={expressionKey}
            />
          </motion.button>

          {/* Ground contact shadow that breathes with idle hover */}
          {!isDocking && (
            <motion.span
              aria-hidden
              animate={{
                scaleX: [1, 0.82, 1],
                opacity: [0.26, 0.14, 0.26],
              }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
              className="mt-1 block h-2 w-10 rounded-full bg-sky-950/35 blur-[3px] dark:bg-cyan-400/25"
            />
          )}
        </motion.div>
      </motion.div>

      {/* Adam Perlis-inspired Two-Tone Editorial Guide Card */}
      <AnimatePresence mode="wait">
        {showBubble && (
          <motion.div
            key={`bubble-${step.id}`}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              left: bubbleLayout.left,
              top: bubbleLayout.top,
              width: bubbleLayout.width,
            }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="pointer-events-auto fixed z-[46] rounded-[24px] border border-black/[0.08] bg-white/94 p-4 shadow-[0_20px_50px_-14px_rgba(10,25,47,0.22)] backdrop-blur-xl dark:border-white/14 dark:bg-[#101318]/94 dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.7)]"
          >
            {/* Top Meta Row */}
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${step.badgeClass}`}
                >
                  <HugeiconsIcon icon={SparklesIcon} className="size-3" />
                  {step.badge}
                </span>
                <span className="font-mono text-[10px] font-medium tabular-nums text-neutral-400 dark:text-neutral-500">
                  {step.stepNum}
                </span>
              </div>

              <button
                type="button"
                aria-label="Skip tutorial"
                onClick={() => beginDockAndClose('skip')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-black/5 hover:text-neutral-800 dark:text-neutral-500 dark:hover:bg-white/10 dark:hover:text-neutral-200"
              >
                <span>Skip</span>
                <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
              </button>
            </div>

            {/* Two-tone Buddy-style editorial copy */}
            <p className="text-[15px] leading-[1.48] tracking-[-0.015em]">
              <span className="font-semibold text-neutral-950 dark:text-white">
                {step.leadText}
              </span>{' '}
              <span className="font-normal text-neutral-500 dark:text-neutral-400">
                {step.continuationText}
              </span>
            </p>

            {/* Step 2 interactive helper when waiting on the composer */}
            {isWaitingForSubmit && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-500/20 bg-sky-50/75 px-3 py-2 dark:border-sky-400/20 dark:bg-sky-950/30">
                <span className="flex items-center gap-2 text-[11px] font-medium text-sky-900 dark:text-sky-200">
                  <span className="size-2 animate-pulse rounded-full bg-sky-500" />
                  {step.hintText}
                </span>
                <button
                  type="button"
                  onClick={handleFillSampleClick}
                  className="cursor-pointer rounded-full bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-sky-700 dark:bg-sky-400 dark:text-neutral-950 dark:hover:bg-sky-300"
                >
                  Fill sample
                </button>
              </div>
            )}

            {/* Progress dots + Navigation */}
            <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
              <div className="flex items-center gap-1.5" aria-hidden>
                {TUTORIAL_STEPS.map((s, idx) => (
                  <span
                    key={s.id}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      idx === stepIndex
                        ? 'w-4 bg-neutral-950 dark:bg-white'
                        : idx < stepIndex
                          ? 'w-1.5 bg-cyan-500'
                          : 'w-1.5 bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {canGoBack && (
                  <button
                    type="button"
                    onClick={() => goToStep(stepIndex - 1)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-white/12 dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-white/[0.12]"
                  >
                    <HugeiconsIcon icon={ArrowLeft02Icon} className="size-3.5" />
                    Back
                  </button>
                )}

                {!isWaitingForSubmit && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform hover:bg-neutral-800 active:scale-[0.97] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
                  >
                    <span>
                      {stepIndex === 0
                        ? "Let's go"
                        : stepIndex === TUTORIAL_STEPS.length - 1
                          ? 'Got it!'
                          : 'Next'}
                    </span>
                    <HugeiconsIcon icon={ArrowRight02Icon} className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
