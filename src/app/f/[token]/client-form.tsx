'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { ClientLinkNotice, ClientLinkPage } from '@/components/ClientLinkPage'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import type { ThemeMode } from '@/lib/themeSweep'
import type { PublicForm } from '@/app/api/forms/[token]/route'
import type { FormSubmissionAnswer } from '@/types/brief'

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; form: PublicForm }

export function ClientForm() {
  const params = useParams<{ token: string }>()
  const token = params.token
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  // The root layout applies the client's saved theme before paint; mirror it once the form loads.
  const [theme, setTheme] = useState<ThemeMode>('light')

  useEffect(() => {
    let cancelled = false
    fetch(`/api/forms/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return
        if (res.status === 404) return setState({ status: 'missing' })
        if (!res.ok) return setState({ status: 'error' })
        const data = (await res.json()) as { form: PublicForm }
        setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
        setState({ status: 'ready', form: data.form })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const submit = async ({ name, answers }: { name: string; answers: FormSubmissionAnswer[] }) => {
    let res: Response
    try {
      res = await fetch(`/api/forms/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, answers }),
      })
    } catch {
      throw new Error('Network error. Check your connection and try again.')
    }
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      throw new Error(data.message ?? 'Could not send your answers. Please try again.')
    }
  }

  if (state.status === 'loading') {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--br-bg)] px-4" aria-busy>
        <p className="font-mono text-xs text-neutral-400">Loading…</p>
      </main>
    )
  }

  const from =
    state.status === 'ready' ? state.form.studioName || state.form.freelancerName || 'your freelancer' : 'your freelancer'

  return (
    <>
      <GlassStyles />
      <GlassToaster
        side="top"
        align="end"
        offset={16}
        tint={theme === 'dark' ? 0.84 : 0.78}
        blur={12}
        optics={{
          refraction: 0.4,
          bendDepth: 0.35,
          shadow: 0.14,
          borderAlpha: 0.14,
          dark: { tintColor: '#0d0e10', borderAlpha: 0.18 },
        }}
        title="Clarifi Alerts"
      />
      {state.status === 'missing' ? (
        <ClientLinkNotice title="This form link is not valid">
          Please ask your freelancer for a new link.
        </ClientLinkNotice>
      ) : state.status === 'error' ? (
        <ClientLinkNotice title="Something went wrong">
          This form could not be loaded. Please reload the page.
        </ClientLinkNotice>
      ) : !state.form.open ? (
        <ClientLinkNotice title="This form is closed">Please reply to {from} directly.</ClientLinkNotice>
      ) : (
        <ClientLinkPage form={state.form} theme={theme} onChangeTheme={setTheme} onSubmit={submit} />
      )}
    </>
  )
}
