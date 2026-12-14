import { File01Icon, Video01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

interface MeetDockProps {
  /** A call is running (its panel may be minimized). */
  live: boolean
  /** The live panel is open, so the dock steps aside. */
  panelOpen: boolean
  /** Finished calls on this brief: shows a button for the latest summary. */
  sessionCount: number
  onOpenLive: () => void
  onConnect: () => void
  onOpenSummary: () => void
}

const PILL =
  'pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-full border border-black/[0.08] bg-white/90 px-4 py-2.5 text-[13px] font-semibold text-neutral-950 shadow-[0_8px_28px_-10px_rgba(0,0,0,0.4)] backdrop-blur-xl transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-500 sm:text-sm dark:border-white/15 dark:bg-[#1c1f26]/90 dark:text-white'

/** Bottom-right entry point to Meet mode: connect a call, reopen the live panel or the last summary. */
export function MeetDock({ live, panelOpen, sessionCount, onOpenLive, onConnect, onOpenSummary }: MeetDockProps) {
  if (live && panelOpen) return null
  return (
    <div className="pointer-events-none fixed right-3 bottom-20 z-20 flex flex-col items-end gap-2 sm:right-5 sm:bottom-5">
      {!live && sessionCount > 0 && (
        <button type="button" onClick={onOpenSummary} className={PILL}>
          <HugeiconsIcon icon={File01Icon} className="size-4" />
          Call summary
        </button>
      )}
      <button type="button" onClick={live ? onOpenLive : onConnect} className={PILL}>
        {live ? (
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-rose-500" />
          </span>
        ) : (
          <HugeiconsIcon icon={Video01Icon} className="size-4" />
        )}
        {live ? 'Live call' : 'Connect Meet'}
      </button>
    </div>
  )
}
