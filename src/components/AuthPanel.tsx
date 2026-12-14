import { Field, FieldLabel } from '@ui-sdk/react/field'
import { HugeiconsIcon } from '@hugeicons/react'
import { GithubIcon, GoogleIcon, LockPasswordIcon, Mail01Icon, UserIcon } from '@hugeicons/core-free-icons'
import { useState, type FormEvent } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'
import { loginUrl, passwordAuth, requestPasswordReset, type OAuthProvider } from '@/lib/authApi'

export type AuthMode = 'signup' | 'login'

interface AuthPanelProps {
  initialMode?: AuthMode
  /** Called once an email + password sign-in has set the session cookie. */
  onSignedIn: () => void | Promise<void>
}

const AUTH_INPUT_OPTICS = {
  borderColor: '#0f172a',
  borderAlpha: 0.14,
  borderWidth: 0.9,
  shadow: 0.16,
  shadowSoftness: 14,
  shadowOffset: 6,
}

/** Sign up / Log in with Google, GitHub, or email + password. */
export function AuthPanel({ initialMode = 'signup', onSignedIn }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [redirecting, setRedirecting] = useState<OAuthProvider | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmSentTo, setConfirmSentTo] = useState<string | null>(null)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetSentTo, setResetSentTo] = useState<string | null>(null)

  const busy = submitting || redirecting !== null
  const verb = mode === 'signup' ? 'Sign up' : 'Log in'

  const startOAuth = (provider: OAuthProvider) => {
    setRedirecting(provider)
    window.location.assign(loginUrl(provider, '/'))
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!e.currentTarget.checkValidity() || busy) return
    setError(null)
    setSubmitting(true)
    try {
      const status = await passwordAuth(
        mode === 'signup'
          ? { mode, name: name.trim() || undefined, email: email.trim(), password }
          : { mode, email: email.trim(), password },
      )
      if (status === 'confirm-email') {
        setConfirmSentTo(email.trim())
        return
      }
      await onSignedIn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleForgot = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!e.currentTarget.checkValidity() || submitting) return
    setError(null)
    setSubmitting(true)
    try {
      await requestPasswordReset(email.trim())
      setResetSentTo(email.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset link. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (resetSentTo) {
    return (
      <div className="flex flex-col gap-3 py-2">
        <span className="flex size-11 items-center justify-center rounded-full bg-neutral-950/[0.06]">
          <HugeiconsIcon icon={Mail01Icon} className="size-5" />
        </span>
        <h2 className="text-2xl font-semibold tracking-[-0.025em] text-neutral-950">Check your inbox</h2>
        <p className="text-sm leading-relaxed text-neutral-700">
          If an account exists for <span className="font-medium text-neutral-950">{resetSentTo}</span>, we sent a link to
          choose a new password. Open it on this device.
        </p>
        <button
          type="button"
          onClick={() => {
            setResetSentTo(null)
            setForgotOpen(false)
            setMode('login')
          }}
          className="mt-1 w-fit cursor-pointer text-xs font-medium text-neutral-700 underline underline-offset-4 hover:text-neutral-950"
        >
          Back to log in
        </button>
      </div>
    )
  }

  if (forgotOpen) {
    return (
      <div>
        <h2 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 sm:text-3xl">Reset your password</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">
          Enter the email you signed up with and we&apos;ll send you a link to choose a new password.
        </p>
        <form onSubmit={(e) => void handleForgot(e)} noValidate className="mt-5 flex flex-col gap-4">
          <Field name="email" className="relative">
            <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">Email</FieldLabel>
            <GlassInput
              size="lg"
              tint={0.88}
              blur={8}
              optics={AUTH_INPUT_OPTICS}
              type="email"
              required
              autoComplete="email"
              placeholder="alex@studio.co"
              value={email}
              onValueChange={(v) => setEmail(String(v))}
              start={<HugeiconsIcon icon={Mail01Icon} />}
              className="w-full"
            />
            <GlassInputError match="valueMissing">Enter your email address.</GlassInputError>
            <GlassInputError match="typeMismatch">Enter a valid email address.</GlassInputError>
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
            className="w-full bg-neutral-950 text-white"
            disabled={submitting}
          >
            {submitting ? 'Sending link…' : 'Send reset link'}
          </GlassButton>
        </form>
        <button
          type="button"
          onClick={() => {
            setForgotOpen(false)
            setError(null)
          }}
          className="mt-4 cursor-pointer text-xs font-medium text-neutral-700 underline underline-offset-4 hover:text-neutral-950"
        >
          Back to log in
        </button>
      </div>
    )
  }

  if (confirmSentTo) {
    return (
      <div className="flex flex-col gap-3 py-2">
        <span className="flex size-11 items-center justify-center rounded-full bg-neutral-950/[0.06]">
          <HugeiconsIcon icon={Mail01Icon} className="size-5" />
        </span>
        <h2 className="text-2xl font-semibold tracking-[-0.025em] text-neutral-950">Check your inbox</h2>
        <p className="text-sm leading-relaxed text-neutral-700">
          We sent a confirmation link to <span className="font-medium text-neutral-950">{confirmSentTo}</span>. Open it
          on this device to finish signing up.
        </p>
        <button
          type="button"
          onClick={() => {
            setConfirmSentTo(null)
            setMode('login')
          }}
          className="mt-1 w-fit cursor-pointer text-xs font-medium text-neutral-700 underline underline-offset-4 hover:text-neutral-950"
        >
          Already confirmed? Log in
        </button>
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 sm:text-3xl">
        {mode === 'signup' ? 'Create your brief studio.' : 'Welcome back.'}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">
        {mode === 'signup'
          ? 'Replies tailored to your services, clients and tone, with every brief saved.'
          : 'Pick up your saved briefs and client forms.'}
      </p>

      <div className="mt-5">
        <GlassTabs
          aria-label="Authentication mode"
          size="md"
          value={mode}
          onValueChange={(v) => {
            setMode(v as AuthMode)
            setError(null)
          }}
          options={[
            { value: 'signup', label: 'Sign up' },
            { value: 'login', label: 'Log in' },
          ]}
        />
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => startOAuth('google')}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
        >
          <HugeiconsIcon icon={GoogleIcon} className="size-[18px]" />
          {redirecting === 'google' ? 'Redirecting…' : 'Google'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => startOAuth('github')}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white text-[15px] font-semibold text-neutral-900 shadow-sm transition-colors hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
        >
          <HugeiconsIcon icon={GithubIcon} className="size-[18px]" />
          {redirecting === 'github' ? 'Redirecting…' : 'GitHub'}
        </button>
      </div>

      <div className="my-5 flex items-center gap-3 text-[11px] font-medium tracking-wide text-neutral-500 uppercase">
        <span className="h-px flex-1 bg-neutral-950/10" />
        or with email
        <span className="h-px flex-1 bg-neutral-950/10" />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4">
        {mode === 'signup' && (
          <Field name="name" className="relative">
            <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">Your name</FieldLabel>
            <GlassInput
              size="lg"
              tint={0.88}
              blur={8}
              optics={AUTH_INPUT_OPTICS}
              autoComplete="name"
              placeholder="Alex Rivera"
              value={name}
              onValueChange={(v) => setName(String(v))}
              start={<HugeiconsIcon icon={UserIcon} />}
              className="w-full"
            />
          </Field>
        )}

        <Field name="email" className="relative">
          <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">Email</FieldLabel>
          <GlassInput
            size="lg"
            tint={0.88}
            blur={8}
            optics={AUTH_INPUT_OPTICS}
            type="email"
            required
            autoComplete="email"
            placeholder="alex@studio.co"
            value={email}
            onValueChange={(v) => setEmail(String(v))}
            start={<HugeiconsIcon icon={Mail01Icon} />}
            className="w-full"
          />
          <GlassInputError match="valueMissing">Enter your email address.</GlassInputError>
          <GlassInputError match="typeMismatch">Enter a valid email address.</GlassInputError>
        </Field>

        <Field name="password" className="relative">
          <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">Password</FieldLabel>
          <GlassInput
            size="lg"
            tint={0.88}
            blur={8}
            optics={AUTH_INPUT_OPTICS}
            type="password"
            required
            minLength={mode === 'signup' ? 8 : undefined}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
            value={password}
            onValueChange={(v) => setPassword(String(v))}
            start={<HugeiconsIcon icon={LockPasswordIcon} />}
            className="w-full"
          />
          <GlassInputError match="valueMissing">Enter a password.</GlassInputError>
          <GlassInputError match="tooShort">Use at least 8 characters.</GlassInputError>
        </Field>

        {mode === 'login' && (
          <button
            type="button"
            onClick={() => {
              setForgotOpen(true)
              setError(null)
            }}
            className="-mt-2 w-fit cursor-pointer self-end text-xs font-medium text-neutral-600 underline decoration-neutral-950/20 underline-offset-4 hover:text-neutral-950"
          >
            Forgot password?
          </button>
        )}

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
          disabled={busy}
        >
          {submitting ? `${mode === 'signup' ? 'Creating account' : 'Logging in'}…` : `${verb} with email`}
        </GlassButton>
      </form>
    </div>
  )
}
