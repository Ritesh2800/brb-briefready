import { HugeiconsIcon } from '@hugeicons/react'
import {
  CheckmarkCircle02Icon,
  Link02Icon,
  Message02Icon,
  Task01Icon,
} from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'

import { GlassButton } from '@/components/liquid-glass'
import type { BriefProject } from '@/types/brief'

interface MeetingSummariesSectionProps {
  project: BriefProject
  onOpenConnectMeet: () => void
}

export function MeetingSummariesSection({
  project,
  onOpenConnectMeet,
}: MeetingSummariesSectionProps) {
  const summaries = project.meetingSummaries ?? []

  return (
    <motion.section
      aria-label="Meeting summaries"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.18, type: 'spring', bounce: 0, duration: 0.42 }}
      className="lg3d-stage flex flex-col overflow-hidden rounded-[28px] p-6 sm:p-7"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <HugeiconsIcon icon={Message02Icon} className="size-4 text-sky-600 dark:text-sky-400" />
          <h3 className="text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
            Meeting summaries
          </h3>
          <span className="rounded-full bg-sky-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
            {summaries.length}
          </span>
        </div>

        <GlassButton
          size="sm"
          material="clear"
          icon={<HugeiconsIcon icon={Link02Icon} />}
          onClick={onOpenConnectMeet}
        >
          Connect Meet
        </GlassButton>
      </div>

      {summaries.length === 0 ? (
        <div className="lg3d-tile flex flex-col items-center justify-center rounded-[22px] p-6 text-center">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">
            No live Meet summaries yet
          </p>
          <p className="mt-1 max-w-md text-xs text-neutral-500 dark:text-neutral-400">
            Pair this project with the Clarifi Chrome extension to stream live Google Meet notes
            into Confirmed Facts and Scope To-Dos without changing your follow-up round count.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {summaries.map((item) => (
            <article
              key={item.id}
              className="lg3d-tile rounded-[22px] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sky-500/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                    {item.source === 'call-end' ? 'Call ended' : 'Live sync'}
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                    {item.createdAt}
                  </span>
                  {item.transcriptCount > 0 && (
                    <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
                      · {item.transcriptCount} caption line{item.transcriptCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 font-mono text-[10px]">
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    +{item.newFacts.length} facts
                  </span>
                  <span className="rounded-full bg-amber-500/12 px-2.5 py-0.5 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    +{item.newTodos.length} to-dos
                  </span>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                {item.summary}
              </p>

              {(item.newFacts.length > 0 || item.newTodos.length > 0) && (
                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {item.newFacts.length > 0 && (
                    <div className="lg3d-tile-emerald rounded-2xl p-3">
                      <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-800 uppercase dark:text-emerald-300">
                        <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-3.5" />
                        Merged Facts
                      </p>
                      <ul className="space-y-1 text-xs text-neutral-700 dark:text-neutral-200">
                        {item.newFacts.map((f, idx) => (
                          <li key={idx}>• {f.label}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.newTodos.length > 0 && (
                    <div className="lg3d-tile-amber rounded-2xl p-3">
                      <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold text-amber-900 uppercase dark:text-amber-300">
                        <HugeiconsIcon icon={Task01Icon} className="size-3.5" />
                        Merged To-Dos
                      </p>
                      <ul className="space-y-1 text-xs text-neutral-700 dark:text-neutral-200">
                        {item.newTodos.map((t, idx) => (
                          <li key={idx}>• {t.task}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </motion.section>
  )
}
