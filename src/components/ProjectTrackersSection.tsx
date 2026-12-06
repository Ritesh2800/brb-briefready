import { HugeiconsIcon } from '@hugeicons/react'
import { CheckmarkCircle02Icon, Layers01Icon, Task01Icon } from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useMemo } from 'react'

import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import type { BriefProject, TrackerCategory } from '@/types/brief'

interface ProjectTrackersSectionProps {
  project: BriefProject
  onToggleTodo: (todoId: string, done: boolean) => void
}

const CATEGORIES: TrackerCategory[] = [
  'Goals & Audience',
  'Deliverables & Scope',
  'Timeline & Dates',
  'Constraints & Assets',
]

export function ProjectTrackersSection({ project, onToggleTodo }: ProjectTrackersSectionProps) {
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

  return (
    <section aria-label="Project Scope Trackers" className="@container">
      <div className="grid grid-cols-1 gap-5 @[700px]:grid-cols-2">
        {/* TRACKER 1: Mentioned & Confirmed by Client */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, type: 'spring', bounce: 0, duration: 0.42 }}
          className="br-card-shadow flex flex-col overflow-hidden rounded-[26px] border border-black/[0.07] bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#0d0e10]"
        >
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-black/[0.06] pb-3.5 dark:border-white/[0.08]">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                04A · Scope Covered
              </p>
              <h3 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
                <HugeiconsIcon icon={Layers01Icon} className="size-4 text-emerald-600 dark:text-emerald-400" />
                Mentioned & Confirmed
              </h3>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              {clarityPct}% clear
            </span>
          </div>

          <div className="flex-1 space-y-4">
            {CATEGORIES.map((category) => {
              const items = factsByCategory.get(category) ?? []
              return (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-neutral-500 uppercase dark:text-neutral-400">
                      {category}
                    </span>
                    {items.length === 0 && (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] text-neutral-500 dark:bg-white/[0.06] dark:text-neutral-400">
                        To be confirmed
                      </span>
                    )}
                  </div>

                  {items.length > 0 ? (
                    <ul className="space-y-2">
                      {items.map((fact) => (
                        <li
                          key={fact.id}
                          className="rounded-2xl border border-emerald-500/20 bg-emerald-50/40 p-3 dark:border-emerald-500/25 dark:bg-emerald-950/25"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              <HugeiconsIcon
                                icon={CheckmarkCircle02Icon}
                                className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                              />
                              <div>
                                <p className="text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                                  {fact.label}
                                </p>
                                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                                  {fact.detail}
                                </p>
                                {fact.quote && (
                                  <p className="mt-1 font-mono text-[10px] text-emerald-800 dark:text-emerald-300">
                                    “{fact.quote}”
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] text-neutral-500 ring-1 ring-black/[0.06] dark:bg-white/10 dark:text-neutral-300 dark:ring-white/10">
                              {fact.round === 0 ? 'Initial' : `R${fact.round}`}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-black/[0.08] bg-neutral-50/60 px-3.5 py-2.5 text-xs text-neutral-400 dark:border-white/10 dark:bg-white/[0.02] dark:text-neutral-500">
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
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, type: 'spring', bounce: 0, duration: 0.42 }}
          className="br-card-shadow flex flex-col overflow-hidden rounded-[26px] border border-black/[0.07] bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#0d0e10]"
        >
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-black/[0.06] pb-3.5 dark:border-white/[0.08]">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                04B · Open Gaps To-Do
              </p>
              <h3 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
                <HugeiconsIcon icon={Task01Icon} className="size-4 text-amber-600 dark:text-amber-400" />
                Still Needed to Lock Scope
              </h3>
            </div>
            <span className="rounded-full bg-neutral-100 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
              {openTodoCount} open
            </span>
          </div>

          <div className="flex-1 space-y-2.5">
            {project.todoItems.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-50/40 p-6 text-center dark:border-emerald-500/25 dark:bg-emerald-950/25">
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  className="size-7 text-emerald-600 dark:text-emerald-400"
                />
                <p className="mt-2 text-sm font-semibold text-neutral-900 dark:text-white">
                  All scope gaps resolved
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Your brief is ready for proposal or kickoff.
                </p>
              </div>
            ) : (
              project.todoItems.map((todo) => (
                <div
                  key={todo.id}
                  className={`rounded-2xl border p-3.5 transition-all duration-150 ${
                    todo.done
                      ? 'border-black/[0.05] bg-neutral-50/70 opacity-65 dark:border-white/[0.06] dark:bg-white/[0.02]'
                      : todo.severity === 'missing'
                        ? 'border-rose-500/20 bg-rose-50/35 dark:border-rose-500/25 dark:bg-rose-950/20'
                        : 'border-amber-400/30 bg-amber-50/35 dark:border-amber-500/25 dark:bg-amber-950/20'
                  }`}
                >
                  <div
                    className={`min-w-0 flex-1 ${
                      todo.done
                        ? '[&_label>span]:line-through [&_label>span]:text-neutral-400 dark:[&_label>span]:text-neutral-500'
                        : ''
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
                            ? 'bg-rose-500/12 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-amber-400/25 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                        }`}
                      >
                        {todo.severity === 'missing' ? 'Missing' : 'Unclear'}
                      </span>
                      {todo.linkedQuote && (
                        <span className="font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                          from “{todo.linkedQuote}”
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>
    </section>
  )
}
