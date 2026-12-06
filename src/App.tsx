'use client'

import { useEffect, useState } from 'react'

import { AuthOnboarding } from '@/components/AuthOnboarding'
import { BriefComposer } from '@/components/BriefComposer'
import { ClientFormPreviewDialog } from '@/components/ClientFormPreviewDialog'
import { EditableDraftSection } from '@/components/EditableDraftSection'
import { HistoryGalleryView } from '@/components/HistoryGalleryView'
import { HistorySidebar } from '@/components/HistorySidebar'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { Navbar, type NavRoute } from '@/components/Navbar'
import { ProfileView } from '@/components/ProfileView'
import { ProjectTrackersSection } from '@/components/ProjectTrackersSection'
import { SplitReviewStage } from '@/components/SplitReviewStage'
import {
  DEFAULT_PROFILE,
  fetchMe,
  signOut,
  toFreelancerProfile,
  toProfilePatch,
  updateProfile,
} from '@/lib/authApi'
import {
  analyzeClientRequest,
  createInitialSeedProjects,
  DEFAULT_GUIDED_ANSWERS,
} from '@/lib/briefEngine'
import type { BriefAttachment, BriefProject, FreelancerProfile, GuidedAnswers } from '@/types/brief'

// Projects are still stored in the browser (no projects API yet), scoped per signed-in user.
const STORAGE_PROJECTS_PREFIX = 'briefready_projects_v1'

type AuthStatus = 'loading' | 'signed-out' | 'signed-in'

