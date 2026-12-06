import { HugeiconsIcon } from '@hugeicons/react'
import {
  CheckmarkCircle02Icon,
  Layers01Icon,
  Link02Icon,
  SparklesIcon,
  Task01Icon,
} from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { GlassActionButton, GlassBadge } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { toast } from '@/components/liquid-glass/glass-toast'
import { formatWhen } from '@/lib/format'
import type { BriefProject, TrackerCategory } from '@/types/brief'
import { TRACKER_CATEGORIES } from '@/types/brief'

interface ProjectTrackersSectionProps {
  project: BriefProject
  onToggleTodo: (todoId: string, done: boolean) => void
  /** Sends the reply to the server; rejects on failure. */
  onSubmitFollowUp: (replyText: string) => Promise<unknown>
  onOpenFormPreview: () => void
}

const CATEGORIES: readonly TrackerCategory[] = TRACKER_CATEGORIES

export function ProjectTrackersSection({
  project,
  onToggleTodo,
  onSubmitFollowUp,
  onOpenFormPreview,
}: ProjectTrackersSectionProps) {
  const [followUpText, setFollowUpText] = useState('')
  const [resetBtnKey, setResetBtnKey] = useState(0)

  const openTodoCount = project.todoItems.filter((t) => !t.done).length
  const totalCount = project.confirmedFacts.length + project.todoItems.length
  const clarityPct = totalCount
    ? Math.round(
        ((project.confirmedFacts.length + project.todoItems.filter((t) => t.done).length) /
          totalCount) *
          100,
      )
    : 100

  const confirmedFacts = project.confirmedFacts
  const factsByCategory = useMemo(() => {
    const map = new Map<TrackerCategory, typeof confirmedFacts>()
    CATEGORIES.forEach((c) => map.set(c, []))
    confirmedFacts.forEach((f) => {
      map.get(f.category)?.push(f)
    })
    return map
  }, [confirmedFacts])

  const pendingSubmissions = project.submissions.filter((s) => s.appliedRound === null)

  const handleFollowUp = async () => {
    if (!followUpText.trim()) {
      toast.warning('Paste the client follow-up response first')
      throw new Error('Empty follow-up')
    }
    try {
      await onSubmitFollowUp(followUpText.trim())
    } catch (error) {
      toast.error('Could not process the reply', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
      throw error
    }
    setFollowUpText('')
    setResetBtnKey((k) => k + 1)
  }

  const maxReached = project.iteration >= 2

  return (
    <section aria-label="Project Scope Trackers and Iterations" className="@container space-y-5">
      {/* Two Tracking Boxes */}
      <div className="grid grid-cols-1 gap-5 @[700px]:grid-cols-2">
        {/* TRACKER 1: Mentioned & Confirmed by Client */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, type: 'spring', bounce: 0, duration: 0.44 }}
          className="flex flex-col rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_18px_48px_-26px_rgba(0,0,0,0.1)] sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-black/[0.06] pb-4">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
                04A · Scope Covered
              </p>
              <h3 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight text-neutral-950">
                <HugeiconsIcon icon={Layers01Icon} className="size-4 text-emerald-600" />
                Mentioned & Confirmed
              </h3>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-emerald-800">
              {clarityPct}% clear
            </span>
          </div>

          <div className="panel-scroll max-h-[380px] flex-1 space-y-4 overflow-y-auto pr-1">
            {CATEGORIES.map((category) => {
              const items = factsByCategory.get(category) ?? []
              return (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-neutral-500 uppercase">
                      {category}
                    </span>
                    {items.length === 0 && (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] text-neutral-500">
                        To be confirmed
                      </span>
                    )}
                  </div>

                  {items.length > 0 ? (
                    <ul className="space-y-2">
                      {items.map((fact) => (
                        <li
                          key={fact.id}
                          className="rounded-2xl border border-emerald-500/20 bg-emerald-50/40 p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              <HugeiconsIcon
                                icon={CheckmarkCircle02Icon}
                                className="mt-0.5 size-4 shrink-0 text-emerald-600"
                              />
                              <div>
                                <p className="text-[13px] font-semibold text-neutral-900">
                                  {fact.label}
                                </p>
                                <p className="mt-0.5 text-xs text-neutral-600">{fact.detail}</p>
                                {fact.quote && (
                                  <p className="mt-1 font-mono text-[10px] text-emerald-800">
                                    “{fact.quote}”
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] text-neutral-500 ring-1 ring-black/[0.06]">
                              {fact.round === 0 ? 'Initial' : `R${fact.round}`}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-black/[0.08] bg-neutral-50/60 px-3.5 py-2.5 text-xs text-neutral-400">
                      No confirmed details yet — flagged in To-Do checklist.
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </motion.div>

        {/* TRACKER 2: To-Do List of What Still Needs to Be Known */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, type: 'spring', bounce: 0, duration: 0.44 }}
          className="flex flex-col rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_18px_48px_-26px_rgba(0,0,0,0.1)] sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-black/[0.06] pb-4">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
                04B · Open Gaps To-Do
              </p>
              <h3 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight text-neutral-950">
                <HugeiconsIcon icon={Task01Icon} className="size-4 text-amber-600" />
                Still Needed to Lock Scope
              </h3>
            </div>
            <span className="rounded-full bg-neutral-100 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-neutral-700">
              {openTodoCount} open
            </span>
          </div>

          <div className="panel-scroll max-h-[380px] flex-1 space-y-2.5 overflow-y-auto pr-1">
            {project.todoItems.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-50/40 p-6 text-center">
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  className="size-7 text-emerald-600"
                />
                <p className="mt-2 text-sm font-semibold text-neutral-900">
                  All scope gaps resolved
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Your brief is ready for proposal or kickoff.
                </p>
              </div>
            ) : (
              project.todoItems.map((todo) => (
                <div
                  key={todo.id}
                  className={`rounded-2xl border p-3.5 transition-all duration-150 ${
                    todo.done
                      ? 'border-black/[0.05] bg-neutral-50/70 opacity-65'
                      : todo.severity === 'missing'
                        ? 'border-rose-500/20 bg-rose-50/35'
                        : 'border-amber-400/30 bg-amber-50/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`min-w-0 flex-1 ${
                        todo.done ? '[&_label>span]:line-through [&_label>span]:text-neutral-400' : ''
                      }`}
                    >
                      <Checkbox
                        size="sm"
                        color={todo.severity === 'missing' ? '#e11d48' : '#d97706'}
                        label={todo.task}
                        checked={todo.done}
                        onChange={(checked) => onToggleTodo(todo.id, checked)}
                      />
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-7">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                            todo.severity === 'missing'
                              ? 'bg-rose-500/12 text-rose-800'
                              : 'bg-amber-400/25 text-amber-900'
                          }`}
                        >
                          {todo.severity === 'missing' ? 'Missing' : 'Unclear'}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-500 uppercase">
                          {todo.priority} priority
                        </span>
                        {todo.linkedQuote && (
                          <span className="font-mono text-[10px] text-neutral-400">
                            from “{todo.linkedQuote}”
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>

      {/* Follow-Up & Iteration Engine (Max 2 Iterations per Project) */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.24, type: 'spring', bounce: 0, duration: 0.44 }}
        className="relative overflow-hidden rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_18px_48px_-26px_rgba(0,0,0,0.12)] sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
          <div>
            <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
              05 · Follow-up & Iteration (Max 2 Rounds)
            </p>
            <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-neutral-950 sm:text-xl">
              Process Client’s Reply & Update Context
            </h3>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-black/[0.08] bg-neutral-50 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-neutral-800">
              Iteration {project.iteration} / 2
            </span>
            {maxReached && (
              <div className="relative">
                <GlassBadge className="bg-emerald-600 text-white" dotColor="#a7f3d0">
                  Final
                </GlassBadge>
              </div>
            )}
          </div>
        </div>

        {/* Previous Follow-up History */}
        {project.followUps.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {project.followUps.map((f) => (
              <div
                key={f.round}
                className="rounded-2xl border border-black/[0.06] bg-neutral-50/70 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-neutral-500">
                  <span>
                    Round {f.round} · {f.source === 'client_form' ? 'Client form answers' : 'Client reply'}
                  </span>
                  <span>
                    {formatWhen(f.timestamp)} · +{f.resolvedCount} resolved
                  </span>
                </div>
                <p className="mt-1.5 text-sm whitespace-pre-wrap text-neutral-800">“{f.clientReply}”</p>
                {f.summaryNote && <p className="mt-1 text-xs text-neutral-500">{f.summaryNote}</p>}
              </div>
            ))}
          </div>
        )}

        {maxReached ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-50/40 p-4">
            <div className="flex items-center gap-2.5">
              <HugeiconsIcon icon={SparklesIcon} className="size-5 text-emerald-700" />
              <div>
                <p className="text-sm font-semibold text-neutral-950">
                  Maximum 2 follow-up iterations reached for this brief.
                </p>
                <p className="text-xs text-neutral-600">
                  Copy the finalized verified brief above or start a new client brief for the next phase.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="followup-reply-input"
                className="text-xs font-medium text-neutral-700"
              >
                Paste the client’s Round {project.iteration + 1} reply or form answers:
              </label>
              <button
                type="button"
                onClick={onOpenFormPreview}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
              >
                <HugeiconsIcon icon={Link02Icon} className="size-3" />
                {pendingSubmissions.length
                  ? `${pendingSubmissions.length} form answer${pendingSubmissions.length > 1 ? 's' : ''} waiting`
                  : 'Client form & answers'}
              </button>
            </div>

            <textarea
              id="followup-reply-input"
              rows={3}
              value={followUpText}
              onChange={(e) => setFollowUpText(e.target.value)}
              placeholder="e.g., We need 5 pages total, target launch is May 15, we'll supply all copy and photos, and our budget is $5,000..."
              className="w-full resize-none rounded-2xl border border-black/[0.08] bg-neutral-50/70 p-4 text-sm leading-relaxed text-neutral-900 outline-none focus:border-black/20 focus:bg-white"
            />

            <div className="flex justify-end">
              <GlassActionButton
                aria-label={`Process Round ${project.iteration + 1}/2 Reply`}
                resetKey={resetBtnKey}
                size="md"
                material="tinted"
                className="bg-neutral-950 text-white"
                pendingLabel="Updating context"
                successLabel={`Round ${project.iteration + 1} applied`}
                resetAfter={1200}
                onAction={handleFollowUp}
                onActionError={() => setResetBtnKey((k) => k + 1)}
              >
                {`Process Round ${project.iteration + 1}/2 Reply`}
              </GlassActionButton>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  )
}
