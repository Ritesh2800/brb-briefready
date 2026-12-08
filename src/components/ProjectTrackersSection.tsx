import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon, CheckmarkCircle02Icon, Layers01Icon, Task01Icon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'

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

/** A tracker's header row: a button that opens and closes it like a dropdown. */
function TrackerHeader({
  open,
  onToggle,
  controls,
  icon,
  title,
  badge,
}: {
  open: boolean
  onToggle: () => void
  controls: string
  icon: ReactNode
  title: string
  badge: ReactNode
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={`flex w-full cursor-pointer items-center justify-between gap-3 text-left transition-[margin,padding] duration-200 ${
        open ? 'mb-5 border-b border-black/[0.06] pb-4 dark:border-white/[0.08]' : ''
      }`}
    >
      <h3 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
        {icon}
        {title}
      </h3>
      <span className="flex shrink-0 items-center gap-2.5">
        {badge}
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          className={`size-4 text-neutral-500 transition-transform duration-200 dark:text-neutral-400 ${open ? 'rotate-180' : ''}`}
        />
      </span>
    </button>
  )
}

/** Expands / collapses a tracker body with a height animation. */
function Collapse({ open, id, children }: { open: boolean; id: string; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          key="body"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function ProjectTrackersSection({ project, onToggleTodo }: ProjectTrackersSectionProps) {
  // Both trackers start closed; the freelancer opens the one they need.
  const [factsOpen, setFactsOpen] = useState(false)
  const [todosOpen, setTodosOpen] = useState(false)
  const factsId = `trackers-facts-${project.id}`
  const todosId = `trackers-todos-${project.id}`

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
      <div className="grid grid-cols-1 items-start gap-5 @[700px]:grid-cols-2">
        {/* TRACKER 1: Mentioned & Confirmed by Client */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, type: 'spring', bounce: 0, duration: 0.42 }}
          className="lg3d-stage flex flex-col overflow-hidden rounded-[28px] p-6 sm:p-7"
        >
          <TrackerHeader
            open={factsOpen}
            onToggle={() => setFactsOpen((o) => !o)}
            controls={factsId}
            icon={<HugeiconsIcon icon={Layers01Icon} className="size-4 text-emerald-600 dark:text-emerald-400" />}
            title="Mentioned & Confirmed"
            badge={
              <span className="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                {clarityPct}% clear
              </span>
            }
          />

          <Collapse open={factsOpen} id={factsId}>
            <div className="flex-1 space-y-5">
              {CATEGORIES.map((category) => {
                const items = factsByCategory.get(category) ?? []
                return (
                  <div key={category} className="space-y-2.5">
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
                      <ul className="space-y-3">
                        {items.map((fact) => (
                          <li
                            key={fact.id}
                            className="lg3d-tile-emerald rounded-[20px] p-4 transition-transform duration-150 hover:-translate-y-[1px]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5">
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
                                    <p className="mt-1.5 font-mono text-[10px] text-emerald-800 dark:text-emerald-300">
                                      “{fact.quote}”
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-[10px] text-neutral-600 ring-1 ring-black/[0.06] dark:bg-white/10 dark:text-neutral-200 dark:ring-white/10">
                                {fact.round === 0 ? 'Initial' : `R${fact.round}`}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="rounded-2xl border border-black/[0.06] bg-neutral-50/70 px-4 py-3 text-xs text-neutral-400 dark:border-white/[0.07] dark:bg-white/[0.025] dark:text-neutral-500">
                        No confirmed details yet — flagged in To-Do checklist.
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </Collapse>
        </motion.div>

        {/* TRACKER 2: To-Do List of What Still Needs to Be Known */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, type: 'spring', bounce: 0, duration: 0.42 }}
          className="lg3d-stage flex flex-col overflow-hidden rounded-[28px] p-6 sm:p-7"
        >
          <TrackerHeader
            open={todosOpen}
            onToggle={() => setTodosOpen((o) => !o)}
            controls={todosId}
            icon={<HugeiconsIcon icon={Task01Icon} className="size-4 text-amber-600 dark:text-amber-400" />}
            title="Still Needed to Lock Scope"
            badge={
              <span className="rounded-full bg-neutral-100 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
                {openTodoCount} open
              </span>
            }
          />

          <Collapse open={todosOpen} id={todosId}>
            <div className="flex-1 space-y-3">
              {project.todoItems.length === 0 ? (
                <div className="lg3d-tile-emerald flex h-44 flex-col items-center justify-center rounded-[20px] p-6 text-center">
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
                    className={`rounded-[20px] p-4 transition-all duration-150 ${
                      todo.done
                        ? 'border border-black/[0.05] bg-neutral-50/70 opacity-60 dark:border-white/[0.06] dark:bg-white/[0.02]'
                        : todo.severity === 'missing'
                          ? 'lg3d-tile-rose hover:-translate-y-[1px]'
                          : 'lg3d-tile-amber hover:-translate-y-[1px]'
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
          </Collapse>
        </motion.div>
      </div>
    </section>
  )
}
