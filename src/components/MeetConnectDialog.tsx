import { HugeiconsIcon } from '@hugeicons/react'
import { PlayIcon, VideoReplayIcon } from '@hugeicons/core-free-icons'
import { useEffect, useState } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { detectExtension } from '@/lib/meetBridge'
import type { BriefProject } from '@/types/brief'

interface MeetConnectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: BriefProject
  /** Called when the freelancer picks Connect Meet (real call) or demo */
  onStart: (opts: { source: 'extension' | 'demo'; meetUrl?: string }) => void
}

function normalizeMeetUrl(raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`
  try {
    const u = new URL(withProto)
    return u.hostname === 'meet.google.com' ? u.toString() : null
  } catch {
    return null
  }
}

export function MeetConnectDialog({ open, onOpenChange, project, onStart }: MeetConnectDialogProps) {
  const [link, setLink] = useState('')
  const [extensionFound, setExtensionFound] = useState<boolean | null>(null)

  useEffect(() => {
    if (!open) return
    setExtensionFound(null)
    let cancelled = false
    detectExtension().then((ok) => {
      if (!cancelled) setExtensionFound(ok)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  const linkInvalid = link.trim().length > 0 && !normalizeMeetUrl(link)

  const connect = () => {
    const url = normalizeMeetUrl(link)
    if (link.trim() && !url) return
    const target = url ?? 'https://meet.google.com/new'
    window.open(target, '_blank', 'noopener')
    onStart({ source: 'extension', meetUrl: url ?? undefined })
    onOpenChange(false)
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent tint={0.94} blur={14} dim={0.42} className="w-[min(30rem,calc(100%-2rem))]">
        <GlassDialogTitle>Both rounds done. Talk it through live?</GlassDialogTitle>
        <GlassDialogDescription>
          “{project.title}” has used its 2 written follow-ups. Jump on a Google Meet and Clarifi will
          listen alongside, sorting what you and the client say into Told, Unclear and Missing as you
          speak.
        </GlassDialogDescription>

        <div className="space-y-3 text-left">
          <label className="block">
            <span className="font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
              Meet link (optional)
            </span>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="meet.google.com/abc-defg-hij — or leave empty to start a new meeting"
              className="mt-1.5 w-full rounded-2xl border border-black/[0.08] bg-white/90 px-3.5 py-2.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-black/25 dark:border-white/12 dark:bg-white/[0.05] dark:text-white dark:focus:border-white/30"
            />
            {linkInvalid && (
              <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                That does not look like a meet.google.com link.
              </span>
            )}
          </label>

          <div
            className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
              extensionFound
                ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-500/12 text-amber-900 dark:text-amber-300'
            }`}
          >
            {extensionFound === null && 'Checking for the Clarifi Meet extension…'}
            {extensionFound === true && 'Clarifi Meet extension detected. Captions will stream in automatically.'}
            {extensionFound === false &&
              'Extension not detected. Load the extension/ folder in chrome://extensions (Developer mode), reload this page, or try the demo meeting below.'}
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Not now</GlassDialogClose>
          <GlassButton
            size="md"
            material="clear"
            icon={<HugeiconsIcon icon={PlayIcon} />}
            iconPosition="start"
            onClick={() => {
              onStart({ source: 'demo' })
              onOpenChange(false)
            }}
          >
            Demo meeting
          </GlassButton>
          <GlassButton
            size="md"
            material="tinted"
            className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
            icon={<HugeiconsIcon icon={VideoReplayIcon} />}
            iconPosition="start"
            onClick={connect}
          >
            Connect Meet
          </GlassButton>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
