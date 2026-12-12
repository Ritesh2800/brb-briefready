import { HugeiconsIcon } from '@hugeicons/react'
import { Copy01Icon } from '@hugeicons/core-free-icons'

import { GlassButton } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { MeetBoardItem, MeetSession } from '@/types/brief'

interface MeetSummaryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session: MeetSession | null
  projectTitle: string
}

function Section({
  title,
  tone,
  children,
}: {
  title: string
  tone: 'emerald' | 'amber' | 'rose' | 'neutral'
  children: React.ReactNode
}) {
  const dot = {
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    neutral: 'bg-neutral-400',
  }[tone]
  return (
    <section className="rounded-2xl border border-black/[0.07] bg-white/95 p-3.5 dark:border-white/10 dark:bg-white/[0.05]">
      <h4 className="flex items-center gap-2 font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
        <span className={`size-1.5 rounded-full ${dot}`} />
        {title}
      </h4>
      <div className="mt-2 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200">{children}</div>
    </section>
  )
}

function ItemList({ items }: { items: MeetBoardItem[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.id}>
          <span className="font-semibold">{i.label}</span>
          <span className="text-neutral-600 dark:text-neutral-300"> — {i.detail}</span>
        </li>
      ))}
    </ul>
  )
}

function coverageLabel(summary: MeetSession['summary']) {
  return summary.coverageBefore === summary.coverageAfter
    ? `${summary.coverageAfter}% (unchanged)`
    : `${summary.coverageBefore}% → ${summary.coverageAfter}%`
}

function overviewText(summary: MeetSession['summary']) {
  if (summary.coverageBefore !== summary.coverageAfter) return summary.overview
  return summary.overview.replace(/ moved the brief from (\d+)% to \d+% covered\./,
    '. No additional brief topics were recognized.')
}

export function buildSummaryText(session: MeetSession, projectTitle: string): string {
  const { summary } = session
  const b = summary.board
  const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join('\n') : '- None')
  return [
    `Meeting summary · ${projectTitle}`,
    `${summary.durationLabel} · ${summary.lineCount} lines · coverage ${coverageLabel(summary)}`,
    '',
    overviewText(summary),
    '',
    'Told / confirmed',
    list(b.told.map((i) => `${i.label}: ${i.detail}`)),
    '',
    'Decisions',
    list(b.decisions),
    '',
    'Action items',
    list(b.actionItems),
    '',
    'Still unclear',
    list(b.unclear.map((i) => `${i.label}: ${i.detail}`)),
    '',
    'Still missing',
    list(b.missing.map((i) => `${i.label}: ${i.detail}`)),
  ].join('\n')
}

export function MeetSummaryDialog({ open, onOpenChange, session, projectTitle }: MeetSummaryDialogProps) {
  if (!session) return null
  const { summary } = session
  const b = summary.board

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText(session, projectTitle))
      toast.success('Meeting summary copied')
    } catch {
      toast.error('Could not copy. Select the text manually.')
    }
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent tint={0.94} blur={14} dim={0.42} className="w-[min(42rem,calc(100%-2rem))]">
        <GlassDialogTitle>Summarized Meet · {projectTitle}</GlassDialogTitle>
        <GlassDialogDescription>
          {summary.durationLabel} · {summary.lineCount} lines captured · brief coverage{' '}
          {coverageLabel(summary)} · {session.source === 'demo' ? 'Demo call' : 'Google Meet'}
        </GlassDialogDescription>

        <div className="no-scrollbar max-h-[56vh] space-y-2.5 overflow-y-auto pr-0.5 text-left">
          <Section title="Overview" tone="neutral">
            {overviewText(summary)}
          </Section>

          <Section title={`Told & confirmed (${b.told.length})`} tone="emerald">
            {b.told.length ? <ItemList items={b.told} /> : 'Nothing was confirmed on this call.'}
          </Section>

          {b.decisions.length > 0 && (
            <Section title="Decisions" tone="emerald">
              <ul className="list-disc space-y-1 pl-4">
                {b.decisions.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </Section>
          )}

          {b.actionItems.length > 0 && (
            <Section title="Action items" tone="neutral">
              <ul className="list-disc space-y-1 pl-4">
                {b.actionItems.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Section>
          )}

          {b.unclear.length > 0 && (
            <Section title={`Still unclear (${b.unclear.length})`} tone="amber">
              <ItemList items={b.unclear} />
            </Section>
          )}

          <Section title={`Still missing (${b.missing.length})`} tone="rose">
            {b.missing.length ? <ItemList items={b.missing} /> : 'Every checklist topic was covered.'}
          </Section>

          <details className="rounded-2xl border border-black/[0.07] bg-white/95 p-3.5 text-xs dark:border-white/10 dark:bg-white/[0.05]">
            <summary className="cursor-pointer font-mono text-[10px] font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
              Full transcript ({session.lines.length})
            </summary>
            <div className="mt-2 space-y-1.5 text-neutral-800 dark:text-neutral-200">
              {session.lines.map((l) => (
                <p key={l.id}>
                  <span className="font-semibold">{l.speaker}:</span> {l.text}
                </p>
              ))}
            </div>
          </details>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Close</GlassDialogClose>
          <GlassButton
            size="md"
            material="tinted"
            className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
            icon={<HugeiconsIcon icon={Copy01Icon} />}
            iconPosition="start"
            onClick={copy}
          >
            Copy summary
          </GlassButton>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
