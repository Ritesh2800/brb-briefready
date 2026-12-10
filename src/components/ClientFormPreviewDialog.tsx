import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowUpRight01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Link02Icon,
} from '@hugeicons/core-free-icons'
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
import { gatherPage } from '@/components/liquid-glass/glass-gather'
import { lightGlass } from '@/components/liquid-glass/glass-layer'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { BriefProject } from '@/types/brief'

interface ClientFormPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BriefProject
  onApplyClientFormAnswers: (compiledReply: string) => void
  onOpenClientLink?: () => void
}

export function ClientFormPreviewDialog({
  open,
  onOpenChange,
  project,
  onApplyClientFormAnswers,
  onOpenClientLink,
}: ClientFormPreviewDialogProps) {
  const includedQuestions = project.questions.filter((q) => q.included)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [copiedUrl, setCopiedUrl] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setAnswers({})
      setCopiedUrl(false)
    }
    onOpenChange(nextOpen)
  }

  const handleCopyUrl = async (btn: HTMLElement) => {
    try {
      await navigator.clipboard.writeText(project.shareUrl)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = project.shareUrl
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      if (!ok) {
        toast.error('Unable to copy form link')
        return
      }
    }
    lightGlass(btn)
    const rect = btn.getBoundingClientRect()
    gatherPage({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, { keep: btn, span: 150 })
    setCopiedUrl(true)
    window.setTimeout(() => setCopiedUrl(false), 1800)
  }

  const handleSimulateSubmit = () => {
    const filled = includedQuestions
      .map((q) => answers[q.id]?.trim())
      .filter(Boolean)
    if (filled.length === 0) {
      toast.error('Fill at least one answer to submit the client form')
      return
    }
    onApplyClientFormAnswers(filled.join(' '))
    setAnswers({})
    onOpenChange(false)
  }

  return (
    <GlassDialog open={open} onOpenChange={handleOpenChange}>
      {/* Higher tint & blur + stronger backdrop dim removes dark smear from buttons behind modal */}
      <GlassDialogContent
        tint={0.94}
        blur={14}
        dim={0.42}
        className="w-[min(36rem,calc(100%-2rem))]"
      >
        <GlassDialogTitle>Client Form · {project.title}</GlassDialogTitle>
        <GlassDialogDescription>
          Tailored questionnaire generated for {project.clientName}. Clients only see the open gaps for this project.
        </GlassDialogDescription>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-black/[0.07] bg-white/90 px-3.5 py-2 dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex min-w-0 items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
            <HugeiconsIcon icon={Link02Icon} className="size-3.5 shrink-0" />
            <span className="truncate font-mono">{project.shareUrl}</span>
          </div>
          <GlassButton
            size="sm"
            material="tinted"
            aria-label={copiedUrl ? 'Copied' : 'Copy form link'}
            className={
              copiedUrl
                ? 'bg-emerald-600 text-white'
                : 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
            }
            icon={<HugeiconsIcon icon={copiedUrl ? CheckmarkCircle02Icon : Copy01Icon} />}
            iconPosition="start"
            onClick={(e) => void handleCopyUrl(e.currentTarget)}
          >
            {copiedUrl ? 'Copied' : 'Copy'}
          </GlassButton>
        </div>

        <div className="panel-scroll max-h-[46vh] space-y-2.5 overflow-y-auto pr-1 text-left">
          {includedQuestions.length === 0 ? (
            <div className="rounded-2xl border border-black/[0.07] bg-white/95 p-4 text-center text-xs text-neutral-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-neutral-400">
              No open questions remain for this brief.
            </div>
          ) : (
            includedQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-black/[0.07] bg-white/95 p-3.5 dark:border-white/10 dark:bg-white/[0.05]"
              >
                <label
                  htmlFor={`client-form-${q.id}`}
                  className="block text-xs font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  {idx + 1}. {q.question}
                </label>
                <input
                  id={`client-form-${q.id}`}
                  type="text"
                  value={answers[q.id] ?? ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Client types their answer here..."
                  className="mt-2 h-10 w-full rounded-xl border border-black/[0.07] bg-neutral-50 px-3 text-xs text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-[#3291FF] dark:border-white/10 dark:bg-black/25 dark:text-white dark:placeholder:text-neutral-500"
                />
              </div>
            ))
          )}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Close</GlassDialogClose>
          {onOpenClientLink && (
            <GlassButton
              size="md"
              material="clear"
              icon={<HugeiconsIcon icon={ArrowUpRight01Icon} />}
              iconPosition="end"
              onClick={() => {
                onOpenChange(false)
                onOpenClientLink()
              }}
            >
              Open Client Link
            </GlassButton>
          )}
          {project.iteration < 2 && includedQuestions.length > 0 && (
            <GlassButton
              size="md"
              material="tinted"
              className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
              onClick={handleSimulateSubmit}
            >
              Submit as Round {project.iteration + 1} Reply
            </GlassButton>
          )}
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
