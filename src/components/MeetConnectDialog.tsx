import { PlayIcon, Video01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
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
  /** True when Clarifi offers the call by itself (both written follow-up rounds are used up). */
  offer: boolean
  /** Connect Meet (a real call through the extension) or the scripted demo call. */
  onStart: (opts: { source: 'extension' | 'demo'; meetUrl?: string }) => void
}

function normalizeMeetUrl(raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`
  try {
    const u = new URL(withProto)
    return u.protocol === 'https:' && u.hostname === 'meet.google.com' ? `${u.origin}${u.pathname}` : null
  } catch {
    return null
  }
}

/** Starts a live call: opens Google Meet with the extension listening, or plays the demo call. */
export function MeetConnectDialog({ open, onOpenChange, project, offer, onStart }: MeetConnectDialogProps) {
  const [link, setLink] = useState('')
  /** undefined = checking, null = not installed, string = extension version */
  const [extension, setExtension] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) setExtension(undefined)
    })
    detectExtension().then((version) => {
      if (!cancelled) setExtension(version)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  const linkInvalid = link.trim().length > 0 && !normalizeMeetUrl(link)
  const isDraft = project.stage === 'composer'

  const connect = () => {
    const url = normalizeMeetUrl(link)
    if (link.trim() && !url) return
    window.open(url ?? 'https://meet.google.com/new', '_blank', 'noopener')
    onStart({ source: 'extension', meetUrl: url ?? undefined })
    setLink('')
    onOpenChange(false)
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent tint={0.94} blur={14} dim={0.42} className="w-[min(30rem,calc(100%-2rem))]">
        <GlassDialogTitle>{offer ? 'Both rounds done. Talk it through live?' : 'Connect a Google Meet call'}</GlassDialogTitle>
        <GlassDialogDescription>
          {offer
            ? `“${project.title}” has used its 2 written follow-ups. Jump on a Google Meet and Clarifi will listen alongside, sorting what you and the client say into Told, Unclear and Missing as you speak.`
            : isDraft
              ? 'Clarifi listens to the call and, when it ends, reviews the transcript as this brief: what was confirmed, what stayed unclear and what is still missing.'
              : `Clarifi listens to the call and sorts what is said into Told, Unclear and Missing. When it ends, “${project.title}” is updated with what was confirmed.`}
        </GlassDialogDescription>

        <div className="space-y-3 text-left">
          <label className="block">
            <span className="font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
              Meet link (optional)
            </span>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') connect()
              }}
              placeholder="meet.google.com/abc-defg-hij, or leave empty for a new meeting"
              className="mt-1.5 w-full rounded-2xl border border-black/[0.08] bg-white/90 px-3.5 py-2.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-black/25 dark:border-white/12 dark:bg-white/[0.05] dark:text-white dark:focus:border-white/30"
            />
            {linkInvalid && (
              <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                That does not look like a meet.google.com link.
              </span>
            )}
          </label>

          <div
            role="status"
            className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
              extension
                ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                : extension === null
                  ? 'bg-amber-500/12 text-amber-900 dark:text-amber-300'
                  : 'bg-black/[0.04] text-neutral-600 dark:bg-white/[0.06] dark:text-neutral-300'
            }`}
          >
            {extension === undefined && 'Checking for the Clarifi extension…'}
            {typeof extension === 'string' &&
              'Clarifi extension found. It turns on Meet captions and streams the conversation here.'}
            {extension === null &&
              'The Clarifi Chrome extension (version 1.2 or later) was not found. Install or update it, reload this page, or try the demo meeting.'}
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
            icon={<HugeiconsIcon icon={Video01Icon} />}
            iconPosition="start"
            disabled={linkInvalid}
            onClick={connect}
          >
            Connect Meet
          </GlassButton>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
