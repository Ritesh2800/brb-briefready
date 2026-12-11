import { HugeiconsIcon } from '@hugeicons/react'
import { HourglassIcon, Target02Icon, UserEdit01Icon } from '@hugeicons/core-free-icons'
import { animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { ClientLinkPage } from '@/components/ClientLinkPage'
import { GlassButton } from '@/components/liquid-glass'
import { formatWhen } from '@/lib/format'
import { questionnaireFor } from '@/lib/questionnaire'
import {
  alignmentMessage,
  alignmentTier,
  compareAnswers,
  latestClientSubmission,
  TIER_LABEL,
} from '@/lib/tasteMatch'
import { loadPerspective, savePerspective, type FreelancerPerspective } from '@/lib/tasteMatchStore'
import type { ThemeMode } from '@/lib/themeSweep'
import type { BriefProject, FormSubmissionAnswer } from '@/types/brief'

// ---------------------------------------------------------------------------
// Gauge
// ---------------------------------------------------------------------------

const SIZE = 76
const STROKE = 7
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// The app's status colours (rose-500 -> amber-500 -> emerald-500), blended along the score.
const STOPS: [number, [number, number, number]][] = [
  [0, [244, 63, 94]],
  [50, [245, 158, 11]],
  [100, [16, 185, 129]],
]

function scoreColor(score: number): string {
  const s = Math.min(100, Math.max(0, score))
  const i = s <= 50 ? 0 : 1
  const [from, a] = STOPS[i]
  const [to, b] = STOPS[i + 1]
  const t = (s - from) / (to - from)
  const mix = a.map((v, k) => Math.round(v + (b[k] - v) * t))
  return `rgb(${mix[0]} ${mix[1]} ${mix[2]})`
}

type GaugeState = 'locked' | 'empty' | 'pending' | 'scored'

/** Circular score ring. Counts up to `score` (and between scores when it changes). */
function AlignmentGauge({ state, score }: { state: GaugeState; score: number | null }) {
  const reducedMotion = useReducedMotion()
  const [shown, setShown] = useState(0)
  const shownRef = useRef(0)

  useEffect(() => {
    if (score === null) return
    const controls = animate(shownRef.current, score, {
      duration: reducedMotion ? 0 : 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shownRef.current = v
        setShown(v)
      },
    })
    return () => controls.stop()
  }, [score, reducedMotion])

  const scored = state === 'scored' && score !== null
  const value = scored ? shown : 0

  return (
    <div
      role="img"
      aria-label={scored ? `Alignment score ${score}%` : 'No alignment score yet'}
      className={`relative grid shrink-0 place-items-center ${state === 'locked' ? 'opacity-50' : ''}`}
      style={{ width: SIZE, height: SIZE }}
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90" aria-hidden>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-black/[0.06] dark:stroke-white/[0.08]"
          strokeDasharray={state === 'empty' || state === 'locked' ? '2 5' : undefined}
          strokeLinecap={state === 'empty' || state === 'locked' ? 'round' : undefined}
        />
        {scored && (
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            stroke={scoreColor(value)}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - value / 100)}
          />
        )}
      </svg>

      <span className="absolute inset-0 grid place-items-center">
        {scored ? (
          <span className="flex items-baseline text-neutral-950 tabular-nums dark:text-white">
            <span className="text-xl font-semibold tracking-[-0.03em]">{Math.round(value)}</span>
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">%</span>
          </span>
        ) : state === 'pending' ? (
          <HugeiconsIcon icon={HourglassIcon} className="size-5 text-neutral-400 dark:text-neutral-500" />
        ) : (
          <HugeiconsIcon icon={Target02Icon} className="size-5 text-neutral-400 dark:text-neutral-500" />
        )}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

interface TasteMatchCardProps {
  project: BriefProject
  theme: ThemeMode
  onChangeTheme: (next: ThemeMode) => void
}

/**
 * Client–Freelancer Taste Match: the freelancer answers the same form the client gets, and once both
 * have answered, the overlap becomes an alignment score. Sits between the draft and the trackers.
 * Render it with `key={project.id}` so switching briefs reloads the saved perspective.
 */
