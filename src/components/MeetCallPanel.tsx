import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { ClarifiHexagon } from '@/components/ClarifiLogo'
import { buildMeetBoard, buildMeetSummary, formatDuration, NO_BRIEF, resolveSpeakerRole } from '@/lib/meetEngine'
import type { MeetBoardItem, MeetLine } from '@/types/brief'

/** A caption line as the extension stores it. */
export interface RawCallLine {
  id: string
  speaker: string
  text: string
  /** Seconds since the call started */
  at: number
}

/** The call running in the Meet tab this side panel belongs to (sent by the extension). */
export interface LiveCall {
  status: 'live' | 'ended'
  startedAt: number
  meetUrl?: string
  lines: RawCallLine[]
}

export type SaveTarget = { kind: 'new' } | { kind: 'existing'; briefId: string }

interface MeetCallPanelProps {
  /** null until the extension has sent the call. */
  call: LiveCall | null
  /** Shown instead of the board when there is no call (e.g. not in a meeting yet). */
  note: string
  freelancerName: string
  signedIn: boolean
  /** Analysed briefs the call can be added to (loaded when the call ends). */
  briefs: { id: string; title: string }[] | null
  /** Set once this call was saved; the saved brief shows below the board. */
  saved: boolean
  onStop: () => void
  onRestart: () => void
  onLogin: () => void
  onSave: (target: SaveTarget, lines: MeetLine[]) => Promise<void>
}

const COLUMNS: {
  key: 'told' | 'unclear' | 'missing'
  title: string
  subtitle: string
  empty: string
  dot: string
  accent: string
  badge: string
}[] = [
  {
    key: 'told',
    title: 'Confirmed',
    subtitle: 'Said on the call, with a quote',
    empty: 'Nothing confirmed yet. Details land here the moment they are said.',
    dot: 'bg-emerald-500',
    accent: 'border-l-emerald-500 dark:border-l-emerald-400',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  {
    key: 'unclear',
    title: 'Unclear',
    subtitle: 'Mentioned, but vague',
    empty: 'No vague wording so far.',
    dot: 'bg-amber-500',
    accent: 'border-l-amber-500 dark:border-l-amber-400',
    badge: 'bg-amber-500/12 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  },
  {
    key: 'missing',
    title: 'Missing',
    subtitle: 'Not mentioned yet',
    empty: 'Every topic on the checklist has come up.',
    dot: 'bg-rose-500',
    accent: 'border-l-rose-500 dark:border-l-rose-400',
    badge: 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  },
]

/** Seconds since `startedAt`, ticking once a second while the call is live. */
function useElapsed(startedAt: number | undefined, live: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!live) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [live])
  return startedAt ? Math.max(0, Math.round((now - startedAt) / 1000)) : 0
}

/**
 * Meet mode of the extension's side panel: the live Confirmed / Unclear / Missing board for the
 * call in this Meet tab, the transcript, and (when the call ends) saving it to a brief.
 */
