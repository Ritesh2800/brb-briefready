import { useEffect, useRef, useState } from 'react'

import { AuthOnboarding } from '@/components/AuthOnboarding'
import { BriefComposer } from '@/components/BriefComposer'
import { ClarifiTutorialGuide } from '@/components/ClarifiTutorialGuide'
import { ClientFormPreviewDialog } from '@/components/ClientFormPreviewDialog'
import { ClientLinkPage } from '@/components/ClientLinkPage'
import { ClientResponseDialog } from '@/components/ClientResponseDialog'
import { ConnectMeetDialog } from '@/components/ConnectMeetDialog'
import { CursorGridBackdrop } from '@/components/CursorGridBackdrop'
import { EditableDraftSection } from '@/components/EditableDraftSection'
import { FloatingReplyDock } from '@/components/FloatingReplyDock'
import { HistoryGalleryView } from '@/components/HistoryGalleryView'
import { HistorySidebar } from '@/components/HistorySidebar'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { MeetingSummariesSection } from '@/components/MeetingSummariesSection'
import { Navbar, type NavRoute } from '@/components/Navbar'
import { ProfileView } from '@/components/ProfileView'
import { ProjectTrackersSection } from '@/components/ProjectTrackersSection'
import { SplitReviewStage } from '@/components/SplitReviewStage'
import {
  analyzeClientRequest,
  buildShareUrl,
  createInitialSeedProjects,
  DEFAULT_GUIDED_ANSWERS,
  generateInteractiveQuestions,
  normalizeShareUrl,
  syncInteractiveQuestions,
  syncReviewItemMove,
} from '@/lib/briefEngine'
import {
  matchesPairingCode,
  mergeMeetingSummaryIntoProject,
  normalizeIncomingMeetingSummary,
} from '@/lib/meetingSummary'
import { attachFluidScroll } from '@/lib/smoothScroll'
import { applyDomTheme, type ThemeMode } from '@/lib/themeSweep'
import type {
  BriefAttachment,
  BriefItemStatus,
  BriefProject,
  ClientFormSubmission,
  FreelancerProfile,
  GuidedAnswers,
  MeetingSummary,
} from '@/types/brief'

const STORAGE_PROFILE_KEY = 'briefready_profile_v1'
const STORAGE_PROJECTS_KEY = 'briefready_projects_v1'
const STORAGE_THEME_KEY = 'briefready_theme_v1'
const STORAGE_SIGNUP_TUTORIAL_KEY = 'briefready_signup_tutorial_done_v1'
const SESSION_IMPORT_KEY = 'briefready_pending_import_v1'

