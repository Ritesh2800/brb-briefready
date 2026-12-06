import { HugeiconsIcon } from '@hugeicons/react'
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  MessageEdit01Icon,
  Link02Icon,
} from '@hugeicons/core-free-icons'
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { useState } from 'react'

import {
  GlassActionButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
} from '@/components/liquid-glass'
import {
  GlassPopupContext,
  GlassPopupSurface,
  useGlassPopup,
} from '@/components/liquid-glass/glass-popup'
import { toast } from '@/components/liquid-glass/glass-toast'
import { formatWhen } from '@/lib/format'
import type { ThemeMode } from '@/lib/themeSweep'
import type { BriefProject } from '@/types/brief'

interface FloatingReplyDockProps {
  project: BriefProject
  sidebarOpen?: boolean
  theme?: ThemeMode
  /** Sends the reply to the server; rejects on failure. */
  onSubmitFollowUp: (replyText: string) => Promise<unknown>
  /** Opens the shareable client form and any submitted answers. */
  onOpenFormPreview: () => void
}

export function FloatingReplyDock({
  project,
  sidebarOpen = false,
  theme = 'light',
  onSubmitFollowUp,
  onOpenFormPreview,
}: FloatingReplyDockProps) {
  const popup = useGlassPopup({ opening: 'grow', liveReflection: true })
  const [open, setOpen] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [resetBtnKey, setResetBtnKey] = useState(0)

  const maxReached = project.iteration >= 2

  const pendingSubmissions = project.submissions.filter((s) => s.appliedRound === null)

  const handleApply = async () => {
    if (!replyText.trim()) {
      toast.error('Paste the client follow-up response first')
      throw new Error('Empty follow-up')
    }
    try {
      await onSubmitFollowUp(replyText.trim())
    } catch (error) {
      toast.error('Could not process the reply', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
      throw error
    }
    setReplyText('')
    setResetBtnKey((k) => k + 1)
    setOpen(false)
  }

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-3 transition-[padding] duration-300 sm:bottom-5 ${
        sidebarOpen ? 'lg:pl-[320px]' : ''
      }`}
    >
      <div className="pointer-events-auto max-w-full">
        <Popover open={open} onOpenChange={setOpen}>
          <GlassPopupContext.Provider value={popup}>
            {/* Trigger pill: frosted dark smoked glass (clear material) in Dark Mode, high-contrast dark pill in Light Mode */}
            <GlassButtonGroup
              aria-label="Client follow-up reply"
              size="lg"
              material={theme === 'dark' ? 'clear' : 'tinted'}
              className={
                theme === 'dark'
                  ? 'border border-white/25 bg-[#1c1f26]/85 text-neutral-100 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)]'
                  : 'bg-neutral-950 text-white'
              }
            >
              <PopoverTrigger
                render={
                  <GlassButtonGroupItem
                    aria-label={
                      maxReached
                        ? 'Follow-up rounds complete'
                        : `Process client reply (Round ${project.iteration + 1}/2)`
                    }
                    className="px-4 text-[13px] sm:px-5 sm:text-sm"
                  >
                    <HugeiconsIcon
                      icon={maxReached ? CheckmarkCircle02Icon : MessageEdit01Icon}
                    />
                    <span>
                      {maxReached
                        ? '2/2 Rounds Final'
                        : `Update with Reply (${project.iteration}/2)`}
                    </span>
                  </GlassButtonGroupItem>
                }
              />
            </GlassButtonGroup>

            {/* Growing Glass Card Popover anchored above the bottom pill */}
            <PopoverContent
              data-glass-popup=""
              data-glass-skip=""
              side="top"
              align="center"
              sideOffset={10}
              className="group/glass w-[min(27rem,calc(100vw-2rem))] rounded-[26px] p-4 text-neutral-950 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-950 dark:text-white"
            >
              <GlassPopupSurface popup={popup} />
              <GlassPopupContext.Provider value={null}>
                <div data-glass-list="" className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] font-medium uppercase tracking-wider opacity-55">
                        Follow-up Iteration {project.iteration} / 2
                      </p>
                      <h3 className="text-sm font-semibold">
                        {maxReached
                          ? 'Maximum 2 iterations reached'
                          : `Process Round ${project.iteration + 1} Reply`}
                      </h3>
                    </div>

                    <button
                      type="button"
                      aria-label="Close reply box"
                      onClick={() => setOpen(false)}
                      className="cursor-pointer rounded-full p-1.5 opacity-60 transition-opacity hover:bg-current/10 hover:opacity-100"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
                    </button>
                  </div>

                  {/* Past round summary badges if any */}
                  {project.followUps.length > 0 && (
                    <div className="max-h-24 space-y-1.5 overflow-y-auto pr-0.5">
                      {project.followUps.map((f) => (
                        <div
                          key={f.round}
                          className="rounded-xl bg-current/[0.06] px-3 py-2 text-xs"
                        >
                          <span className="font-mono text-[10px] font-semibold opacity-65">
                            R{f.round} · {f.source === 'client_form' ? 'Form answers' : 'Reply'} ·{' '}
                            {formatWhen(f.timestamp)} · +{f.resolvedCount} resolved:
                          </span>{' '}
                          <span className="whitespace-pre-wrap opacity-85">“{f.clientReply}”</span>
                          {f.summaryNote && <p className="mt-1 opacity-60">{f.summaryNote}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {maxReached ? (
                    <p className="rounded-2xl bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                      Both follow-up rounds have been incorporated. Copy the verified brief above or start a new brief.
                    </p>
                  ) : (
                    <>
                      <textarea
                        aria-label={`Paste client Round ${project.iteration + 1} reply`}
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Paste the client's reply or form answers to update scope & questions..."
                        className="panel-scroll w-full resize-none rounded-2xl border border-current/10 bg-current/[0.04] p-3 text-sm leading-relaxed outline-none placeholder:opacity-45 focus:border-current/25"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false)
                            onOpenFormPreview()
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-current/8 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-current/14"
                        >
                          <HugeiconsIcon icon={Link02Icon} className="size-3.5" />
                          {pendingSubmissions.length
                            ? `${pendingSubmissions.length} form answer${pendingSubmissions.length > 1 ? 's' : ''} waiting`
                            : 'Client form & answers'}
                        </button>

                        <GlassActionButton
                          aria-label={`Apply Round ${project.iteration + 1}/2`}
                          resetKey={resetBtnKey}
                          size="sm"
                          material="tinted"
                          className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                          pendingLabel="Updating"
                          successLabel="Updated"
                          onAction={handleApply}
                          onActionError={() => setResetBtnKey((k) => k + 1)}
                        >
                          {`Update Round ${project.iteration + 1}/2`}
                        </GlassActionButton>
                      </div>
                    </>
                  )}
                </div>
              </GlassPopupContext.Provider>
            </PopoverContent>
          </GlassPopupContext.Provider>
        </Popover>
      </div>
    </div>
  )
}
