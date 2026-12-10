import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowUp02Icon, Delete02Icon, Link02Icon } from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { ClarifiHexagon } from '@/components/ClarifiLogo'
import { EditableDraftSection } from '@/components/EditableDraftSection'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { ProjectTrackersSection } from '@/components/ProjectTrackersSection'
import { SplitReviewStage } from '@/components/SplitReviewStage'
import { analyzeDemo, DemoApiError, toDemoProject } from '@/lib/demoApi'
import { syncReviewItemMove, toggleTodoItem } from '@/lib/reviewMoves'
import type { BriefProject } from '@/types/brief'

/** Same cap as the public demo endpoint. */
const MAX_CHARS = 4000
const HISTORY_KEY = 'clarifi_extension_history_v1'
const MAX_HISTORY = 8

/** Message the extension's side panel posts into this iframe. */
interface AnalyzeMessage {
  source: 'clarifi-extension'
  type: 'analyze'
  id: string
  text: string
  pageTitle?: string
  pageUrl?: string
}

type Entry = {
  id: string
  text: string
  /** The selection was longer than MAX_CHARS and only the start was reviewed. */
  trimmed: boolean
  pageTitle?: string
  pageUrl?: string
} & (
  | { status: 'pending' }
  | { status: 'done'; project: BriefProject }
  | { status: 'error'; message: string; rateLimited: boolean }
)

function isAnalyzeMessage(data: unknown): data is AnalyzeMessage {
  if (!data || typeof data !== 'object') return false
  const d = data as Record<string, unknown>
  return d.source === 'clarifi-extension' && d.type === 'analyze' && typeof d.id === 'string' && typeof d.text === 'string'
}

function readHistory(): Entry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const parsed = raw ? (JSON.parse(raw) as Entry[]) : []
    return Array.isArray(parsed) ? parsed.filter((e) => e?.status === 'done') : []
  } catch {
    return []
  }
}

function writeHistory(entries: Entry[]) {
  try {
    const done = entries.filter((e) => e.status === 'done').slice(0, MAX_HISTORY)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(done))
  } catch {
    // Storage blocked or full: results just won't survive closing the panel.
  }
}

function hostOf(url?: string): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** Opens the full Clarifi app (signed-in workspace) in a normal tab. */
function openWorkspace() {
  window.open(window.location.origin, '_blank', 'noopener')
}

/**
 * The Chrome extension's side panel. Text selected on any page arrives by postMessage, runs
 * through the same OpenRouter (Nemotron) review as the workspace, and is shown with the
 * workspace's own review board, draft message and trackers, newest first.
 */
