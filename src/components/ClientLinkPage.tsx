import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft02Icon,
  ArrowRight02Icon,
  CheckmarkCircle02Icon,
  Moon02Icon,
  Sun03Icon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'

import { ClarifiBrand, ClarifiHexagon } from '@/components/ClarifiLogo'
import { CursorGridBackdrop } from '@/components/CursorGridBackdrop'
import { GlassActionButton, GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { answerText, noteFromAnswer } from '@/lib/questionnaire'
import { sweepToggleTheme, type ThemeMode } from '@/lib/themeSweep'
import type { FormSubmissionAnswer, InteractiveQuestion, TrackerCategory } from '@/types/brief'

/** The public form as /api/forms/:token returns it. */
export interface ClientQuestionnaireForm {
  title: string
  clientName: string
  freelancerName: string
  studioName: string
  questions: InteractiveQuestion[]
}

interface ClientLinkPageProps {
  form: ClientQuestionnaireForm
  theme: ThemeMode
  onChangeTheme: (next: ThemeMode) => void
  /** Sends the answers; rejects with a user-facing message on failure. */
  onSubmit: (payload: { name: string; answers: FormSubmissionAnswer[] }) => Promise<void>
  /**
   * Who is filling the form. 'freelancer' is the Taste Match test: the freelancer answers the same
   * questions as the client would, so the wording around the questions speaks to them instead.
   */
  perspective?: 'client' | 'freelancer'
  /** Earlier answers to start from (e.g. the freelancer updating their perspective). */
  initialAnswers?: FormSubmissionAnswer[]
  /** Adds a "Back to brief" button, for when the form is opened over the workspace. */
  onClose?: () => void
}

interface DraftAnswerState {
  selectedOptionIds: string[]
  textValue: string
}

interface SentAnswer {
  questionId: string
  prompt: string
  category: TrackerCategory
  choices: string[]
  note: string
}

const EMPTY_ANSWER: DraftAnswerState = { selectedOptionIds: [], textValue: '' }

/** Turns stored answers back into the form's draft state (option labels -> option ids, plus the note). */
function draftFromAnswers(
  questions: InteractiveQuestion[],
  answers: FormSubmissionAnswer[] | undefined,
): Record<string, DraftAnswerState> {
  if (!answers?.length) return {}
  const byId = new Map(answers.map((a) => [a.questionId, a]))
  const draft: Record<string, DraftAnswerState> = {}
  for (const q of questions) {
    const a = byId.get(q.id)
    if (!a) continue
    const choices = a.choices ?? []
    draft[q.id] = {
      selectedOptionIds: (q.options ?? []).filter((opt) => choices.includes(opt.label)).map((opt) => opt.id),
      textValue: noteFromAnswer(a.answer, choices),
    }
  }
  return draft
}

/** One-question-at-a-time client questionnaire opened from the freelancer's /f/<token> link. */
export function ClientLinkPage({
  form,
  theme,
  onChangeTheme,
  onSubmit,
  perspective = 'client',
  initialAnswers,
  onClose,
}: ClientLinkPageProps) {
  const { questions } = form
  const from = form.studioName || form.freelancerName || 'Your freelancer'
  const isFreelancer = perspective === 'freelancer'

  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [answersById, setAnswersById] = useState<Record<string, DraftAnswerState>>(() =>
    draftFromAnswers(questions, initialAnswers),
  )
  const [name, setName] = useState('')
  const [sent, setSent] = useState<SentAnswer[] | null>(null)
  const [actionResetKey, setActionResetKey] = useState(0)

  const currentQuestion = questions[step]
  const currentState: DraftAnswerState = (currentQuestion && answersById[currentQuestion.id]) ?? EMPTY_ANSWER
  const isLastStep = step === questions.length - 1

  const toggleOption = (q: InteractiveQuestion, optionId: string) => {
    setAnswersById((prev) => {
      const existing = prev[q.id] ?? EMPTY_ANSWER
      const already = existing.selectedOptionIds.includes(optionId)
      const nextIds = q.allowMultiple
        ? already
          ? existing.selectedOptionIds.filter((id) => id !== optionId)
          : [...existing.selectedOptionIds, optionId]
        : already
          ? []
          : [optionId]
      return { ...prev, [q.id]: { ...existing, selectedOptionIds: nextIds } }
    })
  }

  const updateText = (qId: string, nextValue: string) => {
    setAnswersById((prev) => ({ ...prev, [qId]: { ...(prev[qId] ?? EMPTY_ANSWER), textValue: nextValue } }))
  }

  const hasResponse = (q: InteractiveQuestion, state: DraftAnswerState) =>
    state.textValue.trim().length > 0 || (q.kind === 'mcq' && state.selectedOptionIds.length > 0)

  const goToStep = (nextStep: number) => {
    if (nextStep < 0 || nextStep >= questions.length) return
    setDirection(nextStep > step ? 1 : -1)
    setStep(nextStep)
  }

  const handleNext = () => {
    if (!currentQuestion) return
    if (currentQuestion.required && !hasResponse(currentQuestion, currentState)) {
      toast.error(
        currentQuestion.kind === 'mcq'
          ? 'Please select an option or add your details to continue'
          : 'Please enter a short answer to continue',
      )
      return
    }
    goToStep(step + 1)
  }

  const handleSubmit = async () => {
    if (!currentQuestion) return
    if (currentQuestion.required && !hasResponse(currentQuestion, currentState)) {
      toast.error(
        currentQuestion.kind === 'mcq'
          ? 'Please pick an option or add a note before sending'
          : 'Please share a quick reply before sending',
      )
      throw new Error('Required answer missing')
    }
    // Required questions the client skipped by going back and forth.
    const missingIdx = questions.findIndex((q) => q.required && !hasResponse(q, answersById[q.id] ?? EMPTY_ANSWER))
    if (missingIdx !== -1) {
      toast.error(`Question ${missingIdx + 1} still needs an answer`)
      goToStep(missingIdx)
      throw new Error('Required answer missing')
    }

    const summary: SentAnswer[] = questions.flatMap((q) => {
      const st = answersById[q.id] ?? EMPTY_ANSWER
      const choices = (q.options ?? []).filter((opt) => st.selectedOptionIds.includes(opt.id)).map((opt) => opt.label)
      const note = st.textValue.trim()
      if (!choices.length && !note) return []
      return [{ questionId: q.id, prompt: q.prompt, category: q.category, choices, note }]
    })
    if (summary.length === 0) {
      toast.error('Answer at least one question before sending')
      throw new Error('No answers filled')
    }

    const byId = new Map(questions.map((q) => [q.id, q]))
    try {
      await onSubmit({
        name: name.trim(),
        answers: summary.map((a) => ({
          questionId: a.questionId,
          question: a.prompt,
          answer: answerText(a.choices, a.note),
          kind: byId.get(a.questionId)?.kind,
          ...(a.choices.length ? { choices: a.choices } : {}),
        })),
      })
    } catch (error) {
      toast.error(isFreelancer ? 'Your perspective was not saved' : 'Your answers were not sent', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
      throw error
    }
    setSent(summary)
  }

  const progressPct = questions.length > 0 ? ((step + 1) / questions.length) * 100 : 100

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[var(--br-bg)] text-[var(--br-fg)]">
      <CursorGridBackdrop />

      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-3 sm:px-8 sm:pt-4">
        {onClose ? (
          <div className="pointer-events-auto flex min-w-0 items-center">
            <GlassButton
              size="sm"
              material="clear"
              aria-label="Back to brief"
              icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
              iconPosition="start"
              onClick={onClose}
            >
              <span className="hidden sm:inline">Back to brief</span>
            </GlassButton>
          </div>
        ) : (
          <div aria-hidden />
        )}

        <div className="pointer-events-auto flex justify-center">
          <ClarifiBrand scrolled={false} expressionKey={step} onClick={() => goToStep(0)} />
        </div>

        <div className="pointer-events-auto flex min-w-0 items-center justify-end gap-2">
          <div className="hidden items-center gap-2 rounded-full border border-black/[0.07] bg-white/80 px-3.5 py-1.5 text-xs font-medium text-neutral-600 backdrop-blur-md sm:inline-flex dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-300">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span className="max-w-[200px] truncate">{form.title}</span>
          </div>

          <ThemeToggle theme={theme} onChangeTheme={onChangeTheme} />
        </div>
      </header>

      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-4 pt-24 pb-16 sm:px-6">
        {sent ? (
          <motion.section
            aria-label="Answers sent"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', duration: 0.52, bounce: 0.14 }}
            className="lg3d-stage w-full rounded-[28px] p-6 sm:p-8"
          >
            <div className="flex flex-col items-center text-center">
              <ClarifiHexagon size={48} bounceUp expressionKey={1} />
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-3.5" />
                {isFreelancer ? 'Perspective saved' : 'Answers sent'}
              </span>
              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-neutral-950 sm:text-3xl dark:text-white">
                {isFreelancer ? 'Your perspective is saved.' : 'Thanks! Your answers are on their way.'}
              </h1>
              {isFreelancer ? (
                <p className="mt-2 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                  Your {sent.length} answer{sent.length === 1 ? '' : 's'} for{' '}
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">{form.title}</span> will be
                  compared with {form.clientName || 'your client'}’s answers. You can update them anytime from the brief.
                </p>
              ) : (
                <p className="mt-2 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                  {from} will review your {sent.length} answer{sent.length === 1 ? '' : 's'} for{' '}
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">{form.title}</span> and get back to
                  you. Need to change something? Just reply to them directly.
                </p>
              )}
              {onClose && (
                <GlassButton
                  size="md"
                  material="tinted"
                  className="mt-5 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                  icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
                  iconPosition="start"
                  onClick={onClose}
                >
                  Back to brief
                </GlassButton>
              )}
            </div>

            <div className="no-scrollbar mt-6 max-h-[42vh] space-y-3 overflow-y-auto px-0.5 py-0.5">
              {sent.map((ans, idx) => (
                <div key={ans.questionId} className="lg3d-tile rounded-[20px] p-4">
                  <p className="font-mono text-[10px] font-medium text-neutral-400 uppercase dark:text-neutral-500">
                    Q{idx + 1} · {ans.category}
                  </p>
                  <p className="mt-1 text-xs font-medium text-neutral-800 dark:text-neutral-200">{ans.prompt}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ans.choices.map((lbl) => (
                      <span
                        key={lbl}
                        className="rounded-full bg-neutral-950 px-2.5 py-0.5 text-[11px] font-medium text-white dark:bg-white dark:text-neutral-950"
                      >
                        {lbl}
                      </span>
                    ))}
                    {ans.note && (
                      <p className="w-full text-xs whitespace-pre-wrap text-neutral-600 dark:text-neutral-300">
                        “{ans.note}”
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
        ) : !currentQuestion ? (
          <NoticeCard title="All scope details are already confirmed.">
            There are no open questions right now. {from} will be in touch.
          </NoticeCard>
        ) : (
          <div className="w-full space-y-5">
            {/* Project context & progress */}
            <div className="px-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ClarifiHexagon size={26} expressionKey={step} />
                  <span className="truncate font-mono text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    {form.title} · {isFreelancer ? 'Your perspective' : `From ${from}`}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
                  Question {step + 1} of {questions.length}
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Questionnaire progress"
                aria-valuemin={1}
                aria-valuemax={questions.length}
                aria-valuenow={step + 1}
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* One question card at a time */}
            <AnimatePresence mode="wait" custom={direction}>
              <motion.section
                key={currentQuestion.id}
                aria-label={`Question ${step + 1} of ${questions.length}`}
                custom={direction}
                initial={{ opacity: 0, x: direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -24 }}
                transition={{ type: 'spring', duration: 0.42, bounce: 0.1 }}
                className="lg3d-stage rounded-[28px] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-neutral-100/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-neutral-600 uppercase dark:border-white/10 dark:bg-white/[0.07] dark:text-neutral-300">
                    {currentQuestion.category} ·{' '}
                    {currentQuestion.kind === 'mcq'
                      ? currentQuestion.allowMultiple
                        ? 'Select one or more'
                        : 'Choose one'
                      : 'Short answer'}
                  </span>

                  <span className="font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                    {currentQuestion.required ? 'Required' : 'Optional'}
                  </span>
                </div>

                <h1 className="mt-4 text-xl leading-snug font-semibold tracking-[-0.025em] text-neutral-950 sm:text-2xl dark:text-white">
                  {currentQuestion.prompt}
                </h1>

                {currentQuestion.helperText && (
                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">{currentQuestion.helperText}</p>
                )}

                {currentQuestion.kind === 'mcq' && currentQuestion.options ? (
                  <div className="mt-6 space-y-3">
                    {currentQuestion.options.map((opt, oIdx) => {
                      const selected = currentState.selectedOptionIds.includes(opt.id)
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleOption(currentQuestion, opt.id)}
                          className={`lg3d-tile group flex w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] px-4 py-3.5 text-left hover:-translate-y-[1px] active:scale-[0.99] ${
                            selected ? 'ring-2 ring-neutral-950/35 dark:ring-white/45' : ''
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-semibold transition-colors ${
                                selected
                                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                  : 'border-black/15 text-neutral-500 dark:border-white/20 dark:text-neutral-400'
                              }`}
                            >
                              {oIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <span className="block text-sm font-medium text-neutral-950 dark:text-white">{opt.label}</span>
                              {opt.hint && (
                                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">{opt.hint}</span>
                              )}
                            </div>
                          </div>

                          <HugeiconsIcon
                            icon={CheckmarkCircle02Icon}
                            className={`size-5 shrink-0 transition-opacity ${
                              selected ? 'text-emerald-600 opacity-100 dark:text-emerald-400' : 'opacity-0 group-hover:opacity-25'
                            }`}
                          />
                        </button>
                      )
                    })}

                    {currentQuestion.allowCustomInput && (
                      <div className="pt-2">
                        <input
                          type="text"
                          maxLength={1500}
                          aria-label="Additional details or custom answer"
                          value={currentState.textValue}
                          onChange={(e) => updateText(currentQuestion.id, e.target.value)}
                          placeholder={currentQuestion.placeholder ?? 'Add custom details (optional)...'}
                          className="h-11 w-full rounded-2xl border border-black/[0.08] bg-neutral-50/80 px-4 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-black/25 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-white/30 dark:focus:bg-white/[0.07]"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-6">
                    <textarea
                      aria-label={currentQuestion.prompt}
                      rows={4}
                      maxLength={2000}
                      value={currentState.textValue}
                      onChange={(e) => updateText(currentQuestion.id, e.target.value)}
                      placeholder={currentQuestion.placeholder ?? 'Share your thoughts, links, or details here...'}
                      className="no-scrollbar min-h-[120px] w-full resize-y rounded-2xl border border-black/[0.08] bg-neutral-50/80 p-4 text-sm leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-black/25 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-white/30 dark:focus:bg-white/[0.07]"
                    />
                  </div>
                )}

                {isLastStep && !isFreelancer && (
                  <div className="mt-6">
                    <label
                      htmlFor="client-name"
                      className="block text-xs font-medium text-neutral-600 dark:text-neutral-300"
                    >
                      Your name (optional)
                    </label>
                    <input
                      id="client-name"
                      type="text"
                      maxLength={120}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-2xl border border-black/[0.08] bg-neutral-50/80 px-4 text-sm text-neutral-900 outline-none focus:border-black/25 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/30 dark:focus:bg-white/[0.07]"
                    />
                  </div>
                )}

                {/* Step navigation */}
                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
                  <GlassButton
                    size="md"
                    disabled={step === 0}
                    icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
                    iconPosition="start"
                    onClick={() => goToStep(step - 1)}
                  >
                    Previous
                  </GlassButton>

                  <div className="flex items-center gap-2.5">
                    {!currentQuestion.required && !hasResponse(currentQuestion, currentState) && !isLastStep && (
                      <button
                        type="button"
                        onClick={() => goToStep(step + 1)}
                        className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        Skip
                      </button>
                    )}

                    {!isLastStep ? (
                      <GlassButton
                        size="md"
                        material="tinted"
                        className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                        icon={<HugeiconsIcon icon={ArrowRight02Icon} />}
                        iconPosition="end"
                        onClick={handleNext}
                      >
                        Next Question
                      </GlassButton>
                    ) : (
                      <GlassActionButton
                        aria-label={isFreelancer ? 'Save my perspective' : 'Send answers'}
                        resetKey={actionResetKey}
                        size="md"
                        material="tinted"
                        className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                        pendingLabel={isFreelancer ? 'Saving perspective' : 'Sending answers'}
                        successLabel={isFreelancer ? 'Saved' : 'Sent'}
                        onAction={handleSubmit}
                        onActionError={() => setActionResetKey((k) => k + 1)}
                      >
                        {isFreelancer ? 'Save My Perspective' : 'Send Answers'}
                      </GlassActionButton>
                    )}
                  </div>
                </div>
              </motion.section>
            </AnimatePresence>
          </div>
        )}
      </main>
    </div>
  )
}

function ThemeToggle({ theme, onChangeTheme }: { theme: ThemeMode; onChangeTheme: (next: ThemeMode) => void }) {
  return (
    <GlassButton
      size="sm"
      material="clear"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="w-9 !px-0"
      onClick={(e) => sweepToggleTheme(theme === 'dark' ? 'light' : 'dark', e.currentTarget, onChangeTheme)}
    >
      <HugeiconsIcon icon={theme === 'dark' ? Sun03Icon : Moon02Icon} className="size-4" />
    </GlassButton>
  )
}

function NoticeCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="lg3d-stage relative z-10 flex w-full max-w-md flex-col items-center rounded-[28px] p-8 text-center">
      <ClarifiHexagon size={46} />
      <h1 className="mt-4 text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">{title}</h1>
      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">{children}</p>
    </div>
  )
}

/** Full-page message for links that can't take answers (invalid, closed, failed to load). */
export function ClientLinkNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[var(--br-bg)] px-4 text-[var(--br-fg)]">
      <CursorGridBackdrop />
      <NoticeCard title={title}>{children}</NoticeCard>
    </div>
  )
}
