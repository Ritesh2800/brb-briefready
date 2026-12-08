import { useState } from 'react'

import { GlassTabs } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import type { GuidedAnswers } from '@/types/brief'

interface GuidedQuestionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialAnswers: GuidedAnswers
  onConfirm: (answers: GuidedAnswers) => void
}

export function GuidedQuestionsDialog({
  open,
  onOpenChange,
  initialAnswers,
  onConfirm,
}: GuidedQuestionsDialogProps) {
  const [answers, setAnswers] = useState<GuidedAnswers>(initialAnswers)

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent
        tint={0.94}
        blur={14}
        dim={0.4}
        className="w-[min(32rem,calc(100%-2rem))]"
      >
        <GlassDialogTitle>Quick Scope Calibration</GlassDialogTitle>
        <GlassDialogDescription>
          Confirm 3 quick guardrails for this project. Clarifi uses them when it writes your client questions and
          checklist.
        </GlassDialogDescription>

        <div className="mt-1 flex flex-col gap-4 text-left">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              1. How will you price this engagement?
            </p>
            <GlassTabs
              aria-label="Pricing model"
              size="sm"
              value={answers.pricingModel}
              onValueChange={(val) =>
                setAnswers((prev) => ({
                  ...prev,
                  pricingModel: val as GuidedAnswers['pricingModel'],
                }))
              }
              options={[
                { value: 'Fixed scope', label: 'Fixed scope' },
                { value: 'Milestone-based', label: 'Milestones' },
                { value: 'Hourly / Retainer', label: 'Hourly' },
              ]}
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              2. Who provides copy & final content?
            </p>
            <GlassTabs
              aria-label="Content responsibility"
              size="sm"
              value={answers.contentOwner}
              onValueChange={(val) =>
                setAnswers((prev) => ({
                  ...prev,
                  contentOwner: val as GuidedAnswers['contentOwner'],
                }))
              }
              options={[
                { value: 'Client provides', label: 'Client provides' },
                { value: 'Freelancer writes', label: 'I write it' },
                { value: 'To be decided', label: 'TBC' },
              ]}
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              3. Included revision cap
            </p>
            <GlassTabs
              aria-label="Revision cap"
              size="sm"
              value={answers.revisionRounds}
              onValueChange={(val) =>
                setAnswers((prev) => ({
                  ...prev,
                  revisionRounds: val as GuidedAnswers['revisionRounds'],
                }))
              }
              options={[
                { value: '2 rounds', label: '2 rounds' },
                { value: '3 rounds', label: '3 rounds' },
                { value: 'Flexible', label: 'Flexible' },
              ]}
            />
          </div>

          <div>
            <label
              htmlFor="guided-extra-notes"
              className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              Any out-of-scope guardrail? (optional)
            </label>
            <input
              id="guided-extra-notes"
              type="text"
              value={answers.extraNotes}
              onChange={(e) => setAnswers((prev) => ({ ...prev, extraNotes: e.target.value }))}
              placeholder="e.g. Exclude SEO migration & backend hosting"
              className="h-11 w-full rounded-2xl border border-black/[0.08] bg-black/[0.03] px-4 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-[#3291FF] dark:border-white/12 dark:bg-white/[0.05] dark:text-white dark:placeholder:text-neutral-500"
            />
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Skip</GlassDialogClose>
          <GlassDialogClose variant="solid" onClick={() => onConfirm(answers)}>
            Save guardrails
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
