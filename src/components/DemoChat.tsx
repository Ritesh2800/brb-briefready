import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { AuthPanel, type AuthMode } from '@/components/AuthPanel'
import { ClarifiHexagon } from '@/components/ClarifiLogo'
import { EditableDraftSection } from '@/components/EditableDraftSection'
import { ProjectTrackersSection } from '@/components/ProjectTrackersSection'
import { SplitReviewStage } from '@/components/SplitReviewStage'
import { toDemoProject } from '@/lib/demoApi'
import { DEMO_SAMPLES, type DemoSample } from '@/lib/demoSamples'
import { syncReviewItemMove, toggleTodoItem } from '@/lib/reviewMoves'
import type { BriefItemStatus, BriefProject } from '@/types/brief'

interface DemoChatProps {
  /** Re-reads the session after an email + password sign-in. */
  onSignedIn: () => Promise<void>
  /** Opens the auth dialog from the navbar; bump `nonce` to reopen the same mode. */
  authRequest?: { mode: AuthMode; nonce: number } | null
}

type Turn =
  | { id: number; role: 'client'; text: string }
  /** An unsaved brief holding the sample's answer, rendered with the workspace components. */
  | { id: number; role: 'clarifi'; project: BriefProject }

/** A sample's answer still "thinks" for a moment, so it reads like a reply rather than a page swap. */
const ANSWER_DELAY_MS = 1100
const NUDGE_KEY = 'clarifi_demo_nudge_v1'
const NUDGE_DELAY_MS = 2200

function readNudgeSeen() {
  try {
    return sessionStorage.getItem(NUDGE_KEY) === '1'
  } catch {
    return false
  }
}

function markNudgeSeen() {
  try {
    sessionStorage.setItem(NUDGE_KEY, '1')
  } catch {
    // Private mode: the nudge may show again next visit, which is fine.
  }
}

/**
 * Landing page: a ChatGPT-style chat driven by three sample client messages. Tapping one posts it
 * and the answer is the same review the workspace shows (board, draft, trackers), working locally.
 * Pasting your own messages needs an account.
 */
