import { HugeiconsIcon } from '@hugeicons/react'
import { CheckmarkCircle02Icon, Copy01Icon, Link02Icon, RefreshIcon, ViewIcon } from '@hugeicons/core-free-icons'
import { useState } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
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
import { shareUrlFor } from '@/lib/briefsApi'
import { formatWhen } from '@/lib/format'
import { noteFromAnswer, questionnaireFor } from '@/lib/questionnaire'
import type { BriefProject } from '@/types/brief'

interface ClientFormPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BriefProject
  onSetFormOpen: (open: boolean) => void
  /** Apply a client's form answers as the next follow-up round; rejects on failure. */
  onApplySubmission: (submissionId: string) => Promise<unknown>
  onDismissSubmission: (submissionId: string) => void
  onRefresh: () => void
}

export function ClientFormPreviewDialog({
  open,
  onOpenChange,
  project,
  onSetFormOpen,
  onApplySubmission,
  onDismissSubmission,
  onRefresh,
}: ClientFormPreviewDialogProps) {
  const [applyingId, setApplyingId] = useState<string | null>(null)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const includedQuestions = project.questions.filter((q) => q.included)
  const questionnaire = includedQuestions.length ? questionnaireFor(project) : []
  const shareUrl = shareUrlFor(project.shareToken)
  const pending = project.submissions.filter((s) => s.appliedRound === null)
  const applied = project.submissions.filter((s) => s.appliedRound !== null)
  const maxReached = project.iteration >= 2
  const acceptingAnswers = project.formOpen && !maxReached

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setCopiedUrl(false)
    onOpenChange(nextOpen)
  }

  const handleCopyUrl = async (btn: HTMLElement) => {
    try {
      await navigator.clipboard.writeText(shareUrl)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = shareUrl
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      if (!ok) {
        toast.info('Copy the link manually', { description: shareUrl })
        return
      }
    }
    lightGlass(btn)
    const rect = btn.getBoundingClientRect()
    gatherPage({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, { keep: btn, span: 150 })
    setCopiedUrl(true)
    window.setTimeout(() => setCopiedUrl(false), 1800)
    toast.success('Client form link copied', { description: 'Send it to your client to collect the missing details.' })
  }

  const handleApply = async (submissionId: string) => {
    setApplyingId(submissionId)
    try {
      await onApplySubmission(submissionId)
    } catch (error) {
      toast.error('Could not apply the answers', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setApplyingId(null)
    }
  }

  return (
    <GlassDialog open={open} onOpenChange={handleOpenChange}>
      {/* Higher tint & blur + stronger backdrop dim removes dark smear from buttons behind modal */}
      <GlassDialogContent tint={0.94} blur={14} dim={0.42} className="w-[min(38rem,calc(100%-2rem))]">
        <GlassDialogTitle>Client Form · {project.title}</GlassDialogTitle>
        <GlassDialogDescription>
          A form tailored to {project.clientName || 'your client'} with only the open questions for this brief. No
          sign-in needed: anyone with the link can answer.
        </GlassDialogDescription>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/[0.07] bg-white/90 px-3.5 py-2 dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
            <HugeiconsIcon icon={Link02Icon} className="size-3.5 shrink-0" />
            <span className="truncate font-mono">{shareUrl}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <GlassButton
              size="sm"
              material="tinted"
              aria-label={copiedUrl ? 'Copied' : 'Copy form link'}
              className={
                copiedUrl ? 'bg-emerald-600 text-white' : 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
              }
              icon={<HugeiconsIcon icon={copiedUrl ? CheckmarkCircle02Icon : Copy01Icon} />}
              iconPosition="start"
              onClick={(e) => void handleCopyUrl(e.currentTarget)}
            >
              {copiedUrl ? 'Copied' : 'Copy'}
            </GlassButton>
            <GlassButton
              size="sm"
              icon={<HugeiconsIcon icon={ViewIcon} />}
              iconPosition="start"
              onClick={() => window.open(shareUrl, '_blank', 'noopener,noreferrer')}
            >
              Open
            </GlassButton>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-left">
          <Checkbox
            size="sm"
            label="Accept answers through this link"
            checked={project.formOpen}
            disabled={maxReached}
            onChange={onSetFormOpen}
          />
          <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
            {maxReached ? 'Closed: 2 follow-up rounds used' : acceptingAnswers ? 'Open' : 'Closed'}
          </span>
        </div>

        <div className="panel-scroll max-h-[46vh] space-y-4 overflow-y-auto pr-1 text-left">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-mono text-[11px] font-medium text-neutral-500 uppercase">
                Client answers ({pending.length} waiting)
              </p>
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-neutral-500 hover:bg-black/[0.04] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <HugeiconsIcon icon={RefreshIcon} className="size-3" />
                Refresh
              </button>
            </div>

            {pending.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-black/[0.08] px-3.5 py-3 text-xs text-neutral-500 dark:border-white/10 dark:text-neutral-400">
                No answers yet. When your client submits the form, their answers show up here for you to review and
                apply as the next follow-up round.
              </p>
            ) : (
              <div className="space-y-3">
                {pending.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-sky-500/20 bg-sky-50/40 p-3.5 dark:bg-sky-950/20">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-neutral-500">
                      <span>{s.submitterName || 'Client'}</span>
                      <span>{formatWhen(s.createdAt)}</span>
                    </div>
                    <dl className="mt-2 space-y-2">
                      {s.answers.map((a) => (
                        <div key={a.questionId + a.question}>
                          <dt className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">{a.question}</dt>
                          <dd className="mt-0.5 text-sm whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
                            {a.choices?.length ? (
                              <>
                                <span className="flex flex-wrap gap-1">
                                  {a.choices.map((c) => (
                                    <span
                                      key={c}
                                      className="rounded-full bg-neutral-950 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-white dark:text-neutral-950"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </span>
                                {noteFromAnswer(a.answer, a.choices) && (
                                  <span className="mt-1 block">{noteFromAnswer(a.answer, a.choices)}</span>
                                )}
                              </>
                            ) : (
                              a.answer
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <GlassButton size="sm" onClick={() => onDismissSubmission(s.id)} disabled={applyingId !== null}>
                        Dismiss
                      </GlassButton>
                      {!maxReached && (
                        <GlassButton
                          size="sm"
                          material="tinted"
                          className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                          disabled={applyingId !== null}
                          onClick={() => void handleApply(s.id)}
                        >
                          {applyingId === s.id ? 'Applying…' : `Apply as round ${project.iteration + 1}/2`}
                        </GlassButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {applied.length > 0 && (
              <p className="mt-2 font-mono text-[11px] text-neutral-400">
                {applied.length} earlier submission{applied.length > 1 ? 's' : ''} already applied
              </p>
            )}
          </section>

          <section>
            <p className="mb-2 font-mono text-[11px] font-medium text-neutral-500 uppercase">
              Questions your client sees ({questionnaire.length}, one per screen)
            </p>
            {includedQuestions.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-black/[0.08] px-3.5 py-3 text-xs text-neutral-500 dark:border-white/10 dark:text-neutral-400">
                No questions are selected. Tick questions in the draft section to include them in the form.
              </p>
            ) : (
              <ol className="space-y-2">
                {questionnaire.map((q, idx) => (
                  <li
                    key={q.id}
                    className="rounded-2xl border border-black/[0.07] bg-white/95 px-3.5 py-2.5 text-xs text-neutral-800 dark:border-white/10 dark:bg-white/[0.05] dark:text-neutral-100"
                  >
                    <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <span>
                        {idx + 1}. {q.prompt}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                        {q.kind === 'mcq' ? `${q.options?.length ?? 0} choices + note` : 'Text answer'}
                        {q.source === 'ai-deep-dive' ? ' · extra' : q.required ? ' · required' : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Close</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
