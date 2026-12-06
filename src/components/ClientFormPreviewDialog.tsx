import { HugeiconsIcon } from '@hugeicons/react'
import { Copy01Icon, Link02Icon } from '@hugeicons/core-free-icons'
import { useState } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { BriefProject } from '@/types/brief'

interface ClientFormPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BriefProject
  onApplyClientFormAnswers: (compiledReply: string) => void
}

export function ClientFormPreviewDialog({
  open,
  onOpenChange,
  project,
  onApplyClientFormAnswers,
}: ClientFormPreviewDialogProps) {
  const includedQuestions = project.questions.filter((q) => q.included)
  const [answers, setAnswers] = useState<Record<string, string>>({})

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setAnswers({})
    onOpenChange(nextOpen)
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(project.shareUrl)
    } catch {
      // ignore
    }
    toast.info('Shareable form link copied (future live route)')
  }

  const handleSimulateSubmit = () => {
    const filled = includedQuestions
      .map((q) => answers[q.id]?.trim())
      .filter(Boolean)
    if (filled.length === 0) {
      toast.warning('Fill at least one answer to simulate client form submission')
      return
    }
    onApplyClientFormAnswers(filled.join(' '))
    setAnswers({})
    onOpenChange(false)
  }

  return (
    <GlassDialog open={open} onOpenChange={handleOpenChange}>
      <GlassDialogContent className="w-[min(36rem,calc(100%-2rem))]">
        <GlassDialogTitle>Client Form · {project.title}</GlassDialogTitle>
        <GlassDialogDescription>
          Tailored questionnaire generated for {project.clientName}. Clients only see the open gaps for this project.
        </GlassDialogDescription>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-black/[0.07] bg-black/[0.03] px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2 text-xs text-neutral-600">
            <HugeiconsIcon icon={Link02Icon} className="size-3.5 shrink-0" />
            <span className="truncate font-mono">{project.shareUrl}</span>
          </div>
          <GlassButton
            size="sm"
            icon={<HugeiconsIcon icon={Copy01Icon} />}
            iconPosition="start"
            onClick={() => void handleCopyUrl()}
          >
            Copy
          </GlassButton>
        </div>

        <div className="panel-scroll max-h-[46vh] space-y-3 overflow-y-auto pr-1 text-left">
          {includedQuestions.map((q, idx) => (
            <div key={q.id} className="rounded-2xl border border-black/[0.07] bg-white/80 p-3.5">
              <label
                htmlFor={`client-form-${q.id}`}
                className="block text-xs font-semibold text-neutral-900"
              >
                {idx + 1}. {q.question}
              </label>
              <input
                id={`client-form-${q.id}`}
                type="text"
                value={answers[q.id] ?? ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder="Client types their answer here..."
                className="mt-2 h-10 w-full rounded-xl border border-black/[0.07] bg-neutral-50 px-3 text-xs text-neutral-900 outline-none focus:ring-2 focus:ring-[#3291FF]"
              />
            </div>
          ))}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Close</GlassDialogClose>
          {project.iteration < 2 && (
            <GlassDialogClose variant="solid" onClick={handleSimulateSubmit}>
              Submit as Round {project.iteration + 1} Reply
            </GlassDialogClose>
          )}
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
