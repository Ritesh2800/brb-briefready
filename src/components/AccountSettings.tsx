import { HugeiconsIcon } from '@hugeicons/react'
import { Delete02Icon, LockPasswordIcon, Mail01Icon } from '@hugeicons/core-free-icons'
import { useState, type FormEvent, type ReactNode } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import { changeEmail, deleteAccount, updatePassword } from '@/lib/authApi'

export interface AccountInfo {
  name: string
  email: string
  avatarUrl: string | null
  /** Sign-in methods linked to the account, e.g. ['google', 'email']. */
  providers: string[]
}

interface AccountSettingsProps {
  account: AccountInfo
  /** Called after the account was deleted and signed out. */
  onDeleted: () => void
}

const INPUT =
  'h-11 w-full rounded-2xl border border-black/[0.08] bg-neutral-50/70 px-4 text-sm text-neutral-900 outline-none focus:bg-white focus:ring-2 focus:ring-[#3291FF] dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:bg-white/[0.08]'

const PROVIDER_LABEL: Record<string, string> = { google: 'Google', github: 'GitHub', email: 'Email & password' }

type Status = { kind: 'ok' | 'error'; text: string } | null

function StatusLine({ status }: { status: Status }) {
  if (!status) return null
  return (
    <p
      role={status.kind === 'error' ? 'alert' : 'status'}
      className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
        status.kind === 'error'
          ? 'bg-rose-500/12 text-rose-800 dark:text-rose-300'
          : 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
      }`}
    >
      {status.text}
    </p>
  )
}

function Section({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  return (
    <section className="border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-white">
        {icon}
        {title}
      </h3>
      <p className="mt-0.5 mb-3 text-xs text-neutral-500 dark:text-neutral-400">{hint}</p>
      {children}
    </section>
  )
}

/** Profile → Account: sign-in methods, email change, password, and account deletion. */
export function AccountSettings({ account, onDeleted }: AccountSettingsProps) {
  const hasPassword = account.providers.includes('email')

  const [newEmail, setNewEmail] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailStatus, setEmailStatus] = useState<Status>(null)

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordStatus, setPasswordStatus] = useState<Status>(null)

  const [deleteText, setDeleteText] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteStatus, setDeleteStatus] = useState<Status>(null)

  const submitEmail = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const next = newEmail.trim()
    if (!next || emailBusy) return
    if (next.toLowerCase() === account.email.toLowerCase()) {
      setEmailStatus({ kind: 'error', text: 'That is already your email.' })
      return
    }
    setEmailBusy(true)
    setEmailStatus(null)
    try {
      await changeEmail(next)
      setEmailStatus({
        kind: 'ok',
        text: `Check ${next} for a confirmation link (and your current inbox, if asked). Your email changes once it is confirmed.`,
      })
      setNewEmail('')
    } catch (err) {
      setEmailStatus({ kind: 'error', text: err instanceof Error ? err.message : 'Could not change your email.' })
    } finally {
      setEmailBusy(false)
    }
  }

  const submitPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (passwordBusy) return
    if (password.length < 8) {
      setPasswordStatus({ kind: 'error', text: 'Use at least 8 characters.' })
      return
    }
    if (password !== confirm) {
      setPasswordStatus({ kind: 'error', text: 'The two passwords do not match.' })
      return
    }
    setPasswordBusy(true)
    setPasswordStatus(null)
    try {
      await updatePassword(password)
      setPasswordStatus({
        kind: 'ok',
        text: hasPassword
          ? 'Password updated.'
          : `Password set. You can now also log in with ${account.email} and this password.`,
      })
      setPassword('')
      setConfirm('')
    } catch (err) {
      setPasswordStatus({ kind: 'error', text: err instanceof Error ? err.message : 'Could not update your password.' })
    } finally {
      setPasswordBusy(false)
    }
  }

  const submitDelete = async () => {
    if (deleteText !== 'DELETE' || deleteBusy) return
    setDeleteBusy(true)
    setDeleteStatus(null)
    try {
      await deleteAccount()
      onDeleted()
    } catch (err) {
      setDeleteStatus({ kind: 'error', text: err instanceof Error ? err.message : 'Could not delete your account.' })
      setDeleteBusy(false)
    }
  }

  const initials =
    (account.name || account.email)
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'

  return (
    <div className="br-card-shadow mt-6 rounded-[28px] border border-black/[0.07] bg-white p-6 sm:p-8 dark:border-white/10 dark:bg-[#0d0e10]">
      <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">Account</h2>

      <div className="mt-4 mb-5 flex items-center gap-3.5">
        {account.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- provider avatar URL (Google / GitHub), any host
          <img
            src={account.avatarUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="size-12 rounded-full border border-black/[0.06] object-cover dark:border-white/10"
          />
        ) : (
          <span className="grid size-12 place-items-center rounded-full bg-neutral-100 text-sm font-semibold text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
            {initials}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-neutral-950 dark:text-white">{account.name || 'Your account'}</p>
          <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">{account.email}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {account.providers.map((p) => (
              <span
                key={p}
                className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] text-neutral-600 dark:bg-white/[0.07] dark:text-neutral-300"
              >
                {PROVIDER_LABEL[p] ?? p}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-5">
        <Section
          icon={<HugeiconsIcon icon={Mail01Icon} className="size-4 text-neutral-500" />}
          title="Email address"
          hint="We send a confirmation link; your sign-in email changes once you confirm it."
        >
          <form onSubmit={(e) => void submitEmail(e)} className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="email"
              required
              autoComplete="email"
              aria-label="New email address"
              placeholder="new@studio.co"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className={INPUT}
            />
            <GlassButton type="submit" size="lg" className="shrink-0" disabled={emailBusy || !newEmail.trim()}>
              {emailBusy ? 'Sending…' : 'Change email'}
            </GlassButton>
          </form>
          <div className="mt-2.5">
            <StatusLine status={emailStatus} />
          </div>
        </Section>

        <Section
          icon={<HugeiconsIcon icon={LockPasswordIcon} className="size-4 text-neutral-500" />}
          title={hasPassword ? 'Change password' : 'Set a password'}
          hint={
            hasPassword
              ? 'Pick a new password for logging in with email.'
              : 'Add a password so you can also log in with your email, not only Google / GitHub.'
          }
        >
          <form onSubmit={(e) => void submitPassword(e)} className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="password"
              autoComplete="new-password"
              aria-label="New password"
              placeholder="New password (8+ characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT}
            />
            <input
              type="password"
              autoComplete="new-password"
              aria-label="Confirm new password"
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={INPUT}
            />
            <GlassButton type="submit" size="lg" disabled={passwordBusy || !password || !confirm}>
              {passwordBusy ? 'Saving…' : hasPassword ? 'Update' : 'Set password'}
            </GlassButton>
          </form>
          <div className="mt-2.5">
            <StatusLine status={passwordStatus} />
          </div>
        </Section>

        <Section
          icon={<HugeiconsIcon icon={Delete02Icon} className="size-4 text-rose-500" />}
          title="Delete account"
          hint="Permanently deletes your profile, every brief, uploaded file and client answer. This cannot be undone."
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              autoComplete="off"
              aria-label="Type DELETE to confirm"
              placeholder="Type DELETE to confirm"
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              className={INPUT}
            />
            <button
              type="button"
              onClick={() => void submitDelete()}
              disabled={deleteText !== 'DELETE' || deleteBusy}
              className="h-11 shrink-0 cursor-pointer rounded-full bg-rose-600 px-5 text-sm font-medium text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {deleteBusy ? 'Deleting…' : 'Delete my account'}
            </button>
          </div>
          <div className="mt-2.5">
            <StatusLine status={deleteStatus} />
          </div>
        </Section>
      </div>
    </div>
  )
}
