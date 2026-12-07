import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft02Icon,
  ArrowRight02Icon,
  CheckmarkCircle02Icon,
  Moon02Icon,
  SparklesIcon,
  Sun03Icon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { ClarifiBrand, ClarifiHexagon } from '@/components/ClarifiLogo'
import { CursorGridBackdrop } from '@/components/CursorGridBackdrop'
import { GlassActionButton, GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { generateInteractiveQuestions } from '@/lib/briefEngine'
import { sweepToggleTheme, type ThemeMode } from '@/lib/themeSweep'
import type {
  BriefProject,
  ClientFormSubmission,
  ClientQuestionAnswer,
  FreelancerProfile,
  InteractiveQuestion,
} from '@/types/brief'

interface ClientLinkPageProps {
  project: BriefProject | null
  profile: FreelancerProfile
  theme: ThemeMode
  inAppPreview?: boolean
  onChangeTheme: (next: ThemeMode) => void
  onSubmitSubmission: (projectId: string, submission: ClientFormSubmission) => void
  onExitToWorkspace?: () => void
}

interface DraftAnswerState {
  selectedOptionIds: string[]
  textValue: string
}

export function ClientLinkPage({
  project,
  profile,
  theme,
  inAppPreview = false,
  onChangeTheme,
  onSubmitSubmission,
  onExitToWorkspace,
}: ClientLinkPageProps) {
  const questions: InteractiveQuestion[] = useMemo(() => {
    if (!project) return []
    if (project.interactiveQuestions && project.interactiveQuestions.length > 0) {
      return project.interactiveQuestions
    }
    return generateInteractiveQuestions({
      questions: project.questions,
      rawText: project.originalText,
      guided: project.guidedAnswers,
      profile,
    })
  }, [project, profile])

  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [answersById, setAnswersById] = useState<Record<string, DraftAnswerState>>(() => {
    const initial: Record<string, DraftAnswerState> = {}
    project?.clientSubmission?.answers.forEach((ans) => {
      initial[ans.questionId] = {
        selectedOptionIds: ans.selectedOptionIds ?? [],
        textValue: ans.textValue ?? '',
      }
    })
    return initial
  })
  const [submitted, setSubmitted] = useState<ClientFormSubmission | null>(
    () => project?.clientSubmission ?? null,
  )
  const [actionResetKey, setActionResetKey] = useState(0)

  if (!project) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[var(--br-bg)] px-4 text-[var(--br-fg)]">
        <CursorGridBackdrop />
        <div className="lg3d-stage relative z-10 flex w-full max-w-md flex-col items-center rounded-[28px] p-8 text-center">
          <ClarifiHexagon size={46} />
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Questionnaire link not found</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            This client link stores responses locally in your browser. Open the link from the same browser where the Clarifi brief was created.
          </p>
          {onExitToWorkspace && (
            <GlassButton
              size="md"
              material="tinted"
              className="mt-6 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
              icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
              iconPosition="start"
              onClick={onExitToWorkspace}
            >
              Return to Clarifi Workspace
            </GlassButton>
          )}
        </div>
      </div>
    )
  }

  const currentQuestion = questions[step]
  const currentState: DraftAnswerState = (currentQuestion && answersById[currentQuestion.id]) ?? {
    selectedOptionIds: [],
    textValue: '',
  }

  const toggleOption = (q: InteractiveQuestion, optionId: string) => {
    setAnswersById((prev) => {
      const existing = prev[q.id] ?? { selectedOptionIds: [], textValue: '' }
      const already = existing.selectedOptionIds.includes(optionId)
      let nextIds: string[]
      if (q.allowMultiple) {
        nextIds = already
          ? existing.selectedOptionIds.filter((id) => id !== optionId)
          : [...existing.selectedOptionIds, optionId]
      } else {
        nextIds = already ? [] : [optionId]
      }
      return {
        ...prev,
        [q.id]: { ...existing, selectedOptionIds: nextIds },
      }
    })
  }

  const updateText = (qId: string, nextValue: string) => {
    setAnswersById((prev) => {
      const existing = prev[qId] ?? { selectedOptionIds: [], textValue: '' }
      return {
        ...prev,
        [qId]: { ...existing, textValue: nextValue },
      }
    })
  }

  const hasCurrentResponse = (q: InteractiveQuestion, state: DraftAnswerState) => {
    if (q.kind === 'mcq') {
      return state.selectedOptionIds.length > 0 || state.textValue.trim().length > 0
    }
    return state.textValue.trim().length > 0
  }

  const goToStep = (nextStep: number) => {
    if (nextStep < 0 || nextStep >= questions.length) return
    setDirection(nextStep > step ? 1 : -1)
    setStep(nextStep)
  }

  const handleNext = () => {
    if (!currentQuestion) return
    if (currentQuestion.required && !hasCurrentResponse(currentQuestion, currentState)) {
      toast.error(
        currentQuestion.kind === 'mcq'
          ? 'Please select an option or enter your details to continue'
          : 'Please enter a short answer to continue',
      )
      return
    }
    goToStep(step + 1)
  }

  const handleSubmit = async () => {
    if (!currentQuestion) return
    if (currentQuestion.required && !hasCurrentResponse(currentQuestion, currentState)) {
      toast.error(
        currentQuestion.kind === 'mcq'
          ? 'Please pick an option or add a note before submitting'
          : 'Please share a quick reply before submitting',
      )
      throw new Error('Required answer missing')
    }

    const compiledAnswers: ClientQuestionAnswer[] = questions.flatMap((q): ClientQuestionAnswer[] => {
      const st = answersById[q.id] ?? { selectedOptionIds: [], textValue: '' }
      const labels = q.options
        ?.filter((opt) => st.selectedOptionIds.includes(opt.id))
        .map((opt) => opt.label)
      const trimmedText = st.textValue.trim()
      if ((!labels || labels.length === 0) && !trimmedText) return []
      return [
        {
          questionId: q.id,
          prompt: q.prompt,
          kind: q.kind,
          category: q.category,
          selectedOptionIds: st.selectedOptionIds.length > 0 ? st.selectedOptionIds : undefined,
          selectedLabels: labels && labels.length > 0 ? labels : undefined,
          textValue: trimmedText || undefined,
        },
      ]
    })

    if (compiledAnswers.length === 0) {
      toast.error('Answer at least one question before submitting')
      throw new Error('No answers filled')
    }

    await new Promise((r) => setTimeout(r, 420))

    const submission: ClientFormSubmission = {
      id: `sub-${Date.now()}`,
      submittedAt: new Date().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
      submittedByName: project.clientName,
      answers: compiledAnswers,
    }

    onSubmitSubmission(project.id, submission)
    setSubmitted(submission)
  }

  const progressPct = questions.length > 0 ? ((step + 1) / questions.length) * 100 : 100

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[var(--br-bg)] text-[var(--br-fg)]">
      <CursorGridBackdrop />

      {/* Clean Minimal Liquid Glass Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-3 sm:px-8 sm:pt-4">
        <div className="pointer-events-auto flex items-center gap-3">
          {inAppPreview && onExitToWorkspace ? (
            <GlassButton
              size="sm"
              material="clear"
              icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
              iconPosition="start"
              onClick={onExitToWorkspace}
            >
              Back to Workspace
            </GlassButton>
          ) : (
            <ClarifiBrand scrolled={false} expressionKey={step} onClick={() => setStep(0)} />
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden items-center gap-2 rounded-full border border-black/[0.07] bg-white/80 px-3.5 py-1.5 text-xs font-medium text-neutral-600 backdrop-blur-md sm:inline-flex dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-300">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span className="max-w-[200px] truncate">{project.title}</span>
          </div>

          <GlassButton
            size="sm"
            material="clear"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 !px-0"
            onClick={(e) => {
              const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
              sweepToggleTheme(next, e.currentTarget, onChangeTheme)
            }}
          >
            <HugeiconsIcon icon={theme === 'dark' ? Sun03Icon : Moon02Icon} className="size-4" />
          </GlassButton>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-4 pt-24 pb-16 sm:px-6">
        {submitted ? (
          <motion.section
            aria-label="Client questionnaire submitted"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', duration: 0.52, bounce: 0.14 }}
            className="lg3d-stage w-full rounded-[28px] p-6 sm:p-8"
          >
            <div className="flex flex-col items-center text-center">
              <ClarifiHexagon size={48} bounceUp expressionKey={1} />
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-3.5" />
                Responses saved · {submitted.submittedAt}
              </span>
              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-neutral-950 sm:text-3xl dark:text-white">
                Thanks! Your answers are ready.
              </h1>
              <p className="mt-2 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                {profile.studioName || profile.name || 'Your freelancer'} can now inspect your {submitted.answers.length} response
                {submitted.answers.length === 1 ? '' : 's'} for <span className="font-medium text-neutral-800 dark:text-neutral-200">{project.title}</span>.
              </p>
            </div>

            <div className="no-scrollbar mt-6 max-h-[42vh] space-y-3 overflow-y-auto px-0.5 py-0.5">
              {submitted.answers.map((ans, idx) => (
                <div
                  key={ans.questionId}
                  className="lg3d-tile rounded-[20px] p-4"
                >
                  <p className="font-mono text-[10px] font-medium text-neutral-400 uppercase dark:text-neutral-500">
                    Q{idx + 1} · {ans.category}
                  </p>
                  <p className="mt-1 text-xs font-medium text-neutral-800 dark:text-neutral-200">
                    {ans.prompt}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ans.selectedLabels?.map((lbl) => (
                      <span
                        key={lbl}
                        className="rounded-full bg-neutral-950 px-2.5 py-0.5 text-[11px] font-medium text-white dark:bg-white dark:text-neutral-950"
                      >
                        {lbl}
                      </span>
                    ))}
                    {ans.textValue && (
                      <p className="w-full text-xs text-neutral-600 dark:text-neutral-300">
                        “{ans.textValue}”
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
              <GlassButton
                size="md"
                onClick={() => {
                  setSubmitted(null)
                  setStep(0)
                }}
              >
                Edit Responses
              </GlassButton>

              {onExitToWorkspace && (
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                  icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
                  iconPosition="start"
                  onClick={onExitToWorkspace}
                >
                  Return to Workspace & View
                </GlassButton>
              )}
            </div>
          </motion.section>
        ) : !currentQuestion ? (
          <div className="lg3d-stage w-full rounded-[28px] p-8 text-center">
            <h1 className="text-lg font-semibold">All scope details are already confirmed.</h1>
            {onExitToWorkspace && (
              <GlassButton size="md" className="mt-4" onClick={onExitToWorkspace}>
                Back to Workspace
              </GlassButton>
            )}
          </div>
        ) : (
          <div className="w-full space-y-5">
            {/* Project Context Header & Progress Bar */}
            <div className="px-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClarifiHexagon size={26} expressionKey={step} />
                  <span className="font-mono text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    {project.title} · For {project.clientName}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
                  Question {step + 1} of {questions.length}
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-[width] duration-300 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Strictly ONE Question Card Visible At a Time */}
            <AnimatePresence mode="wait" custom={direction}>
              <motion.section
                key={currentQuestion.id}
                aria-label={`Question ${step + 1} of ${questions.length}`}
                custom={direction}
                initial={{ opacity: 0, x: direction * 24, filter: 'blur(4px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: direction * -24, filter: 'blur(4px)' }}
                transition={{ type: 'spring', duration: 0.42, bounce: 0.1 }}
                className="lg3d-stage rounded-[28px] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-neutral-100/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-neutral-600 uppercase dark:border-white/10 dark:bg-white/[0.07] dark:text-neutral-300">
                    {currentQuestion.source === 'ai-deep-dive' && (
                      <HugeiconsIcon icon={SparklesIcon} className="size-3 text-sky-500" />
                    )}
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

                <h1 className="mt-4 text-xl font-semibold leading-snug tracking-[-0.025em] text-neutral-950 sm:text-2xl dark:text-white">
                  {currentQuestion.prompt}
                </h1>

                {currentQuestion.helperText && (
                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    {currentQuestion.helperText}
                  </p>
                )}

                {/* Control Switch Driven Directly by `question.kind`: 'mcq' vs 'text' */}
                {currentQuestion.kind === 'mcq' && currentQuestion.options ? (
                  <div className="mt-6 space-y-3">
                    {currentQuestion.options.map((opt, oIdx) => {
                      const selected = currentState.selectedOptionIds.includes(opt.id)
                      return (
                        <button
                          key={opt.id}
                          type="button"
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
                              <span className="block text-sm font-medium text-neutral-950 dark:text-white">
                                {opt.label}
                              </span>
                              {opt.hint && (
                                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
                                  {opt.hint}
                                </span>
                              )}
                            </div>
                          </div>

                          <HugeiconsIcon
                            icon={CheckmarkCircle02Icon}
                            className={`size-5 shrink-0 transition-opacity ${
                              selected
                                ? 'text-emerald-600 opacity-100 dark:text-emerald-400'
                                : 'opacity-0 group-hover:opacity-25'
                            }`}
                          />
                        </button>
                      )
                    })}

                    {currentQuestion.allowCustomInput && (
                      <div className="pt-2">
                        <input
                          type="text"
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
                      value={currentState.textValue}
                      onChange={(e) => updateText(currentQuestion.id, e.target.value)}
                      placeholder={
                        currentQuestion.placeholder ?? 'Share your thoughts, links, or details here...'
                      }
                      className="no-scrollbar min-h-[120px] w-full resize-y rounded-2xl border border-black/[0.08] bg-neutral-50/80 p-4 text-sm leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-black/25 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-white/30 dark:focus:bg-white/[0.07]"
                    />
                  </div>
                )}

                {/* Step Navigation Footer */}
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
                    {!currentQuestion.required &&
                      !hasCurrentResponse(currentQuestion, currentState) &&
                      step < questions.length - 1 && (
                        <button
                          type="button"
                          onClick={() => goToStep(step + 1)}
                          className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          Skip
                        </button>
                      )}

                    {step < questions.length - 1 ? (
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
                        aria-label="Submit Responses"
                        resetKey={actionResetKey}
                        size="md"
                        material="tinted"
                        className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                        pendingLabel="Saving answers"
                        successLabel="Submitted"
                        onAction={handleSubmit}
                        onActionError={() => setActionResetKey((k) => k + 1)}
                      >
                        Submit Responses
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
