import type { Metadata } from 'next'
import { Suspense } from 'react'

import { ClientForm } from './client-form'

export const metadata: Metadata = {
  title: 'Project questions · Clarifi',
  description: 'Answer a few questions so your freelancer can confirm the project scope.',
  robots: { index: false, follow: false },
}

/** Public form a client opens from the freelancer's link. No sign-in. */
export default function ClientFormPage() {
  return (
    <Suspense fallback={<FormShell>Loading…</FormShell>}>
      <ClientForm />
    </Suspense>
  )
}

function FormShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--br-bg)] px-4">
      <p className="font-mono text-xs text-neutral-400">{children}</p>
    </main>
  )
}
