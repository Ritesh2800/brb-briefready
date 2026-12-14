import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft02Icon,
  ArrowRight02Icon,
  Cancel01Icon,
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
  dotClass: string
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
    leadText: "Hi! Welcome to Clarifi — I'm your guide to clear project briefs.",
    continuationText:
      "First, paste what your client sent, review what's confirmed or missing, refine your questions, and share.",
    accentColor: '#06b6d4',
    accentGlow: 'rgba(6, 182, 212, 0.22)',
    dotClass: 'bg-cyan-500',
    perch: 'above-center',
    requiresStage: 'composer',
  },
  {
    id: 'enter-message',
    stepNum: '02 / 06',
    badge: 'Step 1 · Input',
    targetSelector: '[data-tutorial-target="composer-card"]',
    secondaryTargetSelector: '[data-tutorial-target="composer-submit"]',
    leadText: 'Enter the message you got from your client.',
    continuationText:
      'Paste it here (or try a sample above), then click Continue & Split Review.',
    hintText: 'Waiting for you to submit your client brief…',
    accentColor: '#0ea5e9',
    accentGlow: 'rgba(14, 165, 233, 0.22)',
    dotClass: 'bg-sky-500',
    perch: 'top-left',
    requiresStage: 'composer',
  },
  {
    id: 'confirmed',
    stepNum: '03 / 06',
    badge: 'Confirmed',
    targetSelector: '[data-tutorial-target="review-confirmed"]',
    leadText: "This is what's confirmed.",
    continuationText:
      'Concrete deliverables, constraints, and exact quotes pulled directly from the client message.',
    accentColor: '#10b981',
    accentGlow: 'rgba(16, 185, 129, 0.22)',
    dotClass: 'bg-emerald-500',
    perch: 'top-left',
    requiresStage: 'split-review',
  },
  {
    id: 'unclear',
    stepNum: '04 / 06',
    badge: 'Unclear',
    targetSelector: '[data-tutorial-target="review-unclear"]',
    leadText: 'Details that sound vague.',
    continuationText:
      'Subjective terms like “modern” or “ASAP” that need exact expectations before you quote or build.',
    accentColor: '#f59e0b',
    accentGlow: 'rgba(245, 158, 11, 0.22)',
    dotClass: 'bg-amber-500',
    perch: 'top-center',
    requiresStage: 'split-review',
  },
  {
    id: 'missing',
    stepNum: '05 / 06',
    badge: 'Missing',
    targetSelector: '[data-tutorial-target="review-missing"]',
    leadText: "Scope gaps the client didn't mention.",
    continuationText:
      'Missing technical essentials like the feature list, integrations, content ownership, or the delivery date.',
    accentColor: '#f43f5e',
    accentGlow: 'rgba(244, 63, 94, 0.2)',
    dotClass: 'bg-rose-500',
    perch: 'top-right',
    requiresStage: 'split-review',
  },
  {
    id: 'editable-draft',
    stepNum: '06 / 06',
    badge: 'Editable Draft',
    targetSelector: '[data-tutorial-target="editable-draft"]',
    secondaryTargetSelector: '[data-tutorial-target="editable-draft-actions"]',
    leadText: 'Preview your follow-up message,',
    continuationText:
      'switch to Questions to edit it, then Copy Client Message or share the interactive Copy Link.',
    accentColor: '#06b6d4',
    accentGlow: 'rgba(6, 182, 212, 0.22)',
    dotClass: 'bg-cyan-500',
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

const MASCOT_GUIDE_SIZE = 56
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

  const springX = useSpring(240, { stiffness: 185, damping: 22, mass: 0.85 })
  const springY = useSpring(24, { stiffness: 185, damping: 22, mass: 0.85 })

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
        // Anchor cleanly top-left above the composer card so the guide card can sit beside it with zero overlap
        rawX = box.left + 16
        rawY = Math.max(82, box.top - MASCOT_GUIDE_SIZE - 16)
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

  const [prevActive, setPrevActive] = useState(active)
  if (active !== prevActive) {
    setPrevActive(active)
    if (active) {
      setStepIndex(0)
      setPhase('emerging')
      setExpressionKey((k) => k + 1)
    }
  }

  useEffect(() => {
    if (!active) return

    const homeBox = measureSelector('[data-tutorial-target="logo-home"]')
    const startX = homeBox ? homeBox.left + homeBox.width / 2 - MASCOT_HOME_SIZE / 2 : 240
    const startY = homeBox ? homeBox.top + homeBox.height / 2 - MASCOT_HOME_SIZE / 2 : 22

    springX.jump(startX)
    springY.jump(startY)
    prevCoordsRef.current = { x: startX, y: startY }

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

  useEffect(() => {
    if (!active || phase !== 'guiding') return
    const el = document.querySelector(step.targetSelector)
    if (!el) return

    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight
    const idealTop = Math.max(235, Math.min(310, vh * 0.34))
    const needsScroll =
      rect.top < 200 || rect.bottom > vh - 72 || step.id === 'editable-draft'

    if (needsScroll) {
      const targetScrollTop = window.scrollY + rect.top - idealTop
      window.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' })
    }
  }, [active, phase, step])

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

    // Re-measure at most once per frame while scrolling / resizing (each sync re-renders the guide).
    let scrollRafId = 0
    const onScrollOrResize = () => {
      if (scrollRafId) return
      scrollRafId = requestAnimationFrame(() => {
        scrollRafId = 0
        syncPositions()
      })
    }
    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize)

    return () => {
      cancelAnimationFrame(rafId)
      cancelAnimationFrame(scrollRafId)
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

  // Position speech card strictly beside or cleanly above/below the mascot with zero text/mascot overlap
  const bubbleLayout = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    const bubbleW = Math.min(352, vw - 28)
    const approxBubbleH = 192

    const canPlaceRight =
      vw >= 520 && mascotCoords.x + MASCOT_GUIDE_SIZE + 14 + bubbleW <= vw - 14
    const canPlaceLeft = vw >= 520 && mascotCoords.x - 14 - bubbleW >= 14

    // Stacked vertical fallbacks (strict 14px separation so mascot never covers bubble text)
    const aboveTop = mascotCoords.y - approxBubbleH - 14
    const belowTop = mascotCoords.y + MASCOT_GUIDE_SIZE + 14
    const stackedTop =
      aboveTop >= 74 ? aboveTop : clamp(belowTop, 74, vh - approxBubbleH - 16)

    // Horizontal side-by-side placement aligns card bottom cleanly near mascot/target top without crowding navbar
    const sideTop = targetRect
      ? clamp(
          Math.min(mascotCoords.y + MASCOT_GUIDE_SIZE - approxBubbleH, targetRect.top - approxBubbleH - 12),
          74,
          vh - approxBubbleH - 16,
        )
      : clamp(mascotCoords.y - approxBubbleH / 2 + MASCOT_GUIDE_SIZE / 2, 74, vh - approxBubbleH - 16)

    let left = clamp(
      mascotCoords.x + MASCOT_GUIDE_SIZE / 2 - bubbleW / 2,
      14,
      vw - bubbleW - 14,
    )
    let top = stackedTop

    if (step.perch === 'top-right' && canPlaceLeft) {
      left = mascotCoords.x - bubbleW - 14
      top = sideTop
    } else if (canPlaceRight) {
      left = mascotCoords.x + MASCOT_GUIDE_SIZE + 14
      top = sideTop
    } else if (canPlaceLeft) {
      left = mascotCoords.x - bubbleW - 14
      top = sideTop
    }

    return { left, top, width: bubbleW }
  }, [mascotCoords, step.perch, targetRect])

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
      {/* Crisp Target Highlight Border */}
      <AnimatePresence>
        {showBubble && targetRect && (
          <motion.div
            key={`spot-${step.id}`}
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            // Position is set directly (not animated) so the frame stays locked to its target while
            // the page scrolls, and a new step's frame never flies in from the corner.
            style={{
              left: targetRect.left - 5,
              top: targetRect.top - 5,
              width: targetRect.width + 10,
              height: targetRect.height + 10,
              borderColor: step.accentColor,
              boxShadow: `0 0 0 1px ${step.accentColor}28, 0 8px 24px -10px ${step.accentGlow}`,
            }}
            className="pointer-events-none fixed rounded-[30px] border-[1.5px] transition-[border-color,box-shadow] duration-300"
          />
        )}
      </AnimatePresence>

      {/* Secondary Action Pulse Ring (e.g., Continue button or Preview/Copy actions) */}
      <AnimatePresence>
        {showBubble && secondaryRect && (
          <motion.div
            key={`sec-${step.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.45, 0.85, 0.45] }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } }}
            style={{
              left: secondaryRect.left - 5,
              top: secondaryRect.top - 5,
              width: secondaryRect.width + 10,
              height: secondaryRect.height + 10,
              borderColor: step.accentColor,
            }}
            className="pointer-events-none fixed rounded-2xl border border-dashed"
          />
        )}
      </AnimatePresence>

      {/* Floating Mascot (Detached Clarifi Hexagon) */}
      <motion.div
        style={{ x: springX, y: springY }}
        className="pointer-events-auto fixed top-0 left-0 z-[47]"
      >
        <motion.div
          key={`arc-${jumpKey}`}
          initial={false}
          animate={{
            y: [0, -48, 5, -9, 0],
            scaleX: [1, 1.13, 0.89, 1.14, 0.96, 1],
            scaleY: [1, 0.87, 1.13, 0.86, 1.04, 1],
            rotate: [0, -6 * travelDir, 13 * travelDir, -5 * travelDir, 0],
          }}
          transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center"
        >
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
            <span
              aria-hidden
              style={{ background: step.accentGlow }}
              className="pointer-events-none absolute -inset-2 rounded-full opacity-75 blur-md transition-colors duration-300"
            />
            <ClarifiHexagon
              size={isDocking ? MASCOT_HOME_SIZE : MASCOT_GUIDE_SIZE}
              bounceUp={!isDocking}
              expressionKey={expressionKey}
            />
          </motion.button>

          {!isDocking && (
            <motion.span
              aria-hidden
              animate={{
                scaleX: [1, 0.84, 1],
                opacity: [0.22, 0.12, 0.22],
              }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
              className="mt-1 block h-1.5 w-9 rounded-full bg-sky-950/30 blur-[3px] dark:bg-cyan-400/20"
            />
          )}
        </motion.div>
      </motion.div>

      {/* Guide Card — solid 100% opaque glossy light / obsidian dark aesthetic so text behind never bleeds through */}
      <AnimatePresence mode="wait">
        {showBubble && (
          <motion.div
            key={`bubble-${step.id}`}
            initial={{ opacity: 0.92, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            style={{ left: bubbleLayout.left, top: bubbleLayout.top, width: bubbleLayout.width }}
            className="lg3d-stage lg3d-stage-solid pointer-events-auto fixed z-[46] rounded-[26px] p-5"
          >
            {/* Header matching SplitReviewStage clean status dot + title feel */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${step.dotClass}`} />
                <span className="text-[13px] font-semibold tracking-tight text-neutral-950 dark:text-white">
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
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-black/5 hover:text-neutral-800 dark:text-neutral-500 dark:hover:bg-white/[0.08] dark:hover:text-neutral-200"
              >
                <span>Skip</span>
                <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
              </button>
            </div>

            <p className="text-[14.5px] leading-[1.52] tracking-[-0.012em]">
              <span className="font-semibold text-neutral-950 dark:text-white">
                {step.leadText}
              </span>{' '}
              <span className="font-normal text-neutral-500 dark:text-neutral-400">
                {step.continuationText}
              </span>
            </p>

            {/* Step 2 flat 2D interactive prompt bar matching Clarifi inner inputs */}
            {isWaitingForSubmit && (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/[0.06] bg-neutral-50/90 px-3 py-2 dark:border-white/[0.08] dark:bg-white/[0.04]">
                <span className="flex items-center gap-2 text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                  <span className="size-2 animate-pulse rounded-full bg-sky-500" />
                  {step.hintText}
                </span>
                <button
                  type="button"
                  onClick={handleFillSampleClick}
                  className="cursor-pointer rounded-full bg-neutral-950 px-3 py-1 text-[11px] font-semibold text-white transition-transform hover:bg-neutral-800 active:scale-[0.97] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
                >
                  Fill sample
                </button>
              </div>
            )}

            {/* Progress dots + Navigation */}
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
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
                    className="lg3d-tile inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-neutral-700 active:scale-[0.97] dark:text-neutral-200"
                  >
                    <HugeiconsIcon icon={ArrowLeft02Icon} className="size-3.5" />
                    Back
                  </button>
                )}

                {!isWaitingForSubmit && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-semibold text-white transition-transform hover:bg-neutral-800 active:scale-[0.97] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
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
