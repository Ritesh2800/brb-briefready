import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  Link02Icon,
  ViewIcon,
} from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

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
import { toast } from '@/components/liquid-glass/glass-toast'
import { shareUrlFor } from '@/lib/briefsApi'
import type { BriefProject, DraftQuestion } from '@/types/brief'

interface EditableDraftSectionProps {
  project: BriefProject
  onUpdateDraft: (patch: {
    draftIntro?: string
    draftClosing?: string
    questions?: DraftQuestion[]
  }) => void
  onOpenFormPreview: () => void
}

const PRIORITY_BADGE: Record<DraftQuestion['priority'], string> = {
  high: 'bg-rose-500/12 text-rose-800 border-rose-500/20',
  medium: 'bg-amber-400/20 text-amber-900 border-amber-500/25',
  low: 'bg-neutral-100 text-neutral-600 border-black/[0.08]',
}

export function EditableDraftSection({
  project,
  onUpdateDraft,
  onOpenFormPreview,
}: EditableDraftSectionProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'preview' | 'brief-doc'>('edit')
  const [copiedMsg, setCopiedMsg] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [newQOpen, setNewQOpen] = useState(false)
  const [newQText, setNewQText] = useState('')
  const [newQPrio, setNewQPrio] = useState<DraftQuestion['priority']>('medium')

  const includedQuestions = useMemo(
    () => project.questions.filter((q) => q.included),
    [project.questions],
  )

  const compiledClientMessage = useMemo(() => {
    const numbered = includedQuestions
      .map((q, i) => `${i + 1}. ${q.question}`)
      .join('\n')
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

  const handleCopyMessage = async () => {
    const payload = viewMode === 'brief-doc' ? compiledVerifiedBrief : compiledClientMessage
    try {
      await navigator.clipboard.writeText(payload)
    } catch {
      toast.error('Clipboard is not available', { description: 'Select the text in the preview and copy it manually.' })
      return
    }
    setCopiedMsg(true)
    window.setTimeout(() => setCopiedMsg(false), 2000)
    toast.success(viewMode === 'brief-doc' ? 'Editable brief copied' : 'Client questions copied', {
      description: 'Ready to paste directly into email, Slack, or WhatsApp.',
    })
  }

  const handleCopyLink = async () => {
    const url = shareUrlFor(project.shareToken)
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      toast.info('Copy the form link manually', { description: url })
      return
    }
    setCopiedLink(true)
    window.setTimeout(() => setCopiedLink(false), 2000)
    toast.success('Client form link copied', {
      description: project.formOpen
        ? 'Your client can answer the open questions without signing in.'
        : 'Note: the form is closed. Reopen it from Client Form to accept answers.',
    })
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
      priority: newQPrio,
      question: newQText.trim(),
      reason: 'Added manually by freelancer',
      included: true,
      category: 'Deliverables & Scope',
    }
    onUpdateDraft({ questions: [...project.questions, item] })
    setNewQText('')
    setNewQOpen(false)
    toast.success('Question added to draft')
  }

  return (
    <motion.section
      aria-label="Editable AI Draft & Client Questions"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.12, type: 'spring', bounce: 0, duration: 0.44 }}
      className="rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_18px_48px_-26px_rgba(0,0,0,0.12)] sm:p-7"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] pb-5">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
            03 · AI Final Draft & Editable Client Questionnaire
          </p>
          <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-2xl">
            Ready-to-Send Questions & Verified Brief
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Edit any question inline, reorder priorities, copy directly for your client, or use the share link button.
          </p>
        </div>

        <GlassTabs
          aria-label="Draft view mode"
          size="sm"
          value={viewMode}
          onValueChange={(v) => setViewMode(v as 'edit' | 'preview' | 'brief-doc')}
          options={[
            { value: 'edit', label: `Edit Questions (${includedQuestions.length})` },
            { value: 'preview', label: 'Copy-Paste Preview' },
            { value: 'brief-doc', label: 'Verified Brief' },
          ]}
        />
      </div>

      {/* Main Content Area */}
      {viewMode === 'edit' && (
        <div className="mt-5 space-y-5">
          {/* Editable Intro */}
          <div>
            <label
              htmlFor="draft-intro"
              className="mb-1.5 block font-mono text-[11px] font-medium text-neutral-500 uppercase"
            >
              Opening Message (Editable)
            </label>
            <textarea
              id="draft-intro"
              rows={2}
              value={project.draftIntro}
              onChange={(e) => onUpdateDraft({ draftIntro: e.target.value })}
              className="w-full resize-none rounded-2xl border border-black/[0.07] bg-neutral-50/70 px-4 py-3 text-sm leading-relaxed text-neutral-900 outline-none focus:border-black/20 focus:bg-white"
            />
          </div>

          {/* Editable Prioritized Questions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-medium text-neutral-500 uppercase">
                Prioritised Client Questions
              </span>
              <button
                type="button"
                onClick={() => setNewQOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-black/[0.08] bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
              >
                <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
                Add question
              </button>
            </div>

            {project.questions.map((q, index) => (
              <div
                key={q.id}
                className={`rounded-2xl border p-3.5 transition-colors sm:p-4 ${
                  q.included
                    ? 'border-black/[0.08] bg-white shadow-2xs'
                    : 'border-black/[0.05] bg-neutral-50/70 opacity-65'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      size="sm"
                      label={`Q${index + 1}`}
                      checked={q.included}
                      onChange={(checked) => updateQuestion(q.id, { included: checked })}
                    />
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${PRIORITY_BADGE[q.priority]}`}
                    >
                      {q.priority}
                    </span>
                    <span className="text-[11px] text-neutral-400">{q.reason}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Move question up"
                      disabled={index === 0}
                      onClick={() => moveQuestion(index, -1)}
                      className="cursor-pointer rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-30"
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move question down"
                      disabled={index === project.questions.length - 1}
                      onClick={() => moveQuestion(index, 1)}
                      className="cursor-pointer rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-30"
                    >
                      <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove question"
                      onClick={() => removeQuestion(q.id)}
                      className="cursor-pointer rounded-lg p-1 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  aria-label={`Edit question ${index + 1}`}
                  rows={2}
                  value={q.question}
                  onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                  className="mt-2.5 w-full resize-none rounded-xl border border-black/[0.06] bg-neutral-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-neutral-900 outline-none focus:border-black/20 focus:bg-white"
                />
              </div>
            ))}
          </div>

          {/* Editable Closing */}
          <div>
            <label
              htmlFor="draft-closing"
              className="mb-1.5 block font-mono text-[11px] font-medium text-neutral-500 uppercase"
            >
              Closing Line (Editable)
            </label>
            <textarea
              id="draft-closing"
              rows={2}
              value={project.draftClosing}
              onChange={(e) => onUpdateDraft({ draftClosing: e.target.value })}
              className="w-full resize-none rounded-2xl border border-black/[0.07] bg-neutral-50/70 px-4 py-3 text-sm leading-relaxed text-neutral-900 outline-none focus:border-black/20 focus:bg-white"
            />
          </div>
        </div>
      )}

      {viewMode === 'preview' && (
        <div className="mt-5 rounded-2xl border border-black/[0.07] bg-neutral-50/70 p-5">
          <p className="mb-2 font-mono text-[11px] text-neutral-400 uppercase">
            Direct Copy-Paste Client Message
          </p>
          <pre className="font-sans text-sm leading-[1.7] whitespace-pre-wrap text-neutral-800">
            {compiledClientMessage}
          </pre>
        </div>
      )}

      {viewMode === 'brief-doc' && (
        <div className="mt-5 rounded-2xl border border-black/[0.07] bg-neutral-50/70 p-5">
          <p className="mb-2 font-mono text-[11px] text-neutral-400 uppercase">
            Confirmed Brief & Deliverables Checklist (Unresolved marked To be confirmed)
          </p>
          <pre className="font-mono text-xs leading-[1.8] whitespace-pre-wrap text-neutral-800">
            {compiledVerifiedBrief}
          </pre>
        </div>
      )}

      {/* Action Row: >= 8px gaps, uniform 40px (md) Liquid Glass buttons */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <GlassButton
            size="md"
            material="tinted"
            aria-label={
              copiedMsg
                ? 'Copied'
                : viewMode === 'brief-doc'
                  ? 'Copy Verified Brief'
                  : 'Copy Client Message'
            }
            className={copiedMsg ? 'bg-emerald-600 text-white' : 'bg-neutral-950 text-white'}
            icon={<HugeiconsIcon icon={copiedMsg ? CheckmarkCircle02Icon : Copy01Icon} />}
            iconPosition="start"
            onClick={() => void handleCopyMessage()}
          >
            {copiedMsg
              ? 'Copied'
              : viewMode === 'brief-doc'
                ? 'Copy Verified Brief'
                : 'Copy Client Message'}
          </GlassButton>

          <GlassButton
            size="md"
            aria-label={copiedLink ? 'Link Copied' : 'Copy Link'}
            icon={<HugeiconsIcon icon={copiedLink ? CheckmarkCircle02Icon : Link02Icon} />}
            iconPosition="start"
            onClick={() => void handleCopyLink()}
          >
            {copiedLink ? 'Link Copied' : 'Copy Form Link'}
          </GlassButton>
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
          <div className="flex flex-col gap-3">
            <GlassTabs
              aria-label="Question priority"
              size="sm"
              value={newQPrio}
              onValueChange={(v) => setNewQPrio(v as DraftQuestion['priority'])}
              options={[
                { value: 'high', label: 'High priority' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Nice to know' },
              ]}
            />
            <textarea
              rows={3}
              value={newQText}
              onChange={(e) => setNewQText(e.target.value)}
              placeholder="e.g., Will your team handle domain DNS & hosting transfer at launch?"
              className="w-full rounded-2xl border border-black/[0.08] bg-black/[0.03] p-3.5 text-sm outline-none focus:ring-2 focus:ring-[#3291FF]"
            />
          </div>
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