export function MeetCallPanel({
  call,
  note,
  freelancerName,
  signedIn,
  briefs,
  saved,
  onStop,
  onRestart,
  onLogin,
  onSave,
}: MeetCallPanelProps) {
  const lines = useMemo<MeetLine[]>(
    () =>
      (call?.lines ?? []).map((l) => ({
        ...l,
        speaker: l.speaker.trim() || 'Participant',
        role: resolveSpeakerRole(l.speaker, freelancerName),
      })),
    [call?.lines, freelancerName],
  )
  const board = useMemo(() => buildMeetBoard(lines, NO_BRIEF), [lines])
  const live = call?.status === 'live'
  const elapsed = useElapsed(call?.startedAt, live)
  const lastAt = lines.length ? Math.max(...lines.map((l) => l.at)) : 0

  if (!call) {
    return note ? (
      <div className="flex flex-col items-center px-4 pt-16 text-center">
        <ClarifiHexagon size={40} />
        <h1 className="mt-4 text-lg font-semibold tracking-[-0.02em]">Clarifi for Google Meet</h1>
        <p className="mt-2 max-w-[300px] text-[13px] leading-relaxed text-pretty text-neutral-500">
          {note} Clarifi then listens to the call and fills in what&apos;s confirmed, unclear and missing as you talk.
        </p>
      </div>
    ) : (
      <div className="flex items-center gap-3 px-1 pt-6" aria-busy>
        <ClarifiHexagon size={24} />
        <span className="text-xs text-neutral-500">Connecting to the Meet tab…</span>
      </div>
    )
  }

  return (
    <section aria-label="Live Google Meet call" className="@container flex flex-col gap-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {live ? (
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex size-2 rounded-full bg-rose-500" />
              </span>
            ) : (
              <span className="size-2 rounded-full bg-neutral-400" aria-hidden />
            )}
            <h1 className="text-lg font-semibold tracking-[-0.02em]">{live ? 'Live call' : 'Call ended'}</h1>
          </div>
          <p className="mt-0.5 font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
            Google Meet · {formatDuration(live ? elapsed : lastAt)} · {lines.length} line{lines.length === 1 ? '' : 's'} ·{' '}
            {board.coveragePct}% of the brief covered
          </p>
        </div>
        {live ? (
          <button
            type="button"
            onClick={onStop}
            className="shrink-0 cursor-pointer rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
          >
            End call
          </button>
        ) : (
          <button
            type="button"
            onClick={onRestart}
            className="shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:hover:bg-white/10 dark:hover:text-white"
          >
            Start a new call
          </button>
        )}
      </header>

      <div
        className="h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10"
        role="progressbar"
        aria-label="Brief topics covered"
        aria-valuenow={board.coveragePct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          className="h-full rounded-full bg-emerald-500"
          initial={false}
          animate={{ width: `${board.coveragePct}%` }}
          transition={{ type: 'spring', bounce: 0, duration: 0.6 }}
        />
      </div>

      {live && lines.length === 0 && (
        <p className="rounded-2xl bg-sky-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-sky-900 dark:text-sky-200">
          Listening. Clarifi turned on Meet&apos;s captions; start talking and the board fills in. If nothing shows up
          after a few sentences, check that captions (CC) are on in Meet.
        </p>
      )}

      {!live && (
        <SaveCall
          lines={lines}
          board={board}
          signedIn={signedIn}
          briefs={briefs}
          saved={saved}
          onLogin={onLogin}
          onSave={onSave}
        />
      )}

      <div className="grid grid-cols-1 gap-4 @[640px]:grid-cols-3">
        {COLUMNS.map((col) => (
          <BoardColumn key={col.key} col={col} items={board[col.key]} />
        ))}
      </div>

      {(board.decisions.length > 0 || board.actionItems.length > 0) && (
        <div className="lg3d-stage space-y-3 rounded-[22px] p-4 text-xs leading-relaxed">
          {board.decisions.length > 0 && (
            <ListBlock title="Decisions" items={board.decisions} />
          )}
          {board.actionItems.length > 0 && <ListBlock title="Action items" items={board.actionItems} />}
        </div>
      )}

      <Transcript lines={lines} />
    </section>
  )
}

function BoardColumn({ col, items }: { col: (typeof COLUMNS)[number]; items: MeetBoardItem[] }) {
  return (
    <div className="lg3d-stage flex flex-col overflow-hidden rounded-[24px] p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${col.dot}`} aria-hidden />
            <h2 className="text-[15px] font-semibold tracking-tight">{col.title}</h2>
          </div>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{col.subtitle}</p>
        </div>
        <span className={`grid size-6 place-items-center rounded-full font-mono text-[11px] font-semibold tabular-nums ${col.badge}`}>
          {items.length}
        </span>
      </div>
      <ul className="no-scrollbar max-h-[320px] space-y-2.5 overflow-y-auto p-0.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              className={`lg3d-tile-accent rounded-[16px] border-l-[3.5px] p-3 ${col.accent}`}
            >
              <p className="text-[13px] leading-snug font-semibold">{item.label}</p>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                {col.key === 'missing'
                  ? `Ask: ${item.detail}`
                  : `${item.speaker ? `${item.speaker}: ` : ''}“${item.quote ?? item.detail}”`}
              </p>
            </motion.li>
          ))}
        </AnimatePresence>
        {items.length === 0 && (
          <li className="rounded-2xl border border-dashed border-black/[0.09] px-3 py-5 text-center text-xs text-neutral-400 dark:border-white/12 dark:text-neutral-500">
            {col.empty}
          </li>
        )}
      </ul>
    </div>
  )
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-neutral-800 dark:text-neutral-200">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

