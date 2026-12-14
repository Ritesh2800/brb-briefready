import { HugeiconsIcon } from '@hugeicons/react'
import { Add01Icon, ArrowRight01Icon, Delete02Icon, Message02Icon } from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import {
  createConfirm,
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { hasPendingAnswers } from '@/lib/questionnaire'
import type { BriefProject } from '@/types/brief'

interface HistoryGalleryViewProps {
  projects: BriefProject[]
  activeId: string
  onOpenProject: (id: string) => void
  onNewBrief: () => void
  onDeleteProject: (id: string) => void
  onViewResponse: (project: BriefProject) => void
}

const DAY_MS = 86_400_000

function timeOf(iso: string) {
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? 0 : t
}

/** The heading a brief is listed under, from when it was last updated. */
function groupLabel(time: number, now: Date) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (time >= startOfToday) return 'Today'
  if (time >= startOfToday - DAY_MS) return 'Yesterday'
  if (time >= startOfToday - 7 * DAY_MS) return 'Previous 7 days'
  if (time >= startOfToday - 30 * DAY_MS) return 'Previous 30 days'
  const date = new Date(time)
  return date.toLocaleDateString(undefined, {
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** The time column: just the time for today and yesterday (the heading says the day), else the date. */
function rowWhen(time: number, label: string) {
  const date = new Date(time)
  if (label === 'Today' || label === 'Yesterday') {
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  }
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** Project History: every brief on its own line, newest first, under date headings. */
export function HistoryGalleryView({
  projects,
  activeId,
  onOpenProject,
  onNewBrief,
  onDeleteProject,
  onViewResponse,
}: HistoryGalleryViewProps) {
  // Same confirmation as the sidebar: deleting also removes the brief's files and client answers.
  const [confirmDelete] = useState(() => createConfirm())
  const [target, setTarget] = useState<BriefProject | null>(null)

  const groups = useMemo(() => {
    const now = new Date()
    const sorted = [...projects].sort((a, b) => timeOf(b.updatedAt) - timeOf(a.updatedAt))
    const out: { label: string; rows: { project: BriefProject; time: number }[] }[] = []
    for (const project of sorted) {
      const time = timeOf(project.updatedAt)
      const label = groupLabel(time, now)
      const last = out.at(-1)
      if (last?.label === label) last.rows.push({ project, time })
      else out.push({ label, rows: [{ project, time }] })
    }
    return out
  }, [projects])

  const askDelete = async (project: BriefProject) => {
    setTarget(project)
    if (await confirmDelete()) onDeleteProject(project.id)
  }

  let rowIndex = 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
      className="mx-auto w-full max-w-4xl px-4 pt-24 pb-16 sm:px-8"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-neutral-400 uppercase dark:text-neutral-500">
            Conversation Archive
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl dark:text-white">
            All Client Briefs ({projects.length})
          </h1>
        </div>

        <GlassButton
          size="md"
          material="tinted"
          className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
          icon={<HugeiconsIcon icon={Add01Icon} />}
          iconPosition="start"
          onClick={onNewBrief}
        >
          New Brief
        </GlassButton>
      </div>

      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h2 className="mb-2 px-1 font-mono text-[11px] font-medium tracking-wide text-neutral-400 uppercase dark:text-neutral-500">
              {group.label}
            </h2>
            <ul className="lg3d-stage divide-y divide-black/[0.05] overflow-hidden rounded-[22px] dark:divide-white/[0.07]">
              {group.rows.map(({ project: p, time }) => {
                const isCurrent = p.id === activeId
                const openCount = p.todoItems.filter((t) => !t.done).length
                const waiting = hasPendingAnswers(p)
                const delay = Math.min(rowIndex++, 12) * 0.025
                return (
                  <motion.li
                    key={p.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1], delay }}
                    className={`group flex items-center gap-2 pr-2 transition-colors duration-150 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] ${
                      isCurrent ? 'bg-black/[0.035] dark:bg-white/[0.05]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-4 text-left outline-none focus-visible:bg-black/[0.04] dark:focus-visible:bg-white/[0.06]"
                    >
                      <span
                        aria-hidden
                        className={`size-2 shrink-0 rounded-full ${
                          p.stage === 'composer'
                            ? 'bg-neutral-300 dark:bg-neutral-600'
                            : p.iteration === 2 || openCount === 0
                              ? 'bg-emerald-500'
                              : 'bg-amber-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-baseline gap-2">
                          <span className="truncate text-sm font-medium text-neutral-950 dark:text-white">
                            {p.title}
                          </span>
                          {p.clientName && (
                            <span className="hidden shrink-0 truncate text-xs text-neutral-500 sm:inline dark:text-neutral-400">
                              {p.clientName}
                            </span>
                          )}
                          {isCurrent && (
                            <span className="shrink-0 rounded-full bg-sky-500/10 px-1.5 py-px font-mono text-[10px] text-sky-700 dark:text-sky-300">
                              Open
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {p.originalText || 'Empty draft, waiting for a client message'}
                        </span>
                      </span>
                      <span className="hidden shrink-0 font-mono text-[11px] text-neutral-400 tabular-nums md:inline dark:text-neutral-500">
                        {p.stage === 'composer' ? 'Draft' : `${p.confirmedFacts.length} confirmed · ${openCount} to-do`}
                      </span>
                      <span className="shrink-0 rounded-full border border-black/[0.07] bg-neutral-50 px-2 py-0.5 font-mono text-[10px] text-neutral-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-300">
                        {p.stage === 'composer' ? 'Draft' : `${p.iteration}/2`}
                      </span>
                      <span className="w-16 shrink-0 text-right font-mono text-[11px] text-neutral-400 tabular-nums dark:text-neutral-500">
                        {rowWhen(time, group.label)}
                      </span>
                    </button>

                    {waiting && (
                      <button
                        type="button"
                        onClick={() => onViewResponse(p)}
                        title="View the client's answers"
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <HugeiconsIcon icon={Message02Icon} className="size-3.5" />
                        <span className="hidden sm:inline">Answers</span>
                      </button>
                    )}
                    {projects.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Delete ${p.title}`}
                        onClick={() => void askDelete(p)}
                        className="shrink-0 cursor-pointer rounded-full p-1.5 text-neutral-400 transition-[opacity,color,background-color] hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
                      </button>
                    )}
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      aria-hidden
                      className="size-4 shrink-0 text-neutral-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-neutral-500 dark:text-neutral-600"
                    />
                  </motion.li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <GlassDialog alert controller={confirmDelete.controller}>
        <GlassDialogContent>
          <GlassDialogTitle>Delete this brief?</GlassDialogTitle>
          <GlassDialogDescription>
            “{target?.title}”, its follow-up history, files and client answers will be removed.
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose variant="destructive" value="confirm">
              Delete
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </motion.div>
  )
}
