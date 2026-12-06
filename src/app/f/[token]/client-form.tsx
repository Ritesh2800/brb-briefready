'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'

interface PublicForm {
  title: string
  clientName: string
  freelancerName: string
  studioName: string
  open: boolean
  iteration: number
  questions: { id: string; question: string; priority: string }[]
}

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; form: PublicForm }

export function ClientForm() {
  const params = useParams<{ token: string }>()
  const token = params.token
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/forms/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return
        if (res.status === 404) return setState({ status: 'missing' })
        if (!res.ok) return setState({ status: 'error' })
        const data = (await res.json()) as { form: PublicForm }
        setState({ status: 'ready', form: data.form })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (state.status !== 'ready') return
    const filled = state.form.questions
      .map((q) => ({ questionId: q.id, question: q.question, answer: (answers[q.id] ?? '').trim() }))
      .filter((a) => a.answer)
    if (!filled.length) {
      setError('Please answer at least one question.')
      return
    }
    setSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/forms/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), answers: filled }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string }
        setError(data.message ?? 'Could not send your answers. Please try again.')
        return
      }
      setSent(true)
    } catch {
      setError('Network error. Check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  if (state.status === 'loading') return <Shell>Loading…</Shell>
  if (state.status === 'missing')
    return <Shell>This form link is not valid. Please ask your freelancer for a new one.</Shell>
  if (state.status === 'error') return <Shell>Something went wrong loading this form. Please reload the page.</Shell>

  const { form } = state
  const from = form.studioName || form.freelancerName || 'Your freelancer'

  return (
    <main className="min-h-dvh bg-white px-4 py-12 text-neutral-950">
      <div className="mx-auto w-full max-w-xl">
        <p className="font-mono text-[11px] tracking-wider text-neutral-400 uppercase">BriefReady · Project questions</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">{form.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          {from} needs a few details to confirm the scope{form.clientName ? ` for ${form.clientName}` : ''}. Answer what
          you can; you can leave anything blank.
        </p>

        {sent ? (
          <div className="mt-8 rounded-3xl border border-emerald-500/25 bg-emerald-50/50 p-6">
            <h2 className="text-lg font-semibold">Thanks, your answers were sent.</h2>
            <p className="mt-1 text-sm text-neutral-600">{from} will review them and get back to you.</p>
          </div>
        ) : !form.open ? (
          <div className="mt-8 rounded-3xl border border-black/[0.08] bg-neutral-50 p-6 text-sm text-neutral-700">
            This form is closed. Please reply to {from} directly.
          </div>
        ) : form.questions.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-black/[0.08] bg-neutral-50 p-6 text-sm text-neutral-700">
            There are no open questions right now.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
            {form.questions.map((q, idx) => (
              <div key={q.id} className="rounded-3xl border border-black/[0.08] bg-white p-4 shadow-[0_10px_30px_-24px_rgba(0,0,0,0.2)]">
                <label htmlFor={`q-${q.id}`} className="block text-sm font-medium text-neutral-900">
                  {idx + 1}. {q.question}
                </label>
                <textarea
                  id={`q-${q.id}`}
                  rows={3}
                  maxLength={2000}
                  value={answers[q.id] ?? ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  className="mt-2 w-full resize-y rounded-2xl border border-black/[0.08] bg-neutral-50/70 px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:bg-white focus:ring-2 focus:ring-[#3291FF]"
                />
              </div>
            ))}

            <div>
              <label htmlFor="client-name" className="block text-xs font-medium text-neutral-700">
                Your name (optional)
              </label>
              <input
                id="client-name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-2xl border border-black/[0.08] bg-neutral-50/70 px-3.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-[#3291FF]"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={sending}
              className="mt-2 h-12 cursor-pointer rounded-full bg-neutral-950 px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? 'Sending…' : 'Send answers'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-4 text-center">
      <p className="max-w-sm text-sm text-neutral-600">{children}</p>
    </main>
  )
}
