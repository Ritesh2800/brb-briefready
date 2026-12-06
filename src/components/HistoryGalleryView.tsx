import { HugeiconsIcon } from '@hugeicons/react'
import { Add01Icon, ArrowRight02Icon, Delete02Icon, File01Icon } from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'

import { GlassButton } from '@/components/liquid-glass'
import type { BriefProject } from '@/types/brief'

interface HistoryGalleryViewProps {
  projects: BriefProject[]
  activeId: string
  onOpenProject: (id: string) => void
  onNewBrief: () => void
  onDeleteProject: (id: string) => void
}

export function HistoryGalleryView({
  projects,
  activeId,
  onOpenProject,
  onNewBrief,
  onDeleteProject,
}: HistoryGalleryViewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
      className="mx-auto w-full max-w-4xl px-4 pt-24 pb-16 sm:px-8"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-neutral-400 uppercase">Conversation Archive</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
            All Client Briefs ({projects.length})
          </h1>
        </div>

        <GlassButton
          size="md"
          material="tinted"
          className="bg-neutral-950 text-white"
          icon={<HugeiconsIcon icon={Add01Icon} />}
          iconPosition="start"
          onClick={onNewBrief}
        >
          New Brief
        </GlassButton>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {projects.map((p) => {
          const isCurrent = p.id === activeId
          const openCount = p.todoItems.filter((t) => !t.done).length
          return (
            <div
              key={p.id}
              className={`flex flex-col justify-between rounded-[24px] border bg-white p-5 transition-shadow ${
                isCurrent
                  ? 'border-neutral-900/25 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.16)]'
                  : 'border-black/[0.07] hover:shadow-[0_14px_34px_-22px_rgba(0,0,0,0.12)]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-full bg-neutral-100 text-neutral-700">
                      <HugeiconsIcon icon={File01Icon} className="size-4" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-neutral-950">{p.title}</h2>
                      <p className="text-xs text-neutral-500">{p.clientName}</p>
                    </div>
                  </div>
                  <span className="rounded-full border border-black/[0.07] bg-neutral-50 px-2.5 py-0.5 font-mono text-[10px] text-neutral-600">
                    {p.stage === 'composer' ? 'Draft' : `Round ${p.iteration}/2`}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-neutral-600">
                  {p.originalText || 'Empty brief draft — ready for client message.'}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-black/[0.05] pt-3.5">
                <span className="font-mono text-[11px] text-neutral-400">
                  {p.confirmedFacts.length} confirmed · {openCount} to-do
                </span>

                <div className="flex items-center gap-2">
                  {projects.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => onDeleteProject(p.id)}
                      className="cursor-pointer rounded-full p-2 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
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
    </motion.div>
  )
}
