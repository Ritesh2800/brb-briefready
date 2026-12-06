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
    toast.success(`Attached ${next.length} file${next.length > 1 ? 's' : ''}`, {
      description: next.map((f) => f.name).join(', '),
    })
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
      toast.warning('Paste a client request first', {
        description: 'Drop in an email, Slack message, or pick a sample prompt above.',
      })
      throw new Error('Empty brief')
    }
    await new Promise((resolve) => setTimeout(resolve, 680))
  }

  return (
    <div className="relative flex min-h-[calc(100dvh-2rem)] w-full flex-col items-center justify-center px-4 pt-20 pb-12 sm:px-8">
      {/* Ambient refraction grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-glass-grid opacity-70 [mask-image:radial-gradient(ellipse_62%_56%_at_50%_46%,#000_25%,transparent_82%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[360px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-sky-50/70 via-white to-amber-50/50 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.45 }}
        className="relative z-10 flex w-full max-w-3xl flex-col items-center"
      >
        {/* Editorial Header */}
        <div className="mb-7 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-white/90 px-3 py-1 font-mono text-[11px] text-neutral-600 shadow-xs">
            <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
            {profile.discipline} · Intake Ready
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-neutral-950 sm:text-[42px] sm:leading-[1.08]">
            Paste the client request.
            <span className="block font-normal text-neutral-400">
              Clarify every detail before work begins.
            </span>
          </h1>
        </div>

        {/* Sample quick-fill pills */}
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 font-mono text-[11px] text-neutral-400">Try sample:</span>
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="cursor-pointer rounded-full border border-black/[0.07] bg-white/90 px-3 py-1 text-xs font-medium text-neutral-700 transition-all duration-150 hover:border-black/20 hover:bg-white hover:text-neutral-950 active:scale-[0.97]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Main Claude-style Centered Composer Card */}
        <motion.div
          animate={{
            scale: focused ? 1.008 : 1,
            y: focused ? -2 : 0,
            boxShadow: focused
              ? '0 28px 70px -24px rgba(10,10,11,0.18), 0 0 0 1px rgba(10,10,11,0.12)'
              : '0 18px 48px -24px rgba(10,10,11,0.12), 0 0 0 1px rgba(10,10,11,0.07)',
          }}
          transition={{ type: 'spring', bounce: 0, duration: 0.34 }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`relative w-full overflow-hidden rounded-[28px] bg-white/95 p-4 backdrop-blur-xl transition-colors sm:p-5 ${
            dragging ? 'ring-2 ring-sky-500/60 bg-sky-50/30' : ''
          }`}
        >
          {/* Optional concise project metadata row (reveals smoothly on focus or when filled) */}
          <div className="mb-3 grid grid-cols-1 gap-2 border-b border-black/[0.05] pb-3 sm:grid-cols-2">
            <input
              type="text"
              aria-label="Project title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onFocus={() => setFocused(true)}
              placeholder="Project title (e.g., Northbound Website)"
              className="h-9 rounded-xl bg-neutral-50/80 px-3 text-xs font-medium text-neutral-900 outline-none placeholder:text-neutral-400 focus:bg-neutral-100/80"
            />
            <input
              type="text"
              aria-label="Client name"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              onFocus={() => setFocused(true)}
              placeholder="Client / Company (e.g., Maya Lin)"
              className="h-9 rounded-xl bg-neutral-50/80 px-3 text-xs font-medium text-neutral-900 outline-none placeholder:text-neutral-400 focus:bg-neutral-100/80"
            />
          </div>

          <textarea
            aria-label="Paste client project request"
            rows={6}
            value={text}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the client's email, chat message, or rough brief here — e.g. “Build a modern website quickly for our studio with Home, Portfolio, and Contact...”"
            className="panel-scroll w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 sm:text-base"
          />

          {/* Attached Files Strip */}
          {attachments.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-black/[0.05] pt-3">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-full border border-black/[0.07] bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700"
                >
                  <HugeiconsIcon
                    icon={att.kind === 'image' ? Image01Icon : File01Icon}
                    className="size-3.5 text-neutral-500"
                  />
                  <span className="max-w-[180px] truncate">{att.name}</span>
                  <span className="font-mono text-[10px] text-neutral-400">{att.sizeLabel}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() => setAttachments((prev) => prev.filter((item) => item.id !== att.id))}
                    className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:bg-black/5 hover:text-neutral-800"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Uniform 48px (lg) Liquid Glass Control Row */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-black/[0.05] pt-4">
            <div className="flex flex-wrap items-center gap-2">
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
                icon={<HugeiconsIcon icon={Attachment01Icon} />}
                iconPosition="start"
                onClick={() => fileInputRef.current?.click()}
              >
                Attach brief
              </GlassButton>

              <GlassButton
                size="lg"
                type="button"
                aria-label={guidedDone ? 'Calibrated' : 'Guided Qs (3)'}
                icon={<HugeiconsIcon icon={Settings02Icon} />}
                iconPosition="start"
                onClick={() => setGuidedOpen(true)}
              >
                {guidedDone ? 'Calibrated ✓' : 'Guided Qs (3)'}
              </GlassButton>
            </div>

            <GlassActionButton
              aria-label="Continue & Split Review"
              resetKey={actionResetKey}
              size="lg"
              material="tinted"
              className="bg-neutral-950 text-white"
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
        </motion.div>

        <p className="mt-4 text-center font-mono text-[11px] text-neutral-400">
          Press Continue to run Liquid Glass droplet merge → full-page wave sweep → split audit
        </p>
      </motion.div>

      {/* Guided Question Pop-up (Requirement #4) */}
      <GuidedQuestionsDialog
        open={guidedOpen}
        onOpenChange={setGuidedOpen}
        initialAnswers={guided}
        onConfirm={(next) => {
          setGuided(next)
          setGuidedDone(true)
          toast.success('Scope guardrails saved', {
            description: `${next.pricingModel} · ${next.contentOwner} · ${next.revisionRounds}`,
          })
        }}
      />
    </div>
  )
}
