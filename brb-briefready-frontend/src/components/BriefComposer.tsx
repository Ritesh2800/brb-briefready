import { HugeiconsIcon } from '@hugeicons/react'
import {
  Attachment01Icon,
  Cancel01Icon,
  File01Icon,
  Image01Icon,
  Settings02Icon,
  SparklesIcon,
} from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'

import { GlassActionButton, GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { GuidedQuestionsDialog } from '@/components/GuidedQuestionsDialog'
import { SAMPLE_PRESETS } from '@/lib/briefEngine'
import type { BriefAttachment, FreelancerProfile, GuidedAnswers } from '@/types/brief'

interface BriefComposerProps {
  profile: FreelancerProfile
  initialTitle: string
  initialClientName: string
  initialText: string
  initialAttachments: BriefAttachment[]
  initialGuided: GuidedAnswers
  onAnalyze: (payload: {
    title: string
    clientName: string
    rawText: string
    attachments: BriefAttachment[]
    guided: GuidedAnswers
  }) => void
}

const BRIEF_SWEEP_COLORS = ['#0f172a', '#2563eb', '#60a5fa', '#e0f2fe']

function inferKind(filename: string): BriefAttachment['kind'] {
  const lower = filename.toLowerCase()
  if (/\.(png|jpg|jpeg|webp|gif|svg)$/.test(lower)) return 'image'
  if (/brief|scope|spec|rfp/.test(lower)) return 'brief'
  return 'document'
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function BriefComposer({
  profile,
  initialTitle,
  initialClientName,
  initialText,
  initialAttachments,
  initialGuided,
  onAnalyze,
}: BriefComposerProps) {
  const [title, setTitle] = useState(initialTitle)
  const [clientName, setClientName] = useState(initialClientName)
  const [text, setText] = useState(initialText)
  const [attachments, setAttachments] = useState<BriefAttachment[]>(initialAttachments)
  const [guided, setGuided] = useState<GuidedAnswers>(initialGuided)
  const [guidedOpen, setGuidedOpen] = useState(false)
  const [guidedDone, setGuidedDone] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [actionResetKey, setActionResetKey] = useState(0)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const next: BriefAttachment[] = Array.from(files).map((f, idx) => ({
      id: `att-${Date.now()}-${idx}`,
      name: f.name,
      sizeLabel: formatSize(f.size),
      kind: inferKind(f.name),
    }))
    setAttachments((prev) => [...prev, ...next])
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  const applyPreset = (presetId: string) => {
    const found = SAMPLE_PRESETS.find((p) => p.id === presetId)
    if (!found) return
    setTitle(found.title)
    setClientName(found.clientName)
    setText(found.text)
    setAttachments(found.attachments)
    setFocused(true)
    setActionResetKey((k) => k + 1)
  }

  const runAnalysis = async () => {
    if (!text.trim()) {
      toast.error('Paste a client request first', {
        description: 'Drop in an email, message, or pick a sample prompt above.',
      })
      throw new Error('Empty brief')
    }
    await new Promise((resolve) => setTimeout(resolve, 640))
  }

  return (
    <div className="relative flex min-h-[calc(100dvh-2rem)] w-full flex-col items-center justify-center overflow-x-clip px-4 pt-20 pb-10 sm:px-8">
      {/* Soft pastel bloom behind composer */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[320px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-sky-100/35 via-transparent to-amber-100/25 blur-3xl dark:from-sky-950/25 dark:via-transparent dark:to-indigo-950/20"
      />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className="relative z-10 flex w-full max-w-2xl flex-col items-center"
      >
        {/* Editorial Header */}
        <div className="mb-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-white/90 px-3 py-1 font-mono text-[11px] text-neutral-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-neutral-900/90 dark:text-neutral-300">
            <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
            {profile.discipline} · Intake Ready
          </span>
          <h1 className="mt-3.5 text-3xl font-semibold tracking-[-0.035em] text-neutral-950 sm:text-[40px] sm:leading-[1.08] dark:text-white">
            Paste the client request.
            <span className="block font-normal text-neutral-400 dark:text-neutral-500">
              Clarify every detail before work begins.
            </span>
          </h1>
        </div>

        {/* Sample quick-fill pills */}
        <div className="mb-3.5 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
            Try sample:
          </span>
          {SAMPLE_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              data-tutorial-sample={idx === 0 ? 'true' : undefined}
              onClick={() => applyPreset(preset.id)}
              className="cursor-pointer rounded-full border border-black/[0.07] bg-white/95 px-3 py-1 text-xs font-medium text-neutral-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 hover:border-black/20 hover:text-neutral-950 active:scale-[0.97] dark:border-white/10 dark:bg-neutral-900/90 dark:text-neutral-300 dark:hover:border-white/25 dark:hover:text-white"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Compact Claude/ChatGPT-proportioned Centered Composer Box */}
        <div
          data-tutorial-target="composer-card"
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`br-card-shadow-lg relative w-full overflow-hidden rounded-[26px] border border-black/[0.08] bg-white/95 p-3.5 backdrop-blur-xl transition-colors duration-200 sm:p-4 dark:border-white/10 dark:bg-[#0d0e10]/95 ${
            focused ? 'border-black/20 dark:border-white/25' : ''
          } ${dragging ? 'ring-2 ring-sky-500/60 bg-sky-50/30 dark:bg-sky-950/20' : ''}`}
        >
          {/* Compact metadata row */}
          <div className="mb-2.5 grid grid-cols-1 gap-2 border-b border-black/[0.05] pb-2.5 sm:grid-cols-2 dark:border-white/[0.07]">
            <input
              type="text"
              aria-label="Project title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Project title (e.g., Northbound Website)"
              className="h-8 rounded-xl bg-neutral-50/90 px-3 text-xs font-medium text-neutral-900 outline-none placeholder:text-neutral-400 focus:bg-neutral-100/90 dark:bg-white/[0.05] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-white/[0.08]"
            />
            <input
              type="text"
              aria-label="Client name"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Client / Company (e.g., Maya Lin)"
              className="h-8 rounded-xl bg-neutral-50/90 px-3 text-xs font-medium text-neutral-900 outline-none placeholder:text-neutral-400 focus:bg-neutral-100/90 dark:bg-white/[0.05] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-white/[0.08]"
            />
          </div>

          {/* Claude/ChatGPT compact height prompt textarea */}
          <textarea
            data-tutorial-target="composer-input"
            aria-label="Paste client project request"
            rows={3}
            value={text}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the client's email, chat message, or rough brief here — e.g. “Build a modern website quickly for our studio with Home, Portfolio, and Contact...”"
            className="panel-scroll min-h-[78px] max-h-[168px] w-full resize-y bg-transparent px-1 py-0.5 text-[15px] leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />

          {/* Attached Files Strip */}
          {attachments.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.07]">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-neutral-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-200"
                >
                  <HugeiconsIcon
                    icon={att.kind === 'image' ? Image01Icon : File01Icon}
                    className="size-3.5 text-neutral-500 dark:text-neutral-400"
                  />
                  <span className="max-w-[160px] truncate">{att.name}</span>
                  <span className="font-mono text-[10px] text-neutral-400">{att.sizeLabel}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() => setAttachments((prev) => prev.filter((item) => item.id !== att.id))}
                    className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:bg-black/5 hover:text-neutral-800 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Uniform 48px (lg) Liquid Glass Control Row — circular Attach & Guided Qs icons */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-black/[0.05] pt-3 dark:border-white/[0.07]">
            <div className="flex items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
              />

              <GlassButton
                size="lg"
                type="button"
                material="tinted"
                aria-label="Attach brief"
                title="Attach document, image, or project brief"
                className="size-12 !px-0 bg-neutral-100/95 text-neutral-800 dark:bg-white/[0.1] dark:text-neutral-100"
                onClick={() => fileInputRef.current?.click()}
              >
                <HugeiconsIcon icon={Attachment01Icon} />
              </GlassButton>

              <div className="relative">
                <GlassButton
                  size="lg"
                  type="button"
                  material="tinted"
                  aria-label={guidedDone ? 'Calibrated' : 'Guided Qs (3)'}
                  title="Guided Questions (3)"
                  className="size-12 !px-0 bg-neutral-100/95 text-neutral-800 dark:bg-white/[0.1] dark:text-neutral-100"
                  onClick={() => setGuidedOpen(true)}
                >
                  <HugeiconsIcon icon={Settings02Icon} />
                </GlassButton>
                {guidedDone && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0d0e10]"
                  />
                )}
              </div>
            </div>

            <div data-tutorial-target="composer-submit">
              <GlassActionButton
                aria-label="Continue & Split Review"
                resetKey={actionResetKey}
                size="lg"
                material="tinted"
                className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                pendingLabel="Auditing brief"
                successLabel="Analyzed"
                onAction={runAnalysis}
                onActionError={() => setActionResetKey((k) => k + 1)}
                sweep={{
                  from: 'center',
                  colors: BRIEF_SWEEP_COLORS,
                  change: () => {
                    onAnalyze({
                      title: title.trim() || 'Untitled Client Brief',
                      clientName: clientName.trim() || 'Client Request',
                      rawText: text.trim(),
                      attachments,
                      guided,
                    })
                  },
                }}
              >
                Continue & Split Review
              </GlassActionButton>
            </div>
          </div>
        </div>

        <p className="mt-3.5 text-center font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
          Attach files or calibrate 3 scope questions, then continue to review
        </p>
      </motion.div>

      <GuidedQuestionsDialog
        open={guidedOpen}
        onOpenChange={setGuidedOpen}
        initialAnswers={guided}
        onConfirm={(next) => {
          setGuided(next)
          setGuidedDone(true)
        }}
      />
    </div>
  )
}