export function ExtensionPanel() {
  const [entries, setEntries] = useState<Entry[]>(() => readHistory())
  const [draft, setDraft] = useState('')
  const seenIds = useRef(new Set<string>())
  const inExtension = typeof window !== 'undefined' && window.parent !== window

  useEffect(() => {
    writeHistory(entries)
  }, [entries])

  const patchEntry = useCallback((id: string, patch: Partial<BriefProject>) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id && e.status === 'done' ? { ...e, project: { ...e.project, ...patch } } : e)),
    )
  }, [])

  const analyze = useCallback(async (input: { id: string; text: string; pageTitle?: string; pageUrl?: string }) => {
    const clean = input.text.replace(/\r\n/g, '\n').trim()
    if (!clean || seenIds.current.has(input.id)) return
    seenIds.current.add(input.id)

    const trimmed = clean.length > MAX_CHARS
    const text = trimmed ? clean.slice(0, MAX_CHARS) : clean
    const base = { id: input.id, text, trimmed, pageTitle: input.pageTitle, pageUrl: input.pageUrl }
    setEntries((prev) => [{ ...base, status: 'pending' }, ...prev])

    let next: Entry
    try {
      const analysis = await analyzeDemo(text)
      const host = hostOf(input.pageUrl)
      const project = toDemoProject({
        id: `ext-${input.id}`,
        title: host ? `From ${host}` : input.pageUrl === undefined ? 'Pasted message' : 'Selected text',
        originalText: text,
        analysis,
      })
      next = { ...base, status: 'done', project }
    } catch (error) {
      const err = error instanceof DemoApiError ? error : new DemoApiError('Something went wrong.', 0)
      next = { ...base, status: 'error', message: err.message, rateLimited: err.status === 429 }
    }
    setEntries((prev) => prev.map((e) => (e.id === input.id ? next : e)))
  }, [])

  // Receive selections from the extension, then tell it we're ready for them.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || !event.origin.startsWith('chrome-extension://')) return
      if (!isAnalyzeMessage(event.data)) return
      const { id, text, pageTitle, pageUrl } = event.data
      void analyze({ id, text, pageTitle, pageUrl })
    }
    window.addEventListener('message', onMessage)
    if (window.parent !== window) window.parent.postMessage({ source: 'clarifi-panel', type: 'ready' }, '*')
    return () => window.removeEventListener('message', onMessage)
  }, [analyze])

  const sendDraft = () => {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    void analyze({ id: `typed-${Date.now()}`, text })
  }

  const retry = (entry: Entry) => {
    setEntries((prev) => prev.filter((e) => e.id !== entry.id))
    seenIds.current.delete(entry.id)
    void analyze({ id: `${entry.id}-r${Date.now()}`, text: entry.text, pageTitle: entry.pageTitle, pageUrl: entry.pageUrl })
  }

  const needsWorkspace = () => {
    toast.info('Open this brief in the Clarifi workspace', {
      description: 'Client form links need a saved brief. Sign in to Clarifi to create one.',
    })
    openWorkspace()
  }

  return (
    <div className="relative min-h-dvh w-full bg-[var(--br-bg)] text-neutral-950 dark:text-white">
      <GlassStyles />
      <GlassToaster side="top" align="end" offset={12} tint={0.78} blur={12} title="Clarifi Alerts" />

      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-black/[0.06] bg-[var(--br-bg)]/90 px-3 py-2 backdrop-blur-md dark:border-white/10">
        <div className="flex items-center gap-2">
          <ClarifiHexagon size={22} />
          <span className="text-sm font-semibold tracking-tight">Clarifi</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openWorkspace}
            className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <HugeiconsIcon icon={Link02Icon} className="size-3.5" />
            Workspace
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setEntries((prev) => prev.filter((e) => e.status === 'pending'))}
              className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
              Clear
            </button>
          )}
        </div>
      </header>

      <main className="flex flex-col gap-10 px-3 pt-4 pb-32">
        {entries.length === 0 ? (
          <EmptyState inExtension={inExtension} />
        ) : (
          entries.map((entry) => (
            <article key={entry.id} className="flex flex-col gap-4">
              <SourceLine entry={entry} />
              {entry.status === 'pending' && <Thinking text={entry.text} />}
              {entry.status === 'error' && (
                <ErrorCard
                  message={entry.message}
                  rateLimited={entry.rateLimited}
                  onRetry={() => retry(entry)}
                />
              )}
              {entry.status === 'done' && (
                <>
                  <SplitReviewStage
                    project={entry.project}
                    splitPulseKey={1}
                    allowEditWording={false}
                    onReanalyzeText={() => undefined}
                    onMoveReviewItem={(itemId, status) =>
                      patchEntry(entry.id, syncReviewItemMove(entry.project, itemId, status))
                    }
                  />
                  <EditableDraftSection
                    project={entry.project}
                    onUpdateDraft={(patch) => patchEntry(entry.id, patch)}
                    onOpenFormPreview={needsWorkspace}
                    onViewResponse={needsWorkspace}
                    onCopyFormLink={needsWorkspace}
                  />
                  <ProjectTrackersSection
                    project={entry.project}
                    onToggleTodo={(todoId, done) => patchEntry(entry.id, toggleTodoItem(entry.project, todoId, done))}
                  />
                </>
              )}
            </article>
          ))
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[var(--br-bg)] via-[var(--br-bg)]/95 to-transparent pt-8">
        <div className="pointer-events-auto px-3 pb-3">
          <Composer value={draft} onChange={setDraft} onSend={sendDraft} />
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function EmptyState({ inExtension }: { inExtension: boolean }) {
  return (
    <div className="flex flex-col items-center px-2 pt-16 text-center">
      <ClarifiHexagon size={40} />
      <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-balance">See what your client didn&apos;t say.</h1>
      <p className="mt-2 max-w-[320px] text-[13px] leading-relaxed text-pretty text-neutral-500">
        {inExtension ? (
          <>
            Select a client&apos;s message on any page, right-click it and choose{' '}
            <span className="font-medium text-neutral-800 dark:text-neutral-200">Send to Clarifi</span>. Or paste it
            below.
          </>
        ) : (
          <>Paste a client&apos;s message below to review it.</>
        )}
      </p>
    </div>
  )
}

function SourceLine({ entry }: { entry: Entry }) {
  const host = hostOf(entry.pageUrl)
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-medium tracking-wide text-neutral-400 uppercase">
        <span>{entry.pageUrl ? 'Selected text' : 'Pasted text'}</span>
        {host && entry.pageUrl && (
          <a
            href={entry.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={entry.pageTitle || entry.pageUrl}
            className="truncate normal-case hover:text-neutral-700 hover:underline dark:hover:text-neutral-200"
          >
            {host}
          </a>
        )}
      </div>
      {entry.trimmed && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
          The selection was long, so only the first {MAX_CHARS.toLocaleString()} characters were reviewed.
        </p>
      )}
    </div>
  )
}

function Thinking({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="ml-auto w-fit max-w-[92%] rounded-[18px] bg-neutral-200/70 px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap dark:bg-white/10">
        {text.length > 600 ? `${text.slice(0, 600)}…` : text}
      </div>
      <div className="flex items-center gap-3" aria-label="Clarifi is reviewing the message">
        <ClarifiHexagon size={24} />
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="size-1.5 rounded-full bg-neutral-400"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
            />
          ))}
        </div>
        <span className="text-xs text-neutral-500">Reviewing… this can take up to a minute.</span>
      </div>
    </div>
  )
}

