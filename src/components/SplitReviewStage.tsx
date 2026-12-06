import { HugeiconsIcon } from '@hugeicons/react'
import {
  Alert02Icon,
  CheckmarkCircle02Icon,
  File01Icon,
  HelpCircleIcon,
  Image01Icon,
  PencilEdit02Icon,
  RefreshIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'

import { GlassCard, GlassTabs } from '@/components/liquid-glass'
import type { BriefItemStatus, BriefProject, TextHighlight } from '@/types/brief'

interface SplitReviewStageProps {
  project: BriefProject
  splitPulseKey: number
  onReanalyzeText: (nextText: string) => void
  onReplaySplit: () => void
}

type ReviewFilter = 'all' | BriefItemStatus

// Calibrated from liquid-glass/engine.ts GOOEY & SPRINGS constants
const GOOEY_SPLIT_SPRING = {
  type: 'spring' as const,
  stiffness: 185, // mirrors GOOEY.openSpeed (~11-13 rad/s feel)
  damping: 22,
  mass: 1.05,
}

const STATUS_STYLE: Record<
  BriefItemStatus,
  { badge: string; dot: string; label: string; border: string; bg: string }
> = {
  confirmed: {
    badge: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/25',
    dot: 'bg-emerald-500',
    label: 'Confirmed',
    border: 'border-emerald-500/25',
    bg: 'bg-emerald-50/45',
  },
  unclear: {
    badge: 'bg-amber-400/20 text-amber-900 border-amber-500/30',
    dot: 'bg-amber-500',
    label: 'Unclear',
    border: 'border-amber-400/35',
    bg: 'bg-amber-50/45',
  },
  missing: {
    badge: 'bg-rose-500/12 text-rose-800 border-rose-500/25',
    dot: 'bg-rose-500',
    label: 'Missing',
    border: 'border-rose-500/25',
    bg: 'bg-rose-50/40',
  },
}

function renderHighlightedOriginal(
  text: string,
  highlights: TextHighlight[],
  activeReviewId: string | null,
  onSelectReview: (id: string | null) => void,
): ReactNode {
  if (!highlights.length) return text
  const parts: ReactNode[] = []
  let cursor = 0

  highlights.forEach((h) => {
    if (h.start > cursor) {
      parts.push(text.slice(cursor, h.start))
    }
    const isActive = activeReviewId === h.reviewId
    const cls =
      h.status === 'confirmed'
        ? `bg-emerald-500/16 text-emerald-950 decoration-emerald-500/60 ${
            isActive ? 'ring-2 ring-emerald-500/50 bg-emerald-500/25' : ''
          }`
        : `bg-amber-300/35 text-amber-950 decoration-amber-500/70 ${
            isActive ? 'ring-2 ring-amber-500/60 bg-amber-300/55' : ''
          }`

    parts.push(
      <mark
        key={h.id}
        title={h.reason}
        onMouseEnter={() => onSelectReview(h.reviewId)}
        onMouseLeave={() => onSelectReview(null)}
        onClick={() => onSelectReview(isActive ? null : h.reviewId)}
        className={`cursor-pointer rounded-md px-1 py-0.5 underline decoration-2 underline-offset-4 transition-all duration-150 ${cls}`}
      >
        {text.slice(h.start, h.end)}
      </mark>,
    )
    cursor = h.end
  })

  if (cursor < text.length) {
    parts.push(text.slice(cursor))
  }
  return parts
}

export function SplitReviewStage({
  project,
  splitPulseKey,
  onReanalyzeText,
  onReplaySplit,
}: SplitReviewStageProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null)
  const [editingOriginal, setEditingOriginal] = useState(false)
  const [draftOriginal, setDraftOriginal] = useState(project.originalText)
  const [splitting, setSplitting] = useState(true)

  // End the Liquid Glass Gooey Split bridge animation cleanly after initial mount
  useEffect(() => {
    const timer = window.setTimeout(() => setSplitting(false), 620)
    return () => window.clearTimeout(timer)
  }, [])

  const counts = {
    all: project.reviewItems.length,
    confirmed: project.reviewItems.filter((r) => r.status === 'confirmed').length,
    unclear: project.reviewItems.filter((r) => r.status === 'unclear').length,
    missing: project.reviewItems.filter((r) => r.status === 'missing').length,
  }

  const visibleItems =
    filter === 'all'
      ? project.reviewItems
      : project.reviewItems.filter((r) => r.status === filter)

  return (
    <section aria-label="Split Brief Review" className="@container relative w-full">
      {/* Header strip above split cards */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 sm:text-3xl">
              {project.title}
            </h1>
            <span className="rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-neutral-600">
              Round {project.iteration}/2
            </span>
          </div>
          <p className="mt-0.5 text-sm text-neutral-500">
            {project.clientName ? `${project.clientName} · ` : ''}Hover or click any highlighted quote on either side to inspect
          </p>
          <p className="mt-1 font-mono text-[11px] text-neutral-400">
            {project.analysisEngine === 'ai'
              ? `AI review (${project.analysisMeta.model ?? 'Nemotron'}) · every quote verified against the client's text${
                  project.analysisMeta.droppedQuotes
                    ? ` · ${project.analysisMeta.droppedQuotes} unverifiable quote${project.analysisMeta.droppedQuotes > 1 ? 's' : ''} discarded`
                    : ''
                }`
              : project.analysisEngine === 'rules'
                ? `Rule-based review (AI unavailable${project.analysisMeta.fallbackReason ? `: ${project.analysisMeta.fallbackReason}` : ''})`
                : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onReplaySplit}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:border-black/20 hover:text-neutral-950"
        >
          <HugeiconsIcon icon={RefreshIcon} className="size-3.5" />
          Replay split animation
        </button>
      </div>

      {/* Legend Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-2xl border border-black/[0.06] bg-white/80 px-4 py-2.5 text-xs text-neutral-600">
        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
          <span className="size-2.5 rounded-full bg-emerald-500" />
          Green: Confirmed requirement ({counts.confirmed})
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-amber-800">
          <span className="size-2.5 rounded-full bg-amber-500" />
          Yellow: Vague / Unclear term ({counts.unclear})
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-rose-800">
          <span className="size-2.5 rounded-full bg-rose-500" />
          Red: Missing decision ({counts.missing})
        </span>
      </div>

      {/* Split Stage with GlassSelect/GlassPopup-inspired Gooey Neck Bridge + GlassCard Rim */}
      <div className="relative grid grid-cols-1 gap-5 @[700px]:grid-cols-2">
        {/* Gooey Liquid Bridge between cards during split transition */}
        <AnimatePresence>
          {splitting && (
            <motion.div
              key={`bridge-${splitPulseKey}`}
              aria-hidden
              initial={{ opacity: 0.95, scaleX: 1.45, scaleY: 1 }}
              animate={{ opacity: 0, scaleX: 0.15, scaleY: 0.25 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute top-1/2 left-1/2 z-30 hidden h-24 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 bg-white/85 shadow-[0_12px_40px_rgba(0,0,0,0.12)] backdrop-blur-xl @[700px]:block"
            />
          )}
        </AnimatePresence>

        {/* LEFT CARD: Original Client Response */}
        <motion.div
          key={`left-${splitPulseKey}-${project.id}`}
          initial={{ opacity: 0.4, x: 48, scale: 0.94, filter: 'blur(4px)' }}
          animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
          transition={GOOEY_SPLIT_SPRING}
          className="h-full"
        >
          <GlassCard
            live={splitting}
            tint={0.92}
            blur={4}
            className="flex h-full flex-col rounded-[28px] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
                  01 · Original Client Message
                </p>
                <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-neutral-950">
                  Client Request (Quoted)
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!editingOriginal) setDraftOriginal(project.originalText)
                  setEditingOriginal((prev) => !prev)
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
              >
                <HugeiconsIcon icon={PencilEdit02Icon} className="size-3.5" />
                {editingOriginal ? 'Cancel' : 'Edit wording'}
              </button>
            </div>

            <div className="flex-1 rounded-2xl border border-black/[0.06] bg-white/95 p-4 sm:p-5">
              {editingOriginal ? (
                <div className="flex flex-col gap-3">
                  <textarea
                    rows={7}
                    value={draftOriginal}
                    onChange={(e) => setDraftOriginal(e.target.value)}
                    className="w-full resize-y rounded-xl border border-black/[0.08] bg-neutral-50/70 p-3 text-sm leading-relaxed text-neutral-900 outline-none focus:ring-2 focus:ring-sky-500/40"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOriginal(false)
                        if (draftOriginal.trim()) onReanalyzeText(draftOriginal.trim())
                      }}
                      className="cursor-pointer rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                    >
                      Re-audit brief
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[15px] leading-[1.75] whitespace-pre-wrap text-neutral-800">
                  {renderHighlightedOriginal(
                    project.originalText,
                    project.highlights,
                    activeReviewId,
                    setActiveReviewId,
                  )}
                </p>
              )}
            </div>

            {/* Attached files & Guided guardrails footer */}
            <div className="mt-4 flex flex-col gap-2.5">
              {project.attachments.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-neutral-400">Attachments:</span>
                  {project.attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                    >
                      <HugeiconsIcon
                        icon={att.kind === 'image' ? Image01Icon : File01Icon}
                        className="size-3 text-neutral-500"
                      />
                      {att.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 text-[11px] text-neutral-500">
                <span className="rounded-full bg-black/[0.04] px-2.5 py-0.5">
                  Pricing: {project.guidedAnswers.pricingModel}
                </span>
                <span className="rounded-full bg-black/[0.04] px-2.5 py-0.5">
                  Copy: {project.guidedAnswers.contentOwner}
                </span>
                <span className="rounded-full bg-black/[0.04] px-2.5 py-0.5">
                  Revisions: {project.guidedAnswers.revisionRounds}
                </span>
              </div>
            </div>
          </GlassCard>
        </motion.div>

        {/* RIGHT CARD: Analyzed Review Summary */}
        <motion.div
          key={`right-${splitPulseKey}-${project.id}`}
          initial={{ opacity: 0.4, x: -48, scale: 0.94, filter: 'blur(4px)' }}
          animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
          transition={GOOEY_SPLIT_SPRING}
          className="h-full"
        >
          <GlassCard
            live={splitting}
            tint={0.92}
            blur={4}
            className="flex h-full flex-col rounded-[28px] p-5 sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
                  02 · Analyzed Audit Summary
                </p>
                <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-neutral-950">
                  Confirmed vs. Unclear vs. Missing
                </h2>
              </div>

              <GlassTabs
                aria-label="Filter review items"
                size="sm"
                value={filter}
                onValueChange={(v) => setFilter(v as ReviewFilter)}
                options={[
                  { value: 'all', label: `All (${counts.all})` },
                  { value: 'confirmed', label: `Green (${counts.confirmed})` },
                  { value: 'unclear', label: `Yellow (${counts.unclear})` },
                  { value: 'missing', label: `Red (${counts.missing})` },
                ]}
              />
            </div>

            {/* Staggered Audit List (mirrors GlassPopup itemsGap: 0.06s arrival) */}
            <div className="panel-scroll max-h-[420px] flex-1 space-y-2.5 overflow-y-auto pr-1">
              {visibleItems.map((item, idx) => {
                const st = STATUS_STYLE[item.status]
                const isActive = activeReviewId === item.id
                const Icon =
                  item.status === 'confirmed'
                    ? CheckmarkCircle02Icon
                    : item.status === 'unclear'
                      ? HelpCircleIcon
                      : Alert02Icon

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.14 + idx * 0.045,
                      duration: 0.24,
                      ease: [0.2, 0.8, 0.2, 1],
                    }}
                    onMouseEnter={() => setActiveReviewId(item.id)}
                    onMouseLeave={() => setActiveReviewId(null)}
                    className={`rounded-2xl border p-3.5 transition-all duration-150 ${st.border} ${st.bg} ${
                      isActive ? 'ring-2 ring-neutral-900/20 shadow-sm' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <HugeiconsIcon
                          icon={Icon}
                          className={`size-4 shrink-0 ${
                            item.status === 'confirmed'
                              ? 'text-emerald-600'
                              : item.status === 'unclear'
                                ? 'text-amber-600'
                                : 'text-rose-600'
                          }`}
                        />
                        <h3 className="text-[13px] font-semibold text-neutral-950">{item.title}</h3>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${st.badge}`}
                      >
                        {st.label}
                      </span>
                    </div>

                    {item.quote && (
                      <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 font-mono text-[11px] text-neutral-700">
                        Quoted: “{item.quote}”
                      </p>
                    )}

                    <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                      {item.explanation}
                    </p>
                  </motion.div>
                )
              })}
            </div>
          </GlassCard>
        </motion.div>
      </div>
    </section>
  )
}
