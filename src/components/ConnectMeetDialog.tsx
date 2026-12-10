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
import { getProjectPairingCode } from '@/lib/meetingSummary'
import type { BriefProject } from '@/types/brief'

interface ConnectMeetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BriefProject
}

export function ConnectMeetDialog({ open, onOpenChange, project }: ConnectMeetDialogProps) {
  const [copiedCode, setCopiedCode] = useState(false)
  const pairingCode = getProjectPairingCode(project.id)

  const handleCopyCode = async (btn: HTMLElement) => {
    try {
      await navigator.clipboard.writeText(pairingCode)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = pairingCode
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      if (!ok) {
        toast.error('Unable to copy pairing code')
        return
      }
    }
    lightGlass(btn)
    const rect = btn.getBoundingClientRect()
    gatherPage(
      { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      { keep: btn, span: 150 },
    )
    setCopiedCode(true)
    window.setTimeout(() => setCopiedCode(false), 1800)
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="max-w-lg rounded-[28px] p-6 sm:p-7">
        <GlassDialogTitle className="flex items-center gap-2 text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
          <HugeiconsIcon icon={Link02Icon} className="size-5 text-sky-600 dark:text-sky-400" />
          Connect Google Meet
        </GlassDialogTitle>
        <GlassDialogDescription className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">
          Pair live call captions from the Clarifi Chrome extension into{' '}
          <span className="font-medium text-neutral-900 dark:text-neutral-200">{project.title}</span>.
          Meeting summaries update your trackers without consuming a follow-up round.
        </GlassDialogDescription>

        <div className="mt-5 space-y-4">
          <div className="lg3d-tile rounded-[22px] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold text-neutral-500 uppercase dark:text-neutral-400">
                  Project Pairing Code
                </p>
                <p className="mt-1 font-mono text-lg font-bold tracking-wide text-neutral-950 dark:text-white">
                  {pairingCode}
                </p>
              </div>

              <GlassButton
                size="sm"
                material="clear"
                icon={<HugeiconsIcon icon={copiedCode ? CheckmarkCircle02Icon : Copy01Icon} />}
                onClick={(e) => handleCopyCode(e.currentTarget)}
              >
                {copiedCode ? 'Copied' : 'Copy code'}
              </GlassButton>
            </div>
          </div>

          <div className="rounded-2xl border border-black/[0.06] bg-black/[0.025] p-4 text-xs leading-relaxed text-neutral-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-neutral-300">
            <p className="font-semibold text-neutral-900 dark:text-white">How to pair:</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li>Open the Clarifi extension popup and paste this pairing code.</li>
              <li>Optionally set your custom SUMMARIZE_URL (or leave blank for the mock summarizer).</li>
              <li>Join a Google Meet call — Clarifi enables captions and syncs every ~2 minutes and on call end.</li>
            </ol>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-200">
            <strong>Transcription consent notice:</strong> Always let participants know before
            capturing live captions or generating meeting summaries.
          </div>
        </div>

        <GlassDialogFooter className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <a
            href="/mock-meet.html"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:underline dark:text-sky-300"
          >
            Open local Mock Meet tester
            <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-3.5" />
          </a>

          <GlassDialogClose>Done</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
