interface MeetDockProps {
  /** 'live' = a call is running; 'ready' = rounds done, no call yet; 'summary' = a finished call exists */
  mode: 'live' | 'ready' | 'summary'
  panelOpen: boolean
  onClick: () => void
}

const LABELS: Record<MeetDockProps['mode'], string> = {
  live: 'Live call',
  ready: 'Connect Meet',
  summary: 'Summarized Meet',
}

export function MeetDock({ mode, panelOpen, onClick }: MeetDockProps) {
  if (mode === 'live' && panelOpen) return null
  return (
    <div className="pointer-events-none fixed right-3 bottom-20 z-20 sm:right-5 sm:bottom-5">
      <button
        type="button"
        onClick={onClick}
        className="pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-full border border-black/[0.08] bg-white/90 px-4 py-2.5 text-[13px] font-semibold text-neutral-950 shadow-[0_8px_28px_-10px_rgba(0,0,0,0.4)] backdrop-blur-xl transition-transform hover:scale-[1.03] sm:text-sm dark:border-white/15 dark:bg-[#1c1f26]/90 dark:text-white"
      >
        {mode === 'live' && (
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-rose-500" />
          </span>
        )}
        {LABELS[mode]}
      </button>
    </div>
  )
}