export function TasteMatchCard({ project, theme, onChangeTheme }: TasteMatchCardProps) {
  const [mine, setMine] = useState<FreelancerPerspective | null>(() => loadPerspective(project.id))
  const [formOpen, setFormOpen] = useState(false)

  // Exactly the questionnaire the client gets (same builder, same rule as the Client Form dialog).
  const questions = project.questions
  const questionnaire = useMemo(
    () => (questions.some((q) => q.included) ? questionnaireFor({ questions }) : []),
    [questions],
  )
  const client = latestClientSubmission(project)

  // Always derived from the current answers on both sides, so it never shows an outdated score.
  const result = useMemo(
    () => (mine && client ? compareAnswers(questionnaire, mine.answers, client.answers) : null),
    [mine, client, questionnaire],
  )

  const status: 'locked' | 'empty' | 'pending' | 'changed' | 'scored' =
    questionnaire.length === 0 ? 'locked' : !mine ? 'empty' : !client ? 'pending' : !result ? 'changed' : 'scored'

  const content = {
    locked: {
      heading: 'Alignment test not ready',
      message: 'Include at least one client question in the draft to unlock the alignment test.',
      meta: null,
    },
    empty: {
      heading: 'How aligned are you?',
      message: "See how well you understand your client's vision.",
      meta: client ? `Your client answered ${formatWhen(client.createdAt).toLowerCase()} — add yours to see the score.` : null,
    },
    pending: {
      heading: 'Waiting for your client',
      message: "Your perspective is submitted! Waiting for the client's responses to calculate your alignment score.",
      meta: mine ? `Your perspective saved ${formatWhen(mine.submittedAt).toLowerCase()}` : null,
    },
    changed: {
      heading: 'Questions have changed',
      message: "Your answers and the client's cover different questions. Update your perspective to compare them.",
      meta: null,
    },
    scored: {
      heading: result ? TIER_LABEL[alignmentTier(result.score)] : '',
      message: result ? alignmentMessage(result.score) : '',
      meta:
        result && client
          ? `Based on ${result.compared.length} shared answer${result.compared.length === 1 ? '' : 's'} · client answered ${formatWhen(client.createdAt).toLowerCase()}`
          : null,
    },
  }[status]

  const primary = status === 'empty' || status === 'changed' || status === 'locked'
  const buttonLabel = status === 'empty' || status === 'locked' ? 'Fill Your Perspective' : 'Update Your Perspective'

  // Full-screen form: Escape closes it, and the page behind doesn't scroll.
  useEffect(() => {
    if (!formOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormOpen(false)
    }
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [formOpen])

  const handleSubmit = async ({ answers }: { name: string; answers: FormSubmissionAnswer[] }) => {
    const next: FreelancerPerspective = { answers, submittedAt: new Date().toISOString() }
    savePerspective(project.id, next) // throws on failure; the form shows the error
    setMine(next)
  }

  return (
    <motion.section
      aria-label="Client–Freelancer Taste Match"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, type: 'spring', bounce: 0, duration: 0.42 }}
      className="lg3d-stage @container rounded-[28px] px-5 py-4 sm:px-6"
    >
      <div className="flex items-center gap-4 sm:gap-5">
        <AlignmentGauge
          state={status === 'scored' ? 'scored' : status === 'pending' ? 'pending' : status === 'locked' ? 'locked' : 'empty'}
          score={result?.score ?? null}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-3 @[640px]:flex-row @[640px]:items-center @[640px]:justify-between @[640px]:gap-6">
          <div className="min-w-0" aria-live="polite">
            <p className="font-mono text-[10px] font-medium text-neutral-400 uppercase dark:text-neutral-500">
              Client–Freelancer Taste Match
            </p>
            <h3 className="mt-0.5 text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
              {content.heading}
            </h3>
            <p className="mt-0.5 text-[13px] leading-relaxed text-neutral-500 dark:text-neutral-400">{content.message}</p>
            {content.meta && (
              <p className="mt-1 font-mono text-[10px] text-neutral-400 dark:text-neutral-500">{content.meta}</p>
            )}
          </div>

          <GlassButton
            size="md"
            material={primary ? 'tinted' : undefined}
            disabled={status === 'locked'}
            className={`self-start @[640px]:self-auto ${primary ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950' : ''}`}
            icon={<HugeiconsIcon icon={UserEdit01Icon} />}
            iconPosition="start"
            onClick={() => setFormOpen(true)}
          >
            {buttonLabel}
          </GlassButton>
        </div>
      </div>

      {formOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Fill your perspective"
            className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[var(--br-bg)]"
          >
            <ClientLinkPage
              form={{
                title: project.title,
                clientName: project.clientName,
                freelancerName: '',
                studioName: '',
                questions: questionnaire,
              }}
              theme={theme}
              onChangeTheme={onChangeTheme}
              onSubmit={handleSubmit}
              perspective="freelancer"
              initialAnswers={mine?.answers}
              onClose={() => setFormOpen(false)}
            />
          </div>,
          document.body,
        )}
    </motion.section>
  )
}
