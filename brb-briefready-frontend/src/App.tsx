import { useEffect, useState } from 'react'

import { AuthOnboarding } from '@/components/AuthOnboarding'
import { BriefComposer } from '@/components/BriefComposer'
import { ClarifiTutorialGuide } from '@/components/ClarifiTutorialGuide'
import { ClientFormPreviewDialog } from '@/components/ClientFormPreviewDialog'
import { CursorGridBackdrop } from '@/components/CursorGridBackdrop'
import { EditableDraftSection } from '@/components/EditableDraftSection'
import { FloatingReplyDock } from '@/components/FloatingReplyDock'
import { HistoryGalleryView } from '@/components/HistoryGalleryView'
import { HistorySidebar } from '@/components/HistorySidebar'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { Navbar, type NavRoute } from '@/components/Navbar'
import { ProfileView } from '@/components/ProfileView'
import { ProjectTrackersSection } from '@/components/ProjectTrackersSection'
import { SplitReviewStage } from '@/components/SplitReviewStage'
import {
  analyzeClientRequest,
  createInitialSeedProjects,
  DEFAULT_GUIDED_ANSWERS,
  syncReviewItemMove,
} from '@/lib/briefEngine'
import { applyDomTheme, type ThemeMode } from '@/lib/themeSweep'
import type {
  BriefAttachment,
  BriefItemStatus,
  BriefProject,
  FreelancerProfile,
  GuidedAnswers,
} from '@/types/brief'

const STORAGE_PROFILE_KEY = 'briefready_profile_v1'
const STORAGE_PROJECTS_KEY = 'briefready_projects_v1'
const STORAGE_THEME_KEY = 'briefready_theme_v1'
const STORAGE_TUTORIAL_KEY = 'briefready_tutorial_done_v1'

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
  return {
    id: `proj-${Date.now()}`,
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
    followUps: [],
    shareUrl: `https://clarifi.app/f/brief-${Math.random().toString(36).slice(2, 8)}`,
  }
}

export function App() {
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
        if (parsed.length > 0) return parsed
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
  const [scrolled, setScrolled] = useState(false)
  const [splitPulseKey, setSplitPulseKey] = useState(1)
  const [formPreviewOpen, setFormPreviewOpen] = useState(false)
  const [tutorialDone, setTutorialDone] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_TUTORIAL_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [tutorialActive, setTutorialActive] = useState(false)

  // Keep DOM theme synchronized: force Light Theme while on Login/Signup/Onboarding,
  // and apply the freelancer's chosen Light/Dark theme once inside the workspace
  useEffect(() => {
    applyDomTheme(profile.onboarded ? theme : 'light')
  }, [theme, profile.onboarded])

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

  // Track window scroll to shrink BriefReady -> brb from right to left
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const activeProject = projects.find((p) => p.id === activeId) ?? projects[0]

  const updateActiveProject = (updater: (prev: BriefProject) => BriefProject) => {
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updater(p) : p)))
  }

  const startTutorialFromComposer = () => {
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
    window.scrollTo({ top: 0, behavior: 'smooth' })
    window.setTimeout(() => {
      setTutorialActive(true)
    }, 380)
  }

  const handleFinishTutorial = () => {
    setTutorialActive(false)
    setTutorialDone(true)
    try {
      localStorage.setItem(STORAGE_TUTORIAL_KEY, 'true')
    } catch {
      // ignore
    }
  }

  const handleCompleteOnboarding = (
    nextProfile: FreelancerProfile,
    meta?: { source: 'signup' | 'login' | 'demo' },
  ) => {
    setProfile(nextProfile)
    applyDomTheme(theme)
    window.scrollTo({ top: 0, behavior: 'smooth' })

    const shouldLaunchTutorial =
      meta?.source === 'signup' || (!tutorialDone && meta?.source === 'demo')
    if (shouldLaunchTutorial) {
      startTutorialFromComposer()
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
      followUps: [],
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

  const handleSubmitFollowUp = (replyText: string) => {
    if (activeProject.iteration >= 2) return
    const nextRound = (activeProject.iteration + 1) as 1 | 2
    const combinedText = `${activeProject.originalText}\n\n[Follow-up Round ${nextRound}]: ${replyText}`

    const reanalyzed = analyzeClientRequest({
      rawText: combinedText,
      attachments: activeProject.attachments,
      guided: activeProject.guidedAnswers,
      profile,
      round: nextRound,
    })

    const resolvedDelta = Math.max(
      1,
      activeProject.todoItems.filter((t) => !t.done).length -
        reanalyzed.todoItems.filter((t) => !t.done).length,
    )

    updateActiveProject((prev) => ({
      ...prev,
      updatedAt: `Round ${nextRound}/2 updated`,
      iteration: nextRound,
      originalText: combinedText,
      ...reanalyzed,
      followUps: [
        ...prev.followUps,
        {
          round: nextRound,
          clientReply: replyText,
          timestamp: 'Just now',
          resolvedCount: resolvedDelta,
          summaryNote: `Updated brief context with Round ${nextRound} client details.`,
        },
      ],
    }))

    setSplitPulseKey((k) => k + 1)
  }

  const handleRenameProject = (id: string, nextTitle: string) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, title: nextTitle } : p)))
  }

  const handleDuplicateProject = (id: string) => {
    const src = projects.find((p) => p.id === id)
    if (!src) return
    const copy: BriefProject = {
      ...src,
      id: `proj-${Date.now()}`,
      title: `${src.title} (Copy)`,
      updatedAt: 'Duplicated just now',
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
    profile.onboarded && activeRoute === 'workspace' && activeProject?.stage === 'split-review'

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
        scrolled={scrolled}
        theme={theme}
        activeRoute={activeRoute}
        sidebarOpen={sidebarOpen}
        profile={profile}
        activeProjectTitle={profile.onboarded ? activeProject?.title : undefined}
        activeIteration={profile.onboarded ? activeProject?.iteration : undefined}
        tutorialActive={tutorialActive}
        onChangeTheme={setTheme}
        onNavigate={handleNavigate}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onNewBrief={handleNewBrief}
        onReplayTutorial={startTutorialFromComposer}
        onSignOut={() => {
          setTutorialActive(false)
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
        />
      ) : (
        <div className="flex min-h-dvh w-full">
          <HistorySidebar
            open={sidebarOpen}
            theme={theme}
            projects={projects}
            activeId={activeProject.id}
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
                  onReplaySplit={() => setSplitPulseKey((k) => k + 1)}
                />

                <EditableDraftSection
                  project={activeProject}
                  onUpdateDraft={(patch) =>
                    updateActiveProject((prev) => ({
                      ...prev,
                      ...patch,
                    }))
                  }
                  onOpenFormPreview={() => setFormPreviewOpen(true)}
                />

                <ProjectTrackersSection
                  project={activeProject}
                  onToggleTodo={handleToggleTodo}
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
        />
      )}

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
