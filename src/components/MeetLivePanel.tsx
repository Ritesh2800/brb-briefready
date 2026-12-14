import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import type { MeetBoard, MeetBoardItem, MeetLine } from '@/types/brief'

interface MeetLivePanelProps {
  projectTitle: string
  lines: MeetLine[]
  board: MeetBoard
  source: 'extension' | 'demo'
  extensionConnected: boolean
  onEnd: () => void
  onMinimize: () => void
}

type BoardTab = 'told' | 'unclear' | 'missing'

const TABS: { id: BoardTab; label: string; dot: string; chip: string }[] = [
  { id: 'told', label: "What's told", dot: 'bg-emerald-500', chip: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300' },
  { id: 'unclear', label: 'Unclear', dot: 'bg-amber-500', chip: 'bg-amber-500/14 text-amber-900 dark:text-amber-300' },
  { id: 'missing', label: "What's missing", dot: 'bg-rose-500', chip: 'bg-rose-500/12 text-rose-800 dark:text-rose-300' },
]

function BoardList({ items, tab }: { items: MeetBoardItem[]; tab: BoardTab }) {
  if (items.length === 0) {
    return (
      <p className="px-1 py-3 text-xs text-neutral-500 dark:text-neutral-400">
        {tab === 'told' && 'Nothing confirmed yet. Details appear here the moment they are spoken.'}
        {tab === 'unclear' && 'No vague wording caught so far.'}
        {tab === 'missing' && 'Everything on the checklist has been covered.'}
      </p>
    )
  }
  return (
    <ul className="space-y-1.5">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.li
            key={it.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
            className="rounded-xl border border-black/[0.06] bg-white/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.05]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">{it.label}</span>
              <span className="font-mono text-[9px] tracking-wide text-neutral-400 uppercase dark:text-neutral-500">
                {it.category}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-neutral-600 dark:text-neutral-300">
              {tab === 'told' && it.speaker ? `${it.speaker}: ` : ''}
              {it.detail}
            </p>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

/** The live call beside the brief: transcript on top, Told / Unclear / Missing boards below. */
export function MeetLivePanel({
  projectTitle,
  lines,
  board,
  source,
  extensionConnected,
  onEnd,
  onMinimize,
}: MeetLivePanelProps) {
  const [tab, setTab] = useState<BoardTab>('told')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [lines.length])

  const counts: Record<BoardTab, number> = {
    told: board.told.length,
    unclear: board.unclear.length,
    missing: board.missing.length,
  }

  const waiting = source === 'extension' && lines.length === 0

  return (
    <motion.aside
      aria-label="Clarifi live meeting panel"
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.45 }}
      className="fixed inset-x-3 bottom-20 z-30 flex max-h-[78dvh] flex-col overflow-hidden rounded-[26px] border border-black/[0.08] bg-white/92 text-neutral-950 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-20 sm:max-h-none sm:w-[380px] dark:border-white/12 dark:bg-[#14161a]/92 dark:text-white"
    >
      <header className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-3 dark:border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-rose-500" />
            </span>
            <h3 className="text-sm font-semibold tracking-tight">Clarifi · Live call</h3>
          </div>
          <p className="mt-0.5 truncate font-mono text-[10px] tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
            {source === 'demo'
              ? 'Demo meeting'
              : extensionConnected
                ? 'Google Meet · extension linked'
                : 'Google Meet · waiting for extension'}{' '}
            · {board.coveragePct}% covered
          </p>
          <p className="mt-0.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">{projectTitle}</p>
        </div>
        <button
          type="button"
          aria-label="Minimize live panel"
          onClick={onMinimize}
          className="cursor-pointer rounded-full p-1.5 opacity-60 transition-opacity hover:bg-current/10 hover:opacity-100"
        >
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
        </button>
      </header>

      {/* Live transcript */}
      <div className="flex min-h-0 flex-1 basis-[42%] flex-col border-b border-black/[0.06] dark:border-white/10">
        <p className="px-4 pt-3 pb-1 font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
          Live transcript
        </p>
        <div ref={scrollRef} className="panel-scroll min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-3">
          {waiting && (
            <p className="rounded-xl bg-amber-500/12 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
              Waiting for captions. Join the call in the Meet tab: Clarifi switches on Meet&apos;s captions there
              and streams the conversation here. Keep this tab open until the call ends.
            </p>
          )}
          {lines.map((l) => (
            <div key={l.id} className={`flex ${l.role === 'freelancer' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs leading-snug ${
                  l.role === 'freelancer'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'bg-black/[0.05] text-neutral-900 dark:bg-white/10 dark:text-neutral-100'
                }`}
              >
                <span className="mb-0.5 block font-mono text-[9px] tracking-wide uppercase opacity-60">
                  {l.speaker}
                </span>
                {l.text}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Boards */}
      <div className="flex min-h-0 flex-1 basis-[46%] flex-col px-3 pt-3">
        <div role="tablist" className="mb-2 flex gap-1 rounded-full bg-black/[0.05] p-1 dark:bg-white/[0.07]">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-[11px] font-medium transition-colors ${
                tab === t.id
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-white/15 dark:text-white'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              <span className={`size-1.5 rounded-full ${t.dot}`} />
              {t.label}
              <span className={`rounded-full px-1.5 font-mono text-[10px] tabular-nums ${t.chip}`}>
                {counts[t.id]}
              </span>
            </button>
          ))}
        </div>
        <div className="panel-scroll min-h-0 flex-1 overflow-y-auto pb-3">
          <BoardList items={board[tab]} tab={tab} />
        </div>
      </div>

      <footer className="border-t border-black/[0.06] p-3 dark:border-white/10">
        <button
          type="button"
          onClick={onEnd}
          className="w-full cursor-pointer rounded-full bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-neutral-950"
        >
          End call &amp; summarize
        </button>
      </footer>
    </motion.aside>
  )
}
