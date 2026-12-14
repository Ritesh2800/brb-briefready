import { Field, FieldLabel } from '@ui-sdk/react/field'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link04Icon } from '@hugeicons/core-free-icons'
import { useRef, useState } from 'react'

import { GlassActionButton, GlassButton } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import { checkProfileUrl, PROFILE_URL_MAX, type ProfileLinkKind } from '@/lib/professionalProfile'

export interface ProfileLinks {
  fiverrUrl: string
  upworkUrl: string
}

interface ProfileLinksDialogProps {
  open: boolean
  /** Escape returns to the onboarding form (only while nothing is saving). */
  onDismiss: () => void
  initial: ProfileLinks
  /** Finishes onboarding with these links ('' for none). Rejects on failure; the dialog stays open. */
  onFinish: (links: ProfileLinks) => Promise<void>
  /** Called after a successful finish (inside the page sweep for "Save and continue"). */
  onDone: (links: ProfileLinks) => void
  sweepColors: readonly string[]
}

// Onboarding is a light screen over a teal photo: keep the popup's glass white (not the dark
// glass it would pick over the darker backdrop) so the text stays readable.
const PANE_OPTICS = {
  tintColor: '#ffffff',
  dark: { tintColor: '#ffffff', borderColor: '#000000', borderAlpha: 0.08 },
}

const INPUT_OPTICS = {
  tintColor: '#ffffff',
  borderColor: '#0f172a',
  borderAlpha: 0.14,
  borderWidth: 0.9,
  shadow: 0.16,
  shadowSoftness: 14,
  shadowOffset: 6,
}

const FIELDS: {
  key: keyof ProfileLinks
  kind: ProfileLinkKind
  label: string
  placeholder: string
}[] = [
  {
    key: 'fiverrUrl',
    kind: 'fiverr',
    label: 'Fiverr Profile URL',
    placeholder: 'https://www.fiverr.com/username',
  },
  {
    key: 'upworkUrl',
    kind: 'upwork',
    label: 'Upwork Profile URL',
    placeholder: 'https://www.upwork.com/freelancers/username',
  },
]

type Errors = Partial<Record<keyof ProfileLinks, string>>

class LinkValidationError extends Error {}

/** Final, optional onboarding step: connect Fiverr / Upwork profiles, or skip. */
export function ProfileLinksDialog({
  open,
  onDismiss,
  initial,
  onFinish,
  onDone,
  sweepColors,
}: ProfileLinksDialogProps) {
  const [links, setLinks] = useState<ProfileLinks>(initial)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const busy = saving || skipping
  const saved = useRef<ProfileLinks>(initial)

  const validate = (): { links: ProfileLinks; errors: Errors } => {
    const next: ProfileLinks = { fiverrUrl: '', upworkUrl: '' }
    const found: Errors = {}
    for (const f of FIELDS) {
      const checked = checkProfileUrl(f.kind, links[f.key])
      if (checked.ok) next[f.key] = checked.value
      else found[f.key] = checked.error
    }
    return { links: next, errors: found }
  }

  const checkOne = (f: (typeof FIELDS)[number]) => {
    const checked = checkProfileUrl(f.kind, links[f.key])
    setErrors((prev) => ({
      ...prev,
      [f.key]: checked.ok ? undefined : checked.error,
    }))
  }

  const skip = async () => {
    if (busy) return
    setSkipping(true)
    const none = { fiverrUrl: '', upworkUrl: '' }
    try {
      await onFinish(none)
      onDone(none)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not finish onboarding')
      setSkipping(false)
    }
  }

  return (
    <GlassDialog alert open={open} onOpenChange={(next) => !next && !busy && onDismiss()}>
      <GlassDialogContent
        tint={0.94}
        blur={14}
        dim={0.42}
        optics={PANE_OPTICS}
        className="w-[min(30rem,calc(100%-2rem))] gap-5 px-6 pt-6 pb-5 text-neutral-900 sm:px-7 sm:pt-7"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] tracking-[0.08em] text-neutral-500 uppercase">Optional</span>
            <GlassDialogTitle className="text-xl leading-7 tracking-[-0.02em]">One last thing...</GlassDialogTitle>
            <GlassDialogDescription className="mt-0 text-sm leading-5 text-neutral-700 opacity-100">
              Have profiles on Fiverr or Upwork? Connect them to help clients discover your professional presence.
            </GlassDialogDescription>
          </div>

          <div className="flex flex-col gap-4">
            {FIELDS.map((f) => (
              <Field key={f.key} name={f.key} invalid={Boolean(errors[f.key])} className="relative">
                <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">{f.label}</FieldLabel>
                <GlassInput
                  size="lg"
                  tint={0.88}
                  blur={8}
                  optics={INPUT_OPTICS}
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  spellCheck={false}
                  maxLength={PROFILE_URL_MAX}
                  placeholder={f.placeholder}
                  value={links[f.key]}
                  disabled={busy}
                  aria-invalid={Boolean(errors[f.key])}
                  aria-describedby={errors[f.key] ? `${f.key}-error` : undefined}
                  onValueChange={(v) => {
                    setLinks((prev) => ({ ...prev, [f.key]: String(v) }))
                    if (errors[f.key]) setErrors((prev) => ({ ...prev, [f.key]: undefined }))
                  }}
                  onBlur={() => checkOne(f)}
                  start={<HugeiconsIcon icon={Link04Icon} />}
                  className="w-full"
                />
                {errors[f.key] && (
                  <p id={`${f.key}-error`} role="alert" className="mt-1.5 pl-1 text-xs font-medium text-rose-600">
                    {errors[f.key]}
                  </p>
                )}
              </Field>
            ))}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-black/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-end">
          <GlassButton
            size="lg"
            disabled={busy}
            onClick={() => void skip()}
            tint={0.92}
            // White glass like the popup itself, so the page behind never shows through.
            className="w-full justify-center text-neutral-900 [--glass-tint:#ffffff] sm:w-auto"
          >
            {skipping ? 'Finishing…' : 'Skip for now'}
          </GlassButton>
          <div className="flex justify-end">
            <GlassActionButton
              aria-label="Save and continue"
              size="lg"
              material="tinted"
              className="bg-neutral-950 text-white"
              disabled={skipping}
              pendingLabel="Saving"
              successLabel="Saved"
              errorLabel="Try again"
              onAction={async () => {
                const checked = validate()
                setErrors(checked.errors)
                if (Object.keys(checked.errors).length) throw new LinkValidationError('Fix the highlighted link.')
                setSaving(true)
                try {
                  await onFinish(checked.links)
                  saved.current = checked.links
                } catch (error) {
                  setSaving(false)
                  throw error
                }
              }}
              onActionError={(error) => {
                if (error instanceof LinkValidationError) return
                toast.error(error instanceof Error ? error.message : 'Could not save your profile links')
              }}
              sweep={{
                from: 'center',
                colors: sweepColors,
                change: () => onDone(saved.current),
              }}
            >
              Save and continue
            </GlassActionButton>
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}
