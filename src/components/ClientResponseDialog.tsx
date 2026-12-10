import { HugeiconsIcon } from '@hugeicons/react'
import { CheckmarkCircle02Icon, SparklesIcon } from '@hugeicons/core-free-icons'

import { GlassButton } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { formatSubmissionAsReply } from '@/lib/briefEngine'
import type { BriefProject } from '@/types/brief'

interface ClientResponseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BriefProject | null
  onApplyToFollowUp?: (projectId: string, compiledReply: string) => void
}

export function ClientResponseDialog({
  open,
  onOpenChange,
  project,
  onApplyToFollowUp,
}: ClientResponseDialogProps) {
  const submission = project?.clientSubmission

  if (!project || !submission) return null

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent
        tint={0.94}
        blur={14}
        dim={0.42}
        className="w-[min(40rem,calc(100%-2rem))]"
      >
        <GlassDialogTitle>Client Response · {project.title}</GlassDialogTitle>
        <GlassDialogDescription>
          Filled by {submission.submittedByName} · {submission.submittedAt} ({submission.answers.length} answered)
        </GlassDialogDescription>

        <div className="no-scrollbar max-h-[52vh] space-y-2.5 overflow-y-auto pr-0.5 text-left">
          {submission.answers.map((ans, idx) => (
            <div
              key={ans.questionId}
              className="rounded-2xl border border-black/[0.07] bg-white/95 p-3.5 dark:border-white/10 dark:bg-white/[0.05]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-medium tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                  Q{idx + 1} · {ans.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-black/[0.05] px-2 py-0.5 font-mono text-[10px] text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                  {ans.kind === 'mcq' ? 'MCQ' : 'Written'}
                </span>
              </div>

              <p className="mt-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {ans.prompt}
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {ans.selectedLabels?.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                  >
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-3.5 shrink-0" />
                    {label}
                  </span>
                ))}
              </div>

              {ans.textValue && (
                <p className="mt-2 rounded-xl border border-black/[0.05] bg-neutral-50/90 px-3 py-2 text-xs leading-relaxed text-neutral-700 dark:border-white/[0.08] dark:bg-black/25 dark:text-neutral-200">
                  “{ans.textValue}”
                </p>
              )}
            </div>
          ))}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Close</GlassDialogClose>
          {onApplyToFollowUp && project.iteration < 2 && (
            <GlassButton
              size="md"
              material="tinted"
              className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
              icon={<HugeiconsIcon icon={SparklesIcon} />}
              iconPosition="start"
              onClick={() => {
                onApplyToFollowUp(project.id, formatSubmissionAsReply(submission))
                onOpenChange(false)
              }}
            >
              Update Brief with Answers
            </GlassButton>
          )}
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