function ErrorCard({ message, rateLimited, onRetry }: { message: string; rateLimited: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3">
      <ClarifiHexagon size={24} />
      <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-900">
        <p>{message}</p>
        <div className="mt-2 flex items-center gap-3 text-xs font-medium">
          <button type="button" onClick={onRetry} className="cursor-pointer underline underline-offset-2">
            Try again
          </button>
          {rateLimited && (
            <button type="button" onClick={openWorkspace} className="cursor-pointer underline underline-offset-2">
              Open Clarifi
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Composer({ value, onChange, onSend }: { value: string; onChange: (v: string) => void; onSend: () => void }) {
  const canSend = value.trim().length > 0
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (canSend) onSend()
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (canSend) onSend()
      }}
      className="flex items-end gap-2 rounded-[22px] border border-neutral-200 bg-white py-1.5 pr-1.5 pl-3.5 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] focus-within:border-neutral-300 dark:border-white/10 dark:bg-neutral-900"
    >
      <textarea
        aria-label="Paste a client message"
        rows={1}
        value={value}
        maxLength={MAX_CHARS}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Paste a client's message…"
        className="no-scrollbar field-sizing-content max-h-[140px] min-h-[22px] flex-1 resize-none self-center bg-transparent py-1 text-[13px] leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-white"
      />
      <button
        type="submit"
        disabled={!canSend}
        aria-label="Review message"
        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-neutral-950 text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
      >
        <HugeiconsIcon icon={ArrowUp02Icon} className="size-4" />
      </button>
    </form>
  )
}

export default ExtensionPanel
