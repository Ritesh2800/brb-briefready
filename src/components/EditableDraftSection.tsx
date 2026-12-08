import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  Link02Icon,
  Message02Icon,
  ViewIcon,
} from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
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
import { hasPendingAnswers } from '@/lib/questionnaire'
import type { BriefProject, DraftQuestion } from '@/types/brief'

interface EditableDraftSectionProps {
  project: BriefProject
  onUpdateDraft: (patch: {
    draftIntro?: string
    draftClosing?: string
    questions?: DraftQuestion[]
  }) => void
  onOpenFormPreview: () => void
  onViewResponse: () => void
  /** Replaces copying the share link, e.g. on the landing demo where the brief has no form yet. */
  onCopyFormLink?: () => void
}

export function EditableDraftSection({
  project,
  onUpdateDraft,
  onOpenFormPreview,
  onViewResponse,
  onCopyFormLink,
}: EditableDraftSectionProps) {
  // Opens on the ready-to-send message; the Questions tab is where it gets edited.
  const [viewMode, setViewMode] = useState<'edit' | 'preview' | 'brief-doc'>('preview')
  const [newQOpen, setNewQOpen] = useState(false)
  const [newQText, setNewQText] = useState('')
  const [copiedMsg, setCopiedMsg] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const msgTimerRef = useRef<number | null>(null)
  const linkTimerRef = useRef<number | null>(null)

  const includedQuestions = useMemo(
    () => project.questions.filter((q) => q.included),
    [project.questions],
  )

  const compiledClientMessage = useMemo(() => {
    const numbered = includedQuestions.map((q, i) => `${i + 1}. ${q.question}`).join('\n')
    return `${project.draftIntro}\n\n${numbered || '(No open questions selected)'}\n\n${project.draftClosing}`
  }, [project.draftIntro, project.draftClosing, includedQuestions])

  const compiledVerifiedBrief = useMemo(() => {
    const confirmedLines = project.confirmedFacts
      .map((f) => `- [x] ${f.label}${f.quote ? ` (“${f.quote}”)` : ''}`)
      .join('\n')
    const unresolvedLines = project.todoItems
      .filter((t) => !t.done)
      .map((t) => `- [ ] ${t.task} — To be confirmed`)
      .join('\n')
    return `# ${project.title}\nClient: ${project.clientName}\n\n## Confirmed Deliverables & Constraints\n${confirmedLines || '- None confirmed yet'}\n\n## Unresolved (To Be Confirmed)\n${unresolvedLines || '- All open items confirmed'}`
  }, [project])

  const copyWithFallback = async (value: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      if (!ok) throw new Error('Clipboard permission denied.')
    }
  }

  const triggerButtonRipple = (btn: HTMLElement) => {
    lightGlass(btn)
    const rect = btn.getBoundingClientRect()
    gatherPage(
      { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      { keep: btn, span: 185 },
    )
  }

  const handleCopyMessage = async (btn: HTMLElement) => {
    const payload = viewMode === 'brief-doc' ? compiledVerifiedBrief : compiledClientMessage
    try {
      await copyWithFallback(payload)
      triggerButtonRipple(btn)
      setCopiedMsg(true)
      if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current)
      msgTimerRef.current = window.setTimeout(() => setCopiedMsg(false), 2200)
    } catch (err) {
      toast.error('Unable to copy to clipboard', {
        description: err instanceof Error ? err.message : 'Clipboard permission denied.',
      })
    }
  }

  const handleCopyLink = async (btn: HTMLElement) => {
    if (onCopyFormLink) {
      onCopyFormLink()
      return
    }
    const url = shareUrlFor(project.shareToken)
    try {
      await copyWithFallback(url)
      triggerButtonRipple(btn)
      setCopiedLink(true)
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current)
      linkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2200)
      toast.success('Client form link copied', {
        description: project.formOpen
          ? 'Your client can answer the open questions without signing in.'
          : 'Note: the form is closed. Reopen it from Client Form to accept answers.',
      })
    } catch {
      toast.info('Copy the form link manually', { description: url })
    }
  }

  const updateQuestion = (id: string, patch: Partial<DraftQuestion>) => {
    onUpdateDraft({
      questions: project.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    })
  }

  const moveQuestion = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta
    if (nextIdx < 0 || nextIdx >= project.questions.length) return
    const copy = [...project.questions]
    const [item] = copy.splice(index, 1)
    copy.splice(nextIdx, 0, item)
    onUpdateDraft({ questions: copy })
  }

  const removeQuestion = (id: string) => {
    onUpdateDraft({ questions: project.questions.filter((q) => q.id !== id) })
  }

  const addQuestion = () => {
    if (!newQText.trim()) return
    const item: DraftQuestion = {
      id: `q-custom-${Date.now()}`,
      priority: 'medium',
      question: newQText.trim(),
      reason: 'Added manually',
      included: true,
      category: 'Deliverables & Scope',
    }
    onUpdateDraft({ questions: [...project.questions, item] })
    setNewQText('')
    setNewQOpen(false)
  }

  return (
    <motion.section
      data-tutorial-target="editable-draft"
      aria-label="Editable AI Draft & Client Questions"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08, type: 'spring', bounce: 0, duration: 0.42 }}
      className="lg3d-stage rounded-[28px] p-6 sm:p-7"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-neutral-950 sm:text-xl dark:text-white">
          Editable Draft & Verified Brief
        </h2>

        <div className="no-scrollbar -m-1 max-w-full overflow-x-auto overflow-y-hidden p-1">
          <GlassTabs
            aria-label="Draft view mode"
            size="sm"
            value={viewMode}
            onValueChange={(v) => setViewMode(v as 'edit' | 'preview' | 'brief-doc')}
            options={[
              { value: 'edit', label: `Questions (${includedQuestions.length})` },
              { value: 'preview', label: 'Preview' },
              { value: 'brief-doc', label: 'Verified Brief' },
            ]}
          />
        </div>
      </div>

      {/* Main Content Area — spacious 3D Liquid Glass surfaces */}
      {viewMode === 'edit' && (
        <div className="mt-5 space-y-4">
          {/* Opening */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="draft-intro"
              className="font-mono text-[10px] font-medium text-neutral-400 uppercase dark:text-neutral-500"
            >
              Opening
            </label>
            <input
              id="draft-intro"
              type="text"
              value={project.draftIntro}
              onChange={(e) => onUpdateDraft({ draftIntro: e.target.value })}
              className="h-10 w-full rounded-xl border border-black/[0.07] bg-black/[0.035] px-3.5 text-sm text-neutral-900 outline-none focus:border-black/20 focus:bg-white/80 dark:border-white/10 dark:bg-white/[0.045] dark:text-neutral-100 dark:focus:border-white/25 dark:focus:bg-white/[0.08]"
            />
          </div>

          {/* Inline Single-Row Editable Questions: [Checkbox] Q1 [Editable Input] [Controls] */}
          <div className="space-y-3">
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setNewQOpen(true)}
                className="lg3d-tile inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-neutral-700 active:scale-[0.97] dark:text-neutral-200"
              >
                <HugeiconsIcon icon={Add01Icon} className="size-3" />
                Add question
              </button>
            </div>

            {project.questions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/[0.08] px-4 py-4 text-center text-xs text-neutral-400 dark:border-white/10 dark:text-neutral-500">
                All items are marked confirmed — no open questions needed, or click Add question.
              </div>
            ) : (
              project.questions.map((q, index) => (
                <div
                  key={q.id}
                  className={`lg3d-tile flex items-center gap-2 rounded-[20px] px-3.5 py-2.5 sm:gap-3 sm:px-4 ${
                    q.included ? '' : 'opacity-55'
                  }`}
                >
                  <div className="shrink-0">
                    <Checkbox
                      size="sm"
                      label=""
                      checked={q.included}
                      onChange={(checked) => updateQuestion(q.id, { included: checked })}
                    />
                  </div>

                  <span className="w-6 shrink-0 font-mono text-xs font-semibold tabular-nums text-neutral-500 sm:w-7 dark:text-neutral-400">
                    Q{index + 1}
                  </span>

                  <input
                    type="text"
                    aria-label={`Edit question ${index + 1}`}
                    value={q.question}
                    onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                    className="h-9 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-sm text-neutral-900 outline-none focus:bg-black/[0.03] focus:ring-1 focus:ring-black/10 dark:text-neutral-100 dark:focus:bg-white/[0.05] dark:focus:ring-white/15"
                  />

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label="Move question up"
                      disabled={index === 0}
                      onClick={() => moveQuestion(index, -1)}
                      className="cursor-pointer rounded-lg p-1.5 text-neutral-400 hover:bg-black/5 hover:text-neutral-800 disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move question down"
                      disabled={index === project.questions.length - 1}
                      onClick={() => moveQuestion(index, 1)}
                      className="cursor-pointer rounded-lg p-1.5 text-neutral-400 hover:bg-black/5 hover:text-neutral-800 disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove question"
                      onClick={() => removeQuestion(q.id)}
                      className="cursor-pointer rounded-lg p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    >
                      <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Closing */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="draft-closing"
              className="font-mono text-[10px] font-medium text-neutral-400 uppercase dark:text-neutral-500"
            >
              Closing
            </label>
            <input
              id="draft-closing"
              type="text"
              value={project.draftClosing}
              onChange={(e) => onUpdateDraft({ draftClosing: e.target.value })}
              className="h-10 w-full rounded-xl border border-black/[0.07] bg-black/[0.035] px-3.5 text-sm text-neutral-900 outline-none focus:border-black/20 focus:bg-white/80 dark:border-white/10 dark:bg-white/[0.045] dark:text-neutral-100 dark:focus:border-white/25 dark:focus:bg-white/[0.08]"
            />
          </div>
        </div>
      )}

      {viewMode === 'preview' && (
        <div className="mt-5 rounded-2xl border border-black/[0.07] bg-black/[0.035] p-4 dark:border-white/10 dark:bg-white/[0.04]">
          <p className="mb-2 font-mono text-[10px] text-neutral-400 uppercase dark:text-neutral-500">
            Direct Copy-Paste Client Message
          </p>
          <pre className="font-sans text-sm leading-[1.65] whitespace-pre-wrap text-neutral-800 dark:text-neutral-200">
            {compiledClientMessage}
          </pre>
        </div>
      )}

      {viewMode === 'brief-doc' && (
        <div className="mt-5 rounded-2xl border border-black/[0.07] bg-black/[0.035] p-4 dark:border-white/10 dark:bg-white/[0.04]">
          <p className="mb-2 font-mono text-[10px] text-neutral-400 uppercase dark:text-neutral-500">
            Confirmed Brief & Deliverables Checklist
          </p>
          <pre className="font-mono text-xs leading-[1.75] whitespace-pre-wrap text-neutral-800 dark:text-neutral-200">
            {compiledVerifiedBrief}
          </pre>
        </div>
      )}

      {/* Action Row: Button-local Liquid Glass after-effect + gather ripple (no success toast clutter) */}
      <div
        data-tutorial-target="editable-draft-actions"
        className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <GlassButton
            size="md"
            material="tinted"
            aria-label={copiedMsg ? 'Copied' : viewMode === 'brief-doc' ? 'Copy Verified Brief' : 'Copy Client Message'}
            className={
              copiedMsg
                ? 'bg-emerald-600 text-white'
                : 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
            }
            icon={<HugeiconsIcon icon={copiedMsg ? CheckmarkCircle02Icon : Copy01Icon} />}
            iconPosition="start"
            onClick={(e) => void handleCopyMessage(e.currentTarget)}
          >
            {copiedMsg
              ? 'Copied'
              : viewMode === 'brief-doc'
                ? 'Copy Verified Brief'
                : 'Copy Client Message'}
          </GlassButton>

          <GlassButton
            size="md"
            aria-label={copiedLink ? 'Link Copied' : 'Copy Form Link'}
            className={
              copiedLink ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' : ''
            }
            icon={<HugeiconsIcon icon={copiedLink ? CheckmarkCircle02Icon : Link02Icon} />}
            iconPosition="start"
            onClick={(e) => void handleCopyLink(e.currentTarget)}
          >
            {copiedLink ? 'Link Copied' : 'Copy Form Link'}
          </GlassButton>

          {hasPendingAnswers(project) && (
            <GlassButton
              size="md"
              material="clear"
              aria-label="View Form Response"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              icon={<HugeiconsIcon icon={Message02Icon} />}
              iconPosition="start"
              onClick={onViewResponse}
            >
              View Form Response
            </GlassButton>
          )}
        </div>

        <GlassButton
          size="md"
          icon={<HugeiconsIcon icon={ViewIcon} />}
          iconPosition="start"
          onClick={onOpenFormPreview}
        >
          Client Form & Answers
        </GlassButton>
      </div>

      {/* Add Custom Question Dialog */}
      <GlassDialog open={newQOpen} onOpenChange={setNewQOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>Add Follow-up Question</GlassDialogTitle>
          <GlassDialogDescription>
            Include an extra question tailored to your client or project scope.
          </GlassDialogDescription>
          <textarea
            rows={3}
            value={newQText}
            onChange={(e) => setNewQText(e.target.value)}
            placeholder="e.g., Will your team handle domain DNS & hosting transfer at launch?"
            className="w-full rounded-2xl border border-black/[0.08] bg-black/[0.03] p-3.5 text-sm outline-none focus:ring-2 focus:ring-[#3291FF] dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
          />
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" onClick={addQuestion}>
              Add Question
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </motion.section>
  )
}