function readClientFormParam(): string | null {
  if (typeof window === 'undefined') return null
  const searchId = new URLSearchParams(window.location.search).get('client-form')
  if (searchId) return searchId
  const hashMatch = window.location.hash.match(/^#client-form=(.+)$/)
  return hashMatch ? decodeURIComponent(hashMatch[1]) : null
}

const DEFAULT_PROFILE: FreelancerProfile = {
  name: '',
  email: '',
  studioName: '',
  discipline: 'Product & UI/UX Design',
  services: ['Marketing Websites', 'Web / SaaS UI'],
  typicalClient: 'Startups',
  tone: 'Consultative',
  onboarded: false,
}

function createEmptyComposerProject(): BriefProject {
  const id = `proj-${Date.now()}`
  return {
    id,
    title: 'New Client Brief',
    clientName: 'Pending Client',
    updatedAt: 'Just now',
    stage: 'composer',
    iteration: 0,
    originalText: '',
    attachments: [],
    guidedAnswers: { ...DEFAULT_GUIDED_ANSWERS },
    highlights: [],
    reviewItems: [],
    confirmedFacts: [],
    todoItems: [],
    draftIntro: '',
    draftClosing: '',
    questions: [],
    interactiveQuestions: [],
    followUps: [],
    shareUrl: buildShareUrl(id),
  }
}

export function App() {
  const [urlClientFormId, setUrlClientFormId] = useState<string | null>(() => readClientFormParam())
  const [previewClientFormId, setPreviewClientFormId] = useState<string | null>(null)
  const [responseProjectId, setResponseProjectId] = useState<string | null>(null)

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY)
      return saved === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  const [profile, setProfile] = useState<FreelancerProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROFILE_KEY)
      return saved ? (JSON.parse(saved) as FreelancerProfile) : DEFAULT_PROFILE
    } catch {
      return DEFAULT_PROFILE
    }
  })

  const [projects, setProjects] = useState<BriefProject[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROJECTS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as BriefProject[]
        if (parsed.length > 0) {
          return parsed.map((p) => ({
            ...p,
            shareUrl: normalizeShareUrl(p.id, p.shareUrl),
            interactiveQuestions:
              p.interactiveQuestions && p.interactiveQuestions.length > 0
                ? p.interactiveQuestions
                : p.questions.length > 0
                  ? generateInteractiveQuestions({
                      questions: p.questions,
                      rawText: p.originalText,
                      guided: p.guidedAnswers,
                      profile: DEFAULT_PROFILE,
                    })
                  : [],
          }))
        }
      }
    } catch {
      // ignore
    }
    const fresh = createEmptyComposerProject()
    return [fresh, ...createInitialSeedProjects(DEFAULT_PROFILE)]
  })

  const [activeId, setActiveId] = useState<string>(() => projects[0]?.id ?? '')
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  )
  const [activeRoute, setActiveRoute] = useState<NavRoute>('workspace')
  const [splitPulseKey, setSplitPulseKey] = useState(1)
  const [formPreviewOpen, setFormPreviewOpen] = useState(false)
  const [connectMeetOpen, setConnectMeetOpen] = useState(false)
  const [signupTutorialDone, setSignupTutorialDone] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_SIGNUP_TUTORIAL_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [tutorialActive, setTutorialActive] = useState(false)
  const tutorialSourceRef = useRef<'demo' | 'signup' | 'replay'>('replay')
  const tutorialTimerRef = useRef<number | null>(null)
  const projectsRef = useRef(projects)
  const activeIdRef = useRef(activeId)

  useEffect(() => {
    projectsRef.current = projects
    activeIdRef.current = activeId
  }, [projects, activeId])

  const activeClientFormId = urlClientFormId ?? previewClientFormId

  // Keep DOM theme synchronized: force Light Theme on Login/Signup, apply chosen theme on workspace & client form link
  useEffect(() => {
    applyDomTheme(profile.onboarded || Boolean(activeClientFormId) ? theme : 'light')
  }, [theme, profile.onboarded, activeClientFormId])

  // Sync URL navigation & cross-tab project submissions immediately
  useEffect(() => {
    const onPopState = () => setUrlClientFormId(readClientFormParam())
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== STORAGE_PROJECTS_KEY || !ev.newValue) return
      try {
        const synced = JSON.parse(ev.newValue) as BriefProject[]
        if (Array.isArray(synced) && synced.length > 0) {
          setProjects(synced)
        }
      } catch {
        // ignore invalid storage payload
      }
    }
    window.addEventListener('popstate', onPopState)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile))
    } catch {
      // ignore
    }
  }, [profile])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects))
    } catch {
      // ignore
    }
  }, [projects])

  // Enable fluid wheel inertia scroll (scroll state handled inside Navbar to avoid root re-renders)
  useEffect(() => {
    const detachSmooth = attachFluidScroll()
    return () => {
      detachSmooth()
      if (tutorialTimerRef.current) window.clearTimeout(tutorialTimerRef.current)
    }
  }, [])

  // Read ?import=... once at load, persist in sessionStorage, and strip it from the URL
  useEffect(() => {
    try {
      const url = new URL(window.location.href)
      const importedText = url.searchParams.get('import')
      if (importedText !== null) {
        const trimmed = importedText.trim()
        if (trimmed) {
          sessionStorage.setItem(SESSION_IMPORT_KEY, trimmed)
        }
        url.searchParams.delete('import')
        const nextUrl = `${url.pathname}${url.search}${url.hash}`
        window.history.replaceState({}, '', nextUrl)
      }
    } catch {
      // ignore invalid URL or unavailable sessionStorage
    }
  }, [])

  // Once onboarded, consume any pending imported text into a new active composer project
  useEffect(() => {
    if (!profile.onboarded) return
    try {
      const pendingImport = sessionStorage.getItem(SESSION_IMPORT_KEY)
      if (!pendingImport) return
      sessionStorage.removeItem(SESSION_IMPORT_KEY)

      const fresh = createEmptyComposerProject()
      const importedId = `${fresh.id}-import`
      const importedProject: BriefProject = {
        ...fresh,
        id: importedId,
        originalText: pendingImport,
        shareUrl: buildShareUrl(importedId),
      }
      setProjects((prev) => [importedProject, ...prev])
      setActiveId(importedProject.id)
      setActiveRoute('workspace')
    } catch {
      // ignore unavailable sessionStorage
    }
  }, [profile.onboarded])

  const activeProject = projects.find((p) => p.id === activeId) ?? projects[0]

  const updateActiveProject = (updater: (prev: BriefProject) => BriefProject) => {
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updater(p) : p)))
  }

  const startTutorialFromComposer = (source: 'demo' | 'signup' | 'replay' = 'replay') => {
    tutorialSourceRef.current = source
    if (tutorialTimerRef.current) {
      window.clearTimeout(tutorialTimerRef.current)
      tutorialTimerRef.current = null
    }
    const existingComposer = projects.find(
      (p) => p.stage === 'composer' && !p.originalText.trim(),
    )
    if (existingComposer) {
      setActiveId(existingComposer.id)
    } else {
      const fresh = createEmptyComposerProject()
      setProjects((prev) => [fresh, ...prev])
      setActiveId(fresh.id)
    }
    setActiveRoute('workspace')
    if (window.innerWidth < 1024) setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    tutorialTimerRef.current = window.setTimeout(() => {
      setTutorialActive(true)
    }, 380)
  }

  const handleFinishTutorial = () => {
    setTutorialActive(false)
    if (tutorialSourceRef.current === 'signup') {
      setSignupTutorialDone(true)
      try {
        localStorage.setItem(STORAGE_SIGNUP_TUTORIAL_KEY, 'true')
      } catch {
        // ignore
      }
    }
  }

  const handleCompleteOnboarding = (
    nextProfile: FreelancerProfile,
    meta?: { source: 'signup' | 'login' | 'demo' },
  ) => {
    setProfile(nextProfile)
    applyDomTheme(theme)
    window.scrollTo({ top: 0, behavior: 'smooth' })

    // Always show the tutorial on every demo entry, and once for 1st-time signup users
    if (meta?.source === 'demo') {
      startTutorialFromComposer('demo')
    } else if (meta?.source === 'signup' && !signupTutorialDone) {
      startTutorialFromComposer('signup')
    }
  }

  const handleNewBrief = () => {
    const fresh = createEmptyComposerProject()
    setProjects((prev) => [fresh, ...prev])
    setActiveId(fresh.id)
    setActiveRoute('workspace')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAnalyzeBrief = (payload: {
    title: string
    clientName: string
    rawText: string
    attachments: BriefAttachment[]
    guided: GuidedAnswers
  }) => {
    const result = analyzeClientRequest({
      rawText: payload.rawText,
      attachments: payload.attachments,
      guided: payload.guided,
      profile,
      round: 0,
    })

    updateActiveProject((prev) => ({
      ...prev,
      title: payload.title,
      clientName: payload.clientName,
      updatedAt: 'Just now',
      stage: 'split-review',
      iteration: 0,
      originalText: payload.rawText,
      attachments: payload.attachments,
      guidedAnswers: payload.guided,
      ...result,
      clientSubmission: undefined,
      followUps: [],
      shareUrl: normalizeShareUrl(prev.id, prev.shareUrl),
    }))
    setSplitPulseKey((k) => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleReanalyzeOriginal = (nextText: string) => {
    const result = analyzeClientRequest({
      rawText: nextText,
      attachments: activeProject.attachments,
      guided: activeProject.guidedAnswers,
      profile,
      round: activeProject.iteration,
    })
    updateActiveProject((prev) => ({
      ...prev,
      updatedAt: 'Edited just now',
      originalText: nextText,
      ...result,
    }))
    setSplitPulseKey((k) => k + 1)
  }

  const handleMoveReviewItem = (itemId: string, targetStatus: BriefItemStatus) => {
    updateActiveProject((prev) => {
      const synced = syncReviewItemMove(prev, itemId, targetStatus)
      return {
        ...prev,
        updatedAt: 'Adjusted just now',
        ...synced,
      }
    })
  }

  const handleToggleTodo = (todoId: string, done: boolean) => {
    updateActiveProject((prev) => {
      const target = prev.todoItems.find((t) => t.id === todoId)
      const nextTodos = prev.todoItems.map((t) => (t.id === todoId ? { ...t, done } : t))
      let nextFacts = prev.confirmedFacts

      if (target && done && !prev.confirmedFacts.some((f) => f.id === `manual-${todoId}`)) {
        nextFacts = [
          ...prev.confirmedFacts,
          {
            id: `manual-${todoId}`,
            category: target.category,
            label: target.task,
            detail: 'Marked resolved by freelancer.',
            round: prev.iteration,
          },
        ]
      } else if (!done) {
        nextFacts = prev.confirmedFacts.filter((f) => f.id !== `manual-${todoId}`)
      }

      return {
        ...prev,
        todoItems: nextTodos,
        confirmedFacts: nextFacts,
      }
    })
  }

  const applyFollowUpToProject = (projectId: string, replyText: string) => {
    const target = projects.find((p) => p.id === projectId)
    if (!target || target.iteration >= 2) return
    const nextRound = (target.iteration + 1) as 1 | 2
    const combinedText = `${target.originalText}\n\n[Follow-up Round ${nextRound}]: ${replyText}`

    const reanalyzed = analyzeClientRequest({
      rawText: combinedText,
      attachments: target.attachments,
      guided: target.guidedAnswers,
      profile,
      round: nextRound,
    })

    const resolvedDelta = Math.max(
      1,
      target.todoItems.filter((t) => !t.done).length -
        reanalyzed.todoItems.filter((t) => !t.done).length,
    )

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              updatedAt: `Round ${nextRound}/2 updated`,
              iteration: nextRound,
              originalText: combinedText,
              ...reanalyzed,
              followUps: [
                ...p.followUps,
                {
                  round: nextRound,
                  clientReply: replyText,
                  timestamp: 'Just now',
                  resolvedCount: resolvedDelta,
                  summaryNote: `Updated brief context with Round ${nextRound} client details.`,
                },
              ],
            }
          : p,
      ),
    )

    setActiveId(projectId)
    setActiveRoute('workspace')
    setSplitPulseKey((k) => k + 1)
  }

  const handleSubmitFollowUp = (replyText: string) => {
    applyFollowUpToProject(activeProject.id, replyText)
  }

  const handleMeetingSummary = (projectId: string, summary: MeetingSummary) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? mergeMeetingSummaryIntoProject(p, summary) : p)),
    )
    toast.success('Live Meet summary added', {
      description: `Added ${summary.newFacts.length} facts and ${summary.newTodos.length} to-dos.`,
    })
  }

  // Listen for live Google Meet summaries relayed from the extension bridge (or local mock page)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const data = event.data as
        | { source?: string; type?: string; pairingCode?: string; summary?: unknown }
        | null
      if (!data || data.type !== 'CLARIFI_MEETING_SUMMARY') return
      if (data.source !== 'clarifi-extension' && data.source !== 'clarifi-mock-meet') return

      const summary = normalizeIncomingMeetingSummary(data.summary)
      if (!summary) return

      const code = typeof data.pairingCode === 'string' ? data.pairingCode.trim() : ''
      const currentProjects = projectsRef.current
      let targetProject: BriefProject | undefined

      if (code) {
        targetProject = currentProjects.find((p) => matchesPairingCode(p.id, code))
        if (!targetProject) {
          toast.error('Unmatched Meet pairing code', {
            description: `No project matches pairing code "${code}".`,
          })
          return
        }
      } else {
        targetProject =
          currentProjects.find((p) => p.id === activeIdRef.current) ?? currentProjects[0]
      }

      if (!targetProject) return
      handleMeetingSummary(targetProject.id, summary)
    }

    window.addEventListener('message', onMessage)
    window.postMessage(
      { source: 'clarifi-app', type: 'CLARIFI_APP_READY' },
      window.location.origin,
    )
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const handleSubmitClientForm = (projectId: string, submission: ClientFormSubmission) => {
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              updatedAt: 'Client form filled',
              clientSubmission: submission,
            }
          : p,
      )
      try {
        localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const handleRenameProject = (id: string, nextTitle: string) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, title: nextTitle } : p)))
  }

  const handleDuplicateProject = (id: string) => {
    const src = projects.find((p) => p.id === id)
    if (!src) return
    const copyId = `proj-${Date.now()}`
    const copy: BriefProject = {
      ...src,
      id: copyId,
      title: `${src.title} (Copy)`,
      updatedAt: 'Duplicated just now',
      clientSubmission: undefined,
      shareUrl: buildShareUrl(copyId),
    }
    setProjects((prev) => [copy, ...prev])
    setActiveId(copy.id)
  }

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id)
      if (id === activeId && next[0]) setActiveId(next[0].id)
      return next
    })
  }

  const handleNavigate = (route: NavRoute) => {
    if (route === 'form-preview') {
      if (activeProject.stage === 'composer') {
        toast.error('Analyze a brief first to preview its tailored client form')
        return
      }
      setFormPreviewOpen(true)
      return
    }
    setActiveRoute(route)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const showFloatingReplyDock =
    !activeClientFormId &&
    profile.onboarded &&
    activeRoute === 'workspace' &&
    activeProject?.stage === 'split-review'

  const responseProject = responseProjectId
    ? projects.find((p) => p.id === responseProjectId) ?? null
    : null

  if (activeClientFormId) {
    const clientFormProject = projects.find((p) => p.id === activeClientFormId) ?? null
    return (
      <div className="relative z-0 min-h-dvh overflow-x-clip bg-[var(--br-bg)] text-[var(--br-fg)]">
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
        <ClientLinkPage
          project={clientFormProject}
          profile={profile}
          theme={theme}
          inAppPreview={Boolean(previewClientFormId) || profile.onboarded}
          onChangeTheme={setTheme}
          onSubmitSubmission={handleSubmitClientForm}
          onExitToWorkspace={() => {
            setPreviewClientFormId(null)
            if (urlClientFormId) {
              setUrlClientFormId(null)
              const cleanUrl = `${window.location.pathname}`
              window.history.replaceState({}, '', cleanUrl)
            }
          }}
        />
      </div>
    )
  }

  return (
    <div className="relative z-0 min-h-dvh overflow-x-clip bg-[var(--br-bg)] text-[var(--br-fg)]">
      <GlassStyles />
      {/* Alert box positioned top-right; sits cleanly below navbar on <1280px and softens dark-mode edges */}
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
        className="translate-y-[56px] xl:translate-y-0"
        title="Clarifi Alerts"
      />

      <Navbar
        isAuthenticated={profile.onboarded}
        theme={theme}
        activeRoute={activeRoute}
        sidebarOpen={sidebarOpen}
        tutorialActive={tutorialActive}
        onChangeTheme={setTheme}
        onNavigate={handleNavigate}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onNewBrief={handleNewBrief}
        onReplayTutorial={() => startTutorialFromComposer('replay')}
        onSignOut={() => {
          setTutorialActive(false)
          if (tutorialTimerRef.current) {
            window.clearTimeout(tutorialTimerRef.current)
            tutorialTimerRef.current = null
          }
          setProfile((prev) => ({ ...prev, onboarded: false }))
          setActiveRoute('workspace')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />

      {profile.onboarded && <CursorGridBackdrop />}

      {!profile.onboarded ? (
        <AuthOnboarding initialProfile={profile} onComplete={handleCompleteOnboarding} />
      ) : activeRoute === 'profile' ? (
        <ProfileView
          profile={profile}
          onSave={setProfile}
          onBack={() => setActiveRoute('workspace')}
        />
      ) : activeRoute === 'history' ? (
        <HistoryGalleryView
          projects={projects}
          activeId={activeProject.id}
          onOpenProject={(id) => {
            setActiveId(id)
            setActiveRoute('workspace')
            setSplitPulseKey((k) => k + 1)
          }}
          onNewBrief={handleNewBrief}
          onDeleteProject={handleDeleteProject}
          onViewResponse={(p) => setResponseProjectId(p.id)}
        />
      ) : (
        <div className="flex min-h-dvh w-full">
          <HistorySidebar
            open={sidebarOpen}
            theme={theme}
            projects={projects}
            activeId={activeProject.id}
            onOpenSidebar={() => setSidebarOpen(true)}
            onSelectProject={(id) => {
              setActiveId(id)
              setSplitPulseKey((k) => k + 1)
              if (window.innerWidth < 1024) setSidebarOpen(false)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onNewBrief={() => {
              if (window.innerWidth < 1024) setSidebarOpen(false)
              handleNewBrief()
            }}
            onCloseMobile={() => setSidebarOpen(false)}
            onRenameProject={handleRenameProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onViewResponse={(p) => setResponseProjectId(p.id)}
          />

          <main className="min-w-0 flex-1">
            {activeProject.stage === 'composer' ? (
              <BriefComposer
                key={activeProject.id}
                profile={profile}
                initialTitle={
                  activeProject.title === 'New Client Brief' ? '' : activeProject.title
                }
                initialClientName={
                  activeProject.clientName === 'Pending Client' ? '' : activeProject.clientName
                }
                initialText={activeProject.originalText}
                initialAttachments={activeProject.attachments}
                initialGuided={activeProject.guidedAnswers}
                onAnalyze={handleAnalyzeBrief}
              />
            ) : (
              <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-24 pb-20 sm:px-8">
                <SplitReviewStage
                  key={`${activeProject.id}-${splitPulseKey}`}
                  project={activeProject}
                  splitPulseKey={splitPulseKey}
                  onReanalyzeText={handleReanalyzeOriginal}
                  onMoveReviewItem={handleMoveReviewItem}
                  onOpenConnectMeet={() => setConnectMeetOpen(true)}
                />

                <EditableDraftSection
                  project={activeProject}
                  onUpdateDraft={(patch) =>
                    updateActiveProject((prev) => ({
                      ...prev,
                      ...patch,
                      interactiveQuestions: patch.questions
                        ? syncInteractiveQuestions(prev, patch.questions, profile)
                        : prev.interactiveQuestions,
                    }))
                  }
                  onOpenFormPreview={() => setFormPreviewOpen(true)}
                  onViewResponse={() => setResponseProjectId(activeProject.id)}
                />

                <ProjectTrackersSection
                  project={activeProject}
                  onToggleTodo={handleToggleTodo}
                />

                <MeetingSummariesSection
                  project={activeProject}
                  onOpenConnectMeet={() => setConnectMeetOpen(true)}
                />
              </div>
            )}
          </main>
        </div>
      )}

      {showFloatingReplyDock && (
        <FloatingReplyDock
          project={activeProject}
          sidebarOpen={sidebarOpen}
          theme={theme}
          onSubmitFollowUp={handleSubmitFollowUp}
        />
      )}

      {profile.onboarded && activeProject && (
        <ClientFormPreviewDialog
          open={formPreviewOpen}
          onOpenChange={setFormPreviewOpen}
          project={activeProject}
          onApplyClientFormAnswers={handleSubmitFollowUp}
          onOpenClientLink={() => setPreviewClientFormId(activeProject.id)}
        />
      )}

      {profile.onboarded && activeProject && (
        <ConnectMeetDialog
          open={connectMeetOpen}
          onOpenChange={setConnectMeetOpen}
          project={activeProject}
        />
      )}

      <ClientResponseDialog
        open={Boolean(responseProject)}
        onOpenChange={(open) => {
          if (!open) setResponseProjectId(null)
        }}
        project={responseProject}
        onApplyToFollowUp={applyFollowUpToProject}
      />

      {profile.onboarded && activeRoute === 'workspace' && activeProject && tutorialActive && (
        <ClarifiTutorialGuide
          active={tutorialActive}
          projectStage={activeProject.stage}
          onComplete={handleFinishTutorial}
          onSkip={handleFinishTutorial}
        />
      )}
    </div>
  )
}

export default App
