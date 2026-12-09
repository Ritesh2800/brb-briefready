import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  ArrowRight02Icon,
  Delete02Icon,
  File01Icon,
  Message02Icon,
} from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useState } from 'react'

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

  const askDelete = async (project: BriefProject) => {
    setTarget(project)
    if (await confirmDelete()) onDeleteProject(project.id)
  }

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

      <div className="grid gap-5 sm:grid-cols-2">
        {projects.map((p) => {
          const isCurrent = p.id === activeId
          const openCount = p.todoItems.filter((t) => !t.done).length
          return (
            <div
              key={p.id}
              className={`lg3d-stage flex flex-col justify-between rounded-[26px] p-6 transition-transform duration-150 hover:-translate-y-[1px] ${
                isCurrent ? 'ring-1 ring-black/15 dark:ring-white/25' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-full bg-neutral-100 text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
                      <HugeiconsIcon icon={File01Icon} className="size-4" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                        {p.title}
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {p.clientName}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-black/[0.07] bg-neutral-50 px-2.5 py-0.5 font-mono text-[10px] text-neutral-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-300">
                    {p.stage === 'composer' ? 'Draft' : `Round ${p.iteration}/2`}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {p.originalText || 'Empty brief draft — ready for client message.'}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3.5 dark:border-white/[0.08]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
                    {p.confirmedFacts.length} confirmed · {openCount} to-do
                  </span>
                  {hasPendingAnswers(p) && (
                    <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                      Answers waiting
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasPendingAnswers(p) && (
                    <GlassButton
                      size="sm"
                      material="clear"
                      className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                      icon={<HugeiconsIcon icon={Message02Icon} />}
                      iconPosition="start"
                      onClick={() => onViewResponse(p)}
                    >
                      View Response
                    </GlassButton>
                  )}
                  {projects.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => void askDelete(p)}
                      className="cursor-pointer rounded-full p-2 text-neutral-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
                    </button>
                  )}
                  <GlassButton
                    size="sm"
                    icon={<HugeiconsIcon icon={ArrowRight02Icon} />}
                    iconPosition="end"
                    onClick={() => onOpenProject(p.id)}
                  >
                    Open
                  </GlassButton>
                </div>
              </div>
            </div>
          )
        })}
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
