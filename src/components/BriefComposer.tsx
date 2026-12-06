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
import { ACCEPTED_FILES, MAX_UPLOAD_BYTES } from '@/lib/briefsApi'
import type { BriefAttachment, BriefProject, FreelancerProfile, GuidedAnswers } from '@/types/brief'

interface BriefComposerProps {
  profile: FreelancerProfile
  initialTitle: string
  initialClientName: string
  initialText: string
  /** Files already uploaded for this brief. */
  attachments: BriefAttachment[]
  initialGuided: GuidedAnswers
  onUploadFiles: (files: File[]) => Promise<void>
  onRemoveAttachment: (attachmentId: string) => void
  /** Runs the analysis on the server; rejects on failure. */
  onAnalyze: (payload: {
    title: string
    clientName: string
    rawText: string
    guided: GuidedAnswers
  }) => Promise<BriefProject>
  /** Called with the analysed brief once the page transition plays. */
  onAnalyzed: (project: BriefProject) => void
}

const BRIEF_SWEEP_COLORS = ['#0f172a', '#2563eb', '#60a5fa', '#e0f2fe']

const EXTRACT_NOTE: Record<BriefAttachment['extractStatus'], string | null> = {
  ok: null,
  skipped: 'Image: shown to the AI as context',
  empty: 'No text found',
  unsupported: 'Text not readable',
  failed: 'Text not readable',
}

export function BriefComposer({
  profile,
  initialTitle,
  initialClientName,
  initialText,
  attachments,
  initialGuided,
  onUploadFiles,
  onRemoveAttachment,
  onAnalyze,
  onAnalyzed,
}: BriefComposerProps) {
  const [title, setTitle] = useState(initialTitle)
  const [clientName, setClientName] = useState(initialClientName)
  const [text, setText] = useState(initialText)
  const [uploading, setUploading] = useState(0)
  const analyzedRef = useRef<BriefProject | null>(null)
  const [guided, setGuided] = useState<GuidedAnswers>(initialGuided)
  const [guidedOpen, setGuidedOpen] = useState(false)
  const [guidedDone, setGuidedDone] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [actionResetKey, setActionResetKey] = useState(0)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const list = Array.from(files)
    const tooBig = list.filter((f) => f.size > MAX_UPLOAD_BYTES)
    if (tooBig.length) {
      toast.warning('Some files are larger than 10 MB', { description: tooBig.map((f) => f.name).join(', ') })
    }
    const ok = list.filter((f) => f.size <= MAX_UPLOAD_BYTES)
    if (!ok.length) return
    setUploading((n) => n + ok.length)
    try {
      await onUploadFiles(ok)
    } finally {
      setUploading((n) => n - ok.length)
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void addFiles(e.target.files)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    void addFiles(e.dataTransfer.files)
  }

  const runAnalysis = async () => {
    if (!text.trim()) {
      toast.warning('Paste a client request first', {
        description: 'Drop in an email, Slack message, or pick a sample prompt above.',
      })
      throw new Error('Empty brief')
    }
    if (uploading > 0) {
      toast.info('Files are still uploading', { description: 'Wait a moment, then continue.' })
      throw new Error('Uploads pending')
    }
    analyzedRef.current = null
    try {
      analyzedRef.current = await onAnalyze({
        title: title.trim(),
        clientName: clientName.trim(),
        rawText: text.trim(),
        guided,
      })
    } catch (error) {
      toast.error('Analysis failed', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
      throw error
    }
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
          {(attachments.length > 0 || uploading > 0) && (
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
                  {EXTRACT_NOTE[att.extractStatus] && (
                    <span className="font-mono text-[10px] text-amber-700">{EXTRACT_NOTE[att.extractStatus]}</span>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() => onRemoveAttachment(att.id)}
                    className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:bg-black/5 hover:text-neutral-800"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
                  </button>
                </span>
              ))}
              {uploading > 0 && (
                <span className="inline-flex items-center gap-2 rounded-full border border-dashed border-black/[0.1] px-3 py-1.5 font-mono text-[11px] text-neutral-500">
                  Uploading {uploading} file{uploading > 1 ? 's' : ''}…
                </span>
              )}
            </div>
          )}

          {/* Uniform 48px (lg) Liquid Glass Control Row */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-black/[0.05] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_FILES}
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
                  if (analyzedRef.current) onAnalyzed(analyzedRef.current)
                },
              }}
            >
              Continue & Split Review
            </GlassActionButton>
          </div>
        </motion.div>

        <p className="mt-4 text-center font-mono text-[11px] text-neutral-400">
          Attach PDFs, Word files, text or images · Every confirmed point is checked against the client&apos;s exact words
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