function Transcript({ lines }: { lines: MeetLine[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const count = lines.length
  const last = lines.at(-1)?.text
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [count, last])
  if (!count) return null
  return (
    <details open className="lg3d-stage rounded-[22px] p-4">
      <summary className="cursor-pointer font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
        Transcript ({count})
      </summary>
      <div ref={ref} className="no-scrollbar mt-3 max-h-[260px] space-y-2 overflow-y-auto">
        {lines.map((l) => (
          <div key={l.id} className={`flex ${l.role === 'freelancer' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs leading-snug ${
                l.role === 'freelancer'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'bg-black/[0.05] text-neutral-900 dark:bg-white/10 dark:text-neutral-100'
              }`}
            >
              <span className="mb-0.5 block font-mono text-[9px] tracking-wide uppercase opacity-60">{l.speaker}</span>
              {l.text}
            </div>
          </div>
        ))}
      </div>
    </details>
  )
}

function SaveCall({
  lines,
  board,
  signedIn,
  briefs,
  saved,
  onLogin,
  onSave,
}: {
  lines: MeetLine[]
  board: ReturnType<typeof buildMeetBoard>
  signedIn: boolean
  briefs: { id: string; title: string }[] | null
  saved: boolean
  onLogin: () => void
  onSave: (target: SaveTarget, lines: MeetLine[]) => Promise<void>
}) {
  const [briefId, setBriefId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const summary = buildMeetSummary(lines, board, 0)

  if (lines.length === 0) {
    return (
      <p className="rounded-2xl bg-black/[0.04] px-3.5 py-2.5 text-xs text-neutral-600 dark:bg-white/[0.06] dark:text-neutral-300">
        Nothing was captured on this call. Meet&apos;s captions must be on while people talk.
      </p>
    )
  }

  const save = async (target: SaveTarget) => {
    setPending(true)
    setError('')
    try {
      await onSave(target, lines)
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Could not save the call. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="lg3d-stage space-y-3 rounded-[22px] p-4">
      <p className="text-[13px] leading-relaxed text-neutral-700 dark:text-neutral-200">{summary.overview}</p>
      {saved ? (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Saved to your workspace. The brief is below.</p>
      ) : !signedIn ? (
        <button
          type="button"
          onClick={onLogin}
          className="cursor-pointer rounded-full bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
        >
          Log in to save this call
        </button>
      ) : (
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => void save({ kind: 'new' })}
            className="cursor-pointer rounded-full bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-60 dark:bg-white dark:text-neutral-950"
          >
            Review as a new brief
          </button>
          {briefs && briefs.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Brief to add this call to"
                value={briefId}
                onChange={(e) => setBriefId(e.target.value)}
                className="min-w-0 flex-1 rounded-full border border-black/[0.08] bg-white px-3 py-1.5 text-xs text-neutral-900 dark:border-white/12 dark:bg-neutral-900 dark:text-white"
              >
                <option value="">Or add it to a brief…</option>
                {briefs.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!briefId || pending}
                onClick={() => void save({ kind: 'existing', briefId })}
                className="shrink-0 cursor-pointer rounded-full border border-black/[0.1] px-3.5 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/10"
              >
                Add
              </button>
            </div>
          )}
          {pending && <p className="text-[11px] text-neutral-500">Saving…</p>}
          {error && (
            <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