function loadProjects(userId: string): BriefProject[] {
  try {
    const saved = localStorage.getItem(`${STORAGE_PROJECTS_PREFIX}:${userId}`)
    if (saved) {
      const parsed = JSON.parse(saved) as BriefProject[]
      if (parsed.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  return [createEmptyComposerProject(), ...createInitialSeedProjects(DEFAULT_PROFILE)]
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
    shareUrl: `https://briefready.app/f/brief-${Math.random().toString(36).slice(2, 8)}`,
  }
}

export function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading')
  const [userId, setUserId] = useState<string | null>(null)
  const [profile, setProfile] = useState<FreelancerProfile>(DEFAULT_PROFILE)

  const [projects, setProjects] = useState<BriefProject[]>(() => [createEmptyComposerProject()])

  const [activeId, setActiveId] = useState<string>(() => projects[0]?.id ?? '')
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  )
  const [activeRoute, setActiveRoute] = useState<NavRoute>('workspace')
  const [scrolled, setScrolled] = useState(false)
  const [splitPulseKey, setSplitPulseKey] = useState(1)
  const [formPreviewOpen, setFormPreviewOpen] = useState(false)

  // Load the signed-in user + profile from the auth backend (Supabase session cookie).
  useEffect(() => {
    // Surface OAuth errors passed back by /auth/callback (?auth_error=...), then clean the URL.
    const url = new URL(window.location.href)
    const authError = url.searchParams.get('auth_error')
    if (authError) {
      toast.error('Sign-in failed', { description: authError })
      url.searchParams.delete('auth_error')
      window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    }

    let cancelled = false
    fetchMe().then(
      (me) => {
        if (cancelled) return
        if (!me) {
          setAuthStatus('signed-out')
          return
        }
        const nextProjects = loadProjects(me.user.id)
        setUserId(me.user.id)
        setProfile(toFreelancerProfile(me))
        setProjects(nextProjects)
        setActiveId(nextProjects[0].id)
        setAuthStatus('signed-in')
      },
      (error: unknown) => {
        if (cancelled) return
        setAuthStatus('signed-out')
        toast.error(error instanceof Error ? error.message : 'Could not reach the server')
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  // Persist projects locally per user so sessions stay intact across reloads.
  useEffect(() => {
    if (!userId) return
    try {
      localStorage.setItem(`${STORAGE_PROJECTS_PREFIX}:${userId}`, JSON.stringify(projects))
    } catch {
      // ignore
    }
  }, [projects, userId])

  // /onboarding is where /auth/callback sends new users; move to / once onboarding is done.
  useEffect(() => {
    if (authStatus === 'signed-in' && profile.onboarded && window.location.pathname === '/onboarding') {
      window.history.replaceState(null, '', '/')
    }
  }, [authStatus, profile.onboarded])

  // Track window scroll to morph BriefReady -> brb in the floating pill navbar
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

  const saveProfile = async (nextProfile: FreelancerProfile) => {
    const saved = await updateProfile(toProfilePatch(nextProfile))
    return { ...nextProfile, name: saved.full_name ?? nextProfile.name, onboarded: saved.onboarding_completed }
  }

  const handleCompleteOnboarding = (nextProfile: FreelancerProfile) => {
    setProfile({ ...nextProfile, onboarded: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSaveProfile = async (nextProfile: FreelancerProfile) => {
    try {
      setProfile(await saveProfile(nextProfile))
      toast.success('Profile preferences updated')
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save your profile')
      return false
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
    } finally {
      setUserId(null)
      setProfile(DEFAULT_PROFILE)
      setProjects([createEmptyComposerProject()])
      setActiveRoute('workspace')
      setAuthStatus('signed-out')
      if (window.location.pathname !== '/') window.history.replaceState(null, '', '/')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const isAuthenticated = authStatus === 'signed-in' && profile.onboarded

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
    toast.success('Brief re-audited with updated client wording')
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
    toast.success(`Follow-up Round ${nextRound}/2 applied`, {
      description: 'Brief context, trackers, and remaining questions updated.',
    })
  }

  const handleRenameProject = (id: string, nextTitle: string) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, title: nextTitle } : p)))
    toast.success('Brief renamed')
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
    toast.success('Brief duplicated')
  }

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id)
      if (id === activeId && next[0]) setActiveId(next[0].id)
      return next
    })
    toast.info('Brief deleted')
  }

  const handleNavigate = (route: NavRoute) => {
    if (route === 'form-preview') {
      if (activeProject.stage === 'composer') {
        toast.info('Analyze a brief first to preview its tailored client form')
        return
      }
      setFormPreviewOpen(true)
      return
    }
    setActiveRoute(route)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-950">
      <GlassStyles />
      <GlassToaster side="bottom" align="end" title="BriefReady Activity" />

      <Navbar
        isAuthenticated={isAuthenticated}
        scrolled={scrolled}
        activeRoute={activeRoute}
        sidebarOpen={sidebarOpen}
        profile={profile}
        activeProjectTitle={isAuthenticated ? activeProject?.title : undefined}
        activeIteration={isAuthenticated ? activeProject?.iteration : undefined}
        onNavigate={handleNavigate}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onNewBrief={handleNewBrief}
        onSignOut={() => void handleSignOut()}
      />

      {authStatus === 'loading' ? (
        <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
          <span className="font-mono text-xs text-neutral-400">Checking your session…</span>
        </div>
      ) : !isAuthenticated ? (
        <AuthOnboarding
          key={`${authStatus}-${userId ?? 'anon'}`}
          step={authStatus === 'signed-in' ? 'onboarding' : 'auth'}
          initialProfile={profile}
          onSaveOnboarding={async (next) => {
            await saveProfile(next)
          }}
          onComplete={handleCompleteOnboarding}
          onSignOut={() => void handleSignOut()}
        />
      ) : activeRoute === 'profile' ? (
        <ProfileView
          profile={profile}
          onSave={handleSaveProfile}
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
          {/* Left Sticky Chat History Sidebar on desktop (slide-over drawer below lg) */}
          <HistorySidebar
            open={sidebarOpen}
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

          {/* Main Workspace Canvas */}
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
              <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-7 px-4 pt-24 pb-20 sm:px-8">
                {/* Ambient subtle grid behind split cards so GlassCard rim refraction shines */}
                <div
                  aria-hidden
                  className="pointer-events-none fixed inset-0 -z-10 bg-glass-grid opacity-55 [mask-image:radial-gradient(ellipse_75%_60%_at_55%_25%,#000_25%,transparent_85%)]"
                />

                <SplitReviewStage
                  key={`${activeProject.id}-${splitPulseKey}`}
                  project={activeProject}
                  splitPulseKey={splitPulseKey}
                  onReanalyzeText={handleReanalyzeOriginal}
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
                  onSubmitFollowUp={handleSubmitFollowUp}
                />
              </div>
            )}
          </main>
        </div>
      )}

      {isAuthenticated && activeProject && (
        <ClientFormPreviewDialog
          open={formPreviewOpen}
          onOpenChange={setFormPreviewOpen}
          project={activeProject}
          onApplyClientFormAnswers={handleSubmitFollowUp}
        />
      )}
    </div>
  )
}

export default App