export function DemoChat({ onSignedIn, authRequest }: DemoChatProps) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [usedIds, setUsedIds] = useState<string[]>([])
  const [thinking, setThinking] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [nudgeOpen, setNudgeOpen] = useState(false)

  const lastClientRef = useRef<HTMLDivElement>(null)
  const answerTimer = useRef<number | null>(null)
  const nudgeTimer = useRef<number | null>(null)
  const nextId = useRef(1)

  // A new request from the navbar opens the dialog (state adjusted during render, not in an effect).
  const [seenRequest, setSeenRequest] = useState(authRequest)
  if (authRequest !== seenRequest) {
    setSeenRequest(authRequest)
    if (authRequest) {
      setNudgeOpen(false)
      setAuthMode(authRequest.mode)
    }
  }

  const empty = turns.length === 0 && !thinking
  const remaining = DEMO_SAMPLES.filter((s) => !usedIds.includes(s.id))

  useEffect(
    () => () => {
      if (answerTimer.current) window.clearTimeout(answerTimer.current)
      if (nudgeTimer.current) window.clearTimeout(nudgeTimer.current)
    },
    [],
  )

  // Like a chat app: bring the latest client message to the top, so its answer reads from the start.
  const lastClientId = [...turns].reverse().find((t) => t.role === 'client')?.id
  useEffect(() => {
    if (lastClientId) lastClientRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [lastClientId])

  const openAuth = (mode: AuthMode) => {
    setNudgeOpen(false)
    setAuthMode(mode)
  }

  const scheduleNudge = () => {
    if (readNudgeSeen() || nudgeTimer.current) return
    nudgeTimer.current = window.setTimeout(() => {
      nudgeTimer.current = null
      markNudgeSeen()
      setNudgeOpen(true)
    }, NUDGE_DELAY_MS)
  }

  /** Posts a sample as the client's message, then its fixed answer. */
  const pick = (sample: DemoSample) => {
    if (thinking || usedIds.includes(sample.id)) return
    setUsedIds((prev) => [...prev, sample.id])
    setTurns((prev) => [...prev, { id: nextId.current++, role: 'client', text: sample.text }])
    setThinking(true)
    answerTimer.current = window.setTimeout(() => {
      answerTimer.current = null
      const id = nextId.current++
      const project = toDemoProject({
        id: `demo-${sample.id}`,
        title: sample.title,
        originalText: sample.text,
        analysis: sample.analysis,
      })
      setTurns((prev) => [...prev, { id, role: 'clarifi', project }])
      setThinking(false)
      scheduleNudge()
    }, ANSWER_DELAY_MS)
  }

  /** Local edits to one answer (card moves, ticked to-dos, draft edits). Nothing is saved. */
  const patchAnswer = (turnId: number, patch: Partial<BriefProject>) => {
    setTurns((prev) =>
      prev.map((t) => (t.id === turnId && t.role === 'clarifi' ? { ...t, project: { ...t.project, ...patch } } : t)),
    )
  }

  return (
    <div className="relative min-h-dvh w-full bg-[var(--br-bg)] text-neutral-950">
      <main
        className={`mx-auto flex w-full flex-col px-4 pt-24 pb-44 sm:px-8 ${
          empty ? 'min-h-dvh max-w-[760px] justify-center' : 'max-w-6xl'
        }`}
      >
        {empty ? (
          <EmptyState onPick={pick} />
        ) : (
          <div className="flex flex-col gap-10">
            {turns.map((turn) =>
              turn.role === 'client' ? (
                <div key={turn.id} ref={turn.id === lastClientId ? lastClientRef : undefined} className="scroll-mt-24">
                  <ClientMessage text={turn.text} />
                </div>
              ) : (
                <ClarifiAnswer
                  key={turn.id}
                  project={turn.project}
                  onMoveReviewItem={(itemId, status) =>
                    patchAnswer(turn.id, syncReviewItemMove(turn.project, itemId, status))
                  }
                  onUpdateDraft={(patch) => patchAnswer(turn.id, patch)}
                  onToggleTodo={(todoId, done) => patchAnswer(turn.id, toggleTodoItem(turn.project, todoId, done))}
                  onNeedsAccount={() => openAuth('signup')}
                />
              ),
            )}
            {thinking && <Thinking />}
          </div>
        )}
      </main>

      {/* Fades content out under the floating navbar */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-20 bg-gradient-to-b from-[var(--br-bg)] via-[var(--br-bg)]/90 to-transparent"
      />

      {/* Bottom bar: the samples not tried yet (no typing in the demo) */}
      {!empty && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[var(--br-bg)] via-[var(--br-bg)]/95 to-transparent pt-10">
          <div className="pointer-events-auto mx-auto w-full max-w-[760px] px-4 pb-4">
            {remaining.length > 0 ? (
              <div className="flex flex-col items-center gap-2">
                <p className="text-[11px] font-medium text-neutral-500">Try another client message</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {remaining.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={thinking}
                      onClick={() => pick(sample)}
                      className="cursor-pointer rounded-full border border-neutral-200 bg-white px-4 py-2 text-[13px] font-medium text-neutral-800 shadow-[0_6px_20px_-12px_rgba(15,23,42,0.25)] transition-colors hover:border-neutral-300 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-[22px] border border-neutral-200 bg-white px-5 py-3 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)]">
                <p className="text-sm text-neutral-700">That&apos;s all three samples. Sign up to review your own client messages.</p>
                <button
                  type="button"
                  onClick={() => openAuth('signup')}
                  className="cursor-pointer rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
                >
                  Sign up free
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {nudgeOpen && authMode === null && (
          <PersonalizeNudge onSignUp={() => openAuth('signup')} onDismiss={() => setNudgeOpen(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {authMode && <AuthDialog mode={authMode} onClose={() => setAuthMode(null)} onSignedIn={onSignedIn} />}
      </AnimatePresence>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function EmptyState({ onPick }: { onPick: (sample: DemoSample) => void }) {
  return (
    <div className="flex flex-col items-center text-center">
      <ClarifiHexagon size={44} />
      <h1 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
        See what your client didn&apos;t say.
      </h1>
      <p className="mt-2 max-w-[480px] text-sm leading-relaxed text-pretty text-neutral-500">
        Pick a vague client message. Clarifi shows what is confirmed, what is unclear or missing, and writes the
        follow-up questions for you.
      </p>
      <div className="mt-8 grid w-full gap-2.5 sm:grid-cols-3">
        {DEMO_SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => onPick(sample)}
            className="flex cursor-pointer flex-col justify-start rounded-2xl border border-neutral-200 bg-white/60 px-4 py-3 text-left transition-colors hover:border-neutral-300 hover:bg-white"
          >
            <span className="text-[13px] font-medium text-neutral-900">{sample.label}</span>
            <span className="mt-1 line-clamp-3 text-xs leading-relaxed text-neutral-500">“{sample.text}”</span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-[11px] text-neutral-400">Free demo, nothing is saved.</p>
    </div>
  )
}

function ClientMessage({ text }: { text: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
      className="ml-auto w-fit max-w-[min(85%,640px)]"
    >
      <p className="mb-1 text-right font-mono text-[10px] font-medium tracking-wide text-neutral-400 uppercase">
        Client message
      </p>
      <div className="rounded-[22px] bg-neutral-200/70 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">
        {text}
      </div>
    </motion.div>
  )
}

function Thinking() {
  return (
    <div className="flex items-center gap-3" aria-label="Clarifi is reviewing the message">
      <ClarifiHexagon size={26} />
      <div className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="size-1.5 rounded-full bg-neutral-400"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
      <span className="text-xs text-neutral-500">Reviewing the brief…</span>
    </div>
  )
}

/** The answer: the workspace's own review board, editable draft and to-do trackers. */
function ClarifiAnswer({
  project,
  onMoveReviewItem,
  onUpdateDraft,
  onToggleTodo,
  onNeedsAccount,
}: {
  project: BriefProject
  onMoveReviewItem: (itemId: string, status: BriefItemStatus) => void
  onUpdateDraft: (patch: Partial<BriefProject>) => void
  onToggleTodo: (todoId: string, done: boolean) => void
  onNeedsAccount: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
      className="flex flex-col gap-6"
    >
      <SplitReviewStage
        project={project}
        splitPulseKey={1}
        allowEditWording={false}
        onReanalyzeText={onNeedsAccount}
        onMoveReviewItem={onMoveReviewItem}
      />
      <EditableDraftSection
        project={project}
        onUpdateDraft={onUpdateDraft}
        onOpenFormPreview={onNeedsAccount}
        onViewResponse={onNeedsAccount}
        onCopyFormLink={onNeedsAccount}
      />
      <ProjectTrackersSection project={project} onToggleTodo={onToggleTodo} />
      <p className="text-center text-xs text-neutral-500">
        Written for a generic web freelancer, and not saved.{' '}
        <button
          type="button"
          onClick={onNeedsAccount}
          className="cursor-pointer font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-700"
        >
          Sign up
        </button>{' '}
        to review your own client messages, tailored to your services and tone.
      </p>
    </motion.div>
  )
}

function PersonalizeNudge({ onSignUp, onDismiss }: { onSignUp: () => void; onDismiss: () => void }) {
  return (
    <motion.aside
      role="status"
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98 }}
      transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }}
      className="fixed top-20 right-4 left-4 z-30 mx-auto max-w-[340px] rounded-[22px] border border-neutral-200 bg-white/95 p-4 shadow-[0_18px_48px_-18px_rgba(15,23,42,0.3)] backdrop-blur-md sm:left-auto"
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="absolute top-2.5 right-2.5 cursor-pointer rounded-full p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
      >
        <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
      </button>
      <div className="flex items-start gap-3 pr-5">
        <ClarifiHexagon size={28} />
        <div>
          <p className="text-sm font-semibold">Try it on your own clients?</p>
          <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">
            Sign up to paste real client messages, get questions in your own tone, and save every brief.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onSignUp}
              className="cursor-pointer rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Sign up free
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </motion.aside>
  )
}

function AuthDialog({
  mode,
  onClose,
  onSignedIn,
}: {
  mode: AuthMode
  onClose: () => void
  onSignedIn: () => Promise<void>
}) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-3 py-16 sm:items-center sm:py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div aria-hidden className="fixed inset-0 bg-neutral-950/25 backdrop-blur-[3px]" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'signup' ? 'Sign up' : 'Log in'}
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.38 }}
        className="relative w-full max-w-[460px] rounded-[32px] border border-neutral-200 bg-white px-5 py-6 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.35)] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 cursor-pointer rounded-full p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
        >
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
        </button>
        <AuthPanel key={mode} initialMode={mode} onSignedIn={onSignedIn} />
      </motion.div>
    </motion.div>
  )
}

export default DemoChat
