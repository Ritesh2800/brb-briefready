import { Field, FieldLabel } from '@ui-sdk/react/field'
import { HugeiconsIcon } from '@hugeicons/react'
import { LockPasswordIcon } from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useState, type FormEvent } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'
import { updatePassword } from '@/lib/authApi'

interface ResetPasswordViewProps {
  email: string
  /** Called once the new password is saved. */
  onDone: () => void
}

const INPUT_OPTICS = {
  borderColor: '#0f172a',
  borderAlpha: 0.14,
  borderWidth: 0.9,
  shadow: 0.16,
  shadowSoftness: 14,
  shadowOffset: 6,
}

/** /reset-password: the password-reset link signs the user in and lands here to choose a new password. */
export function ResetPasswordView({ email, onDone }: ResetPasswordViewProps) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!e.currentTarget.checkValidity() || saving) return
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await updatePassword(password)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your password. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--br-bg)] px-4 pt-20 pb-12 text-neutral-950">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
        className="w-full max-w-[440px] rounded-[32px] border border-neutral-200 bg-white px-5 py-6 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.25)] sm:p-8"
      >
        <h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Choose a new password</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
          {email ? (
            <>
              For <span className="font-medium text-neutral-950">{email}</span>. You&apos;ll use it to log in with email.
            </>
          ) : (
            "You'll use it to log in with email."
          )}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 flex flex-col gap-4">
          <Field name="new-password" className="relative">
            <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">New password</FieldLabel>
            <GlassInput
              size="lg"
              tint={0.88}
              blur={8}
              optics={INPUT_OPTICS}
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onValueChange={(v) => setPassword(String(v))}
              start={<HugeiconsIcon icon={LockPasswordIcon} />}
              className="w-full"
            />
            <GlassInputError match="valueMissing">Enter a new password.</GlassInputError>
            <GlassInputError match="tooShort">Use at least 8 characters.</GlassInputError>
          </Field>

          <Field name="confirm-password" className="relative">
            <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">Confirm password</FieldLabel>
            <GlassInput
              size="lg"
              tint={0.88}
              blur={8}
              optics={INPUT_OPTICS}
              type="password"
              required
              autoComplete="new-password"
              placeholder="Type it again"
              value={confirm}
              onValueChange={(v) => setConfirm(String(v))}
              start={<HugeiconsIcon icon={LockPasswordIcon} />}
              className="w-full"
            />
            <GlassInputError match="valueMissing">Type the password again.</GlassInputError>
          </Field>

          {error && (
            <p role="alert" className="rounded-2xl bg-rose-500/12 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800">
              {error}
            </p>
          )}

          <GlassButton
            type="submit"
            size="lg"
            material="tinted"
            className="mt-1 w-full bg-neutral-950 text-white"
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save new password'}
          </GlassButton>
        </form>
      </motion.div>
    </div>
  )
}
