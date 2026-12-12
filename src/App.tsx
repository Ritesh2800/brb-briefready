import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { AuthOnboarding } from '@/components/AuthOnboarding'
import { BriefComposer } from '@/components/BriefComposer'
import { ClarifiTutorialGuide } from '@/components/ClarifiTutorialGuide'
import { ClientFormPreviewDialog } from '@/components/ClientFormPreviewDialog'
import { ClientLinkPage } from '@/components/ClientLinkPage'
import { ClientResponseDialog } from '@/components/ClientResponseDialog'
import { CursorGridBackdrop } from '@/components/CursorGridBackdrop'
import { EditableDraftSection } from '@/components/EditableDraftSection'
import { FloatingReplyDock } from '@/components/FloatingReplyDock'
import { HistoryGalleryView } from '@/components/HistoryGalleryView'
import { HistorySidebar } from '@/components/HistorySidebar'
import { MeetConnectDialog } from '@/components/MeetConnectDialog'
import { MeetDock } from '@/components/MeetDock'
import { MeetLivePanel } from '@/components/MeetLivePanel'
import { MeetSummaryDialog } from '@/components/MeetSummaryDialog'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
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
  applyMeetToProject,
  baselineCoverage,
  buildMeetBoard,
  buildMeetSummary,
  DEMO_MEET_SCRIPT,
  resolveSpeakerRole,
} from '@/lib/meetEngine'
import { onExtensionMessage, sendToExtension } from '@/lib/meetBridge'
import { attachFluidScroll } from '@/lib/smoothScroll'
import { applyDomTheme, type ThemeMode } from '@/lib/themeSweep'
import type {
  BriefAttachment,
  BriefItemStatus,
  BriefProject,
  ClientFormSubmission,
  FreelancerProfile,
  GuidedAnswers,
  MeetLine,
  MeetSession,
} from '@/types/brief'

const STORAGE_PROFILE_KEY = 'briefready_profile_v1'
const STORAGE_PROJECTS_KEY = 'briefready_projects_v1'
const STORAGE_THEME_KEY = 'briefready_theme_v1'
const STORAGE_SIGNUP_TUTORIAL_KEY = 'briefready_signup_tutorial_done_v1'
const STORAGE_MEET_PROMPTED_KEY = 'briefready_meet_prompted_v1'

interface LiveMeet {
  projectId: string
  source: 'extension' | 'demo'
  meetUrl?: string
  startedAtMs: number
  coverageBefore: number
  lines: MeetLine[]
}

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

  const activeClientFormId = urlClientFormId ?? previewClientFormId

  // ── Live Meet mode ──
  const [meetPrompted, setMeetPrompted] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MEET_PROMPTED_KEY)
      return saved ? (JSON.parse(saved) as string[]) : []
    } catch {
      return []
    }
  })
  const [meetDialogOpen, setMeetDialogOpen] = useState(false)
  const [meetLive, setMeetLive] = useState<LiveMeet | null>(null)
  const [meetPanelOpen, setMeetPanelOpen] = useState(true)
  const [extensionConnected, setExtensionConnected] = useState(false)
  const [meetSummarySessionId, setMeetSummarySessionId] = useState<string | null>(null)
  const demoTimersRef = useRef<number[]>([])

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

  const activeProject = projects.find((p) => p.id === activeId) ?? projects[0]

  const updateActiveProject = (updater: (prev: BriefProject) => BriefProject) => {
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updater(p) : p)))
  }

  // ── Live Meet logic ──
  const meetProject = meetLive ? projects.find((p) => p.id === meetLive.projectId) ?? null : null

  const meetBoard = useMemo(
    () =>
      meetLive && meetProject
        ? buildMeetBoard(meetLive.lines, meetProject)
        : { told: [], unclear: [], missing: [], decisions: [], actionItems: [], coveragePct: 0 },
    [meetLive, meetProject],
  )

  const addMeetLine = (raw: { id: string; speaker: string; text: string; at: number }) => {
    setMeetLive((prev) => {
      if (!prev) return prev
      const line: MeetLine = {
        ...raw,
        role: resolveSpeakerRole(raw.speaker, profile.name),
      }
      const exists = prev.lines.some((l) => l.id === line.id)
      // Captions grow word by word, so the same id can arrive several times: keep the latest text
      const lines = exists ? prev.lines.map((l) => (l.id === line.id ? line : l)) : [...prev.lines, line]
      return { ...prev, lines }
    })
  }

  const clearDemoTimers = () => {
    demoTimersRef.current.forEach((t) => window.clearTimeout(t))
    demoTimersRef.current = []
  }

  const startMeet = (opts: { source: 'extension' | 'demo'; meetUrl?: string }, project = activeProject, tabId?: number) => {
    clearDemoTimers()
    setMeetLive({
      projectId: project.id,
      source: opts.source,
      meetUrl: opts.meetUrl,
      startedAtMs: Date.now(),
      coverageBefore: baselineCoverage(project),
      lines: [],
    })
    setMeetPanelOpen(true)
    if (opts.source === 'extension') {
      sendToExtension({
        type: 'start', tabId, projectId: project.id, meetUrl: opts.meetUrl,
        projectTitle: project.title,
        clientName: project.clientName,
        freelancerName: profile.name,
      })
    } else {
      DEMO_MEET_SCRIPT.forEach((entry, i) => {
        const t = window.setTimeout(
          () =>
            addMeetLine({
              id: `demo-${i}`,
              speaker: entry.speaker,
              text: entry.text,
              at: Math.round((i + 1) * 6.5),
            }),
          1200 + i * 2300,
        )
        demoTimersRef.current.push(t)
      })
    }
  }

  const endMeet = (finalLines?: MeetLine[]) => {
    if (!meetLive || !meetProject) return
    clearDemoTimers()
    if (meetLive.source === 'extension') sendToExtension({ type: 'stop' })
    const lines = finalLines ?? meetLive.lines
    if (lines.length === 0) {
      toast.error('No conversation was captured, so there is nothing to summarize')
      setMeetLive(null)
      return
    }
    const board = buildMeetBoard(lines, meetProject)
    const session: MeetSession = {
      id: `meet-${Date.now()}`,
      source: meetLive.source,
      startedAt: new Date(meetLive.startedAtMs).toLocaleString(),
      meetUrl: meetLive.meetUrl,
      lines,
      summary: buildMeetSummary(lines, board, meetLive.coverageBefore),
    }
    setProjects((prev) =>
      prev.map((p) =>
        p.id === meetLive.projectId
          ? {
              ...p,
              updatedAt: 'Meet summarized',
              stage: 'split-review',
              originalText: p.originalText || lines.map(l => l.speaker + ': ' + l.text).join('\n'),
              ...applyMeetToProject(p, board),
              meetSessions: [...(p.meetSessions ?? []), session],
            }
          : p,
      ),
    )
    setMeetLive(null)
    setActiveId(meetLive.projectId)
    setActiveRoute('workspace')
    setMeetSummarySessionId(session.id)
  }

  // Offer the call once per project after the 2nd follow-up round
  useEffect(() => {
    if (
      !profile.onboarded ||
      activeRoute !== 'workspace' ||
      tutorialActive ||
      meetLive ||
      activeProject?.stage !== 'split-review' ||
      activeProject.iteration < 2 ||
      meetPrompted.includes(activeProject.id)
    )
      return
    const projectId = activeProject.id
    const t = window.setTimeout(() => {
      setMeetDialogOpen(true)
      setMeetPrompted((prev) => {
        const next = [...prev, projectId]
        try {
          localStorage.setItem(STORAGE_MEET_PROMPTED_KEY, JSON.stringify(next))
        } catch {
          // ignore
        }
        return next
      })
    }, 700)
    return () => window.clearTimeout(t)
  }, [profile.onboarded, activeRoute, tutorialActive, meetLive, activeProject, meetPrompted])

  const [finishRequested, setFinishRequested] = useState(false)
  useEffect(() => {
    if (!finishRequested) return
    setFinishRequested(false)
    endMeet()
  }, [finishRequested])

  const publishCatalog = () => {
    const available = profile.onboarded && !urlClientFormId
    sendToExtension({
      type: 'catalog',
      available,
      chats: available ? projects.map(({ id, title }) => ({ id, title })) : [],
    })
  }
  useEffect(publishCatalog, [projects, profile.onboarded, urlClientFormId])

  useEffect(() => onExtensionMessage(msg => {
    if (msg.type === 'catalog-request') publishCatalog()
    if (msg.type === 'open-chat' && projects.some(p => p.id === msg.projectId)) {
      setActiveId(msg.projectId)
      setActiveRoute('workspace')
    }
    if (msg.type === 'choose' && !meetLive && profile.onboarded && !urlClientFormId) {
      const project = msg.projectId === 'new'
        ? { ...createEmptyComposerProject(), title: 'Meet brief · ' + new Date().toLocaleDateString() }
        : projects.find(p => p.id === msg.projectId)
      if (!project) return
      if (msg.projectId === 'new') setProjects(prev => [project, ...prev])
      setActiveId(project.id)
      setActiveRoute('workspace')
      startMeet({ source: 'extension', meetUrl: msg.meetUrl }, project, msg.tabId)
    }
    if (meetLive?.source !== 'extension') return
    if (msg.type === 'line') {
      setExtensionConnected(true)
      addMeetLine(msg)
    }
    if (msg.type === 'meeting-ended' && (!msg.projectId || msg.projectId === meetLive.projectId)) {
      if (msg.lines?.length) {
        endMeet(msg.lines.map(line => ({ ...line, role: resolveSpeakerRole(line.speaker, profile.name) })))
      } else setFinishRequested(true)
    }
  }), [projects, profile, meetLive, urlClientFormId])

  // Mirror the board into the Meet-tab side panel
  useEffect(() => {
    if (meetLive?.source === 'extension') sendToExtension({ type: 'board', board: meetBoard })
  }, [meetBoard, meetLive?.source])

  useEffect(() => () => clearDemoTimers(), [])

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

      {profile.onboarded && activeRoute === 'workspace' && activeProject && (
        <>
            <MeetDock
              mode={meetLive ? 'live' : 'ready'}
              panelOpen={meetPanelOpen}
              onClick={() => {
                if (meetLive) setMeetPanelOpen(true)
                else setMeetDialogOpen(true)
              }}
            />
          {activeProject.meetSessions?.length ? <button className="fixed bottom-24 right-4 z-40 rounded-full bg-zinc-800 px-4 py-2 text-white" onClick={() => setMeetSummarySessionId(activeProject.meetSessions![activeProject.meetSessions!.length - 1].id)}>Last Meet summary</button> : null}
          <MeetConnectDialog
            open={meetDialogOpen}
            onOpenChange={setMeetDialogOpen}
            project={activeProject}
            onStart={startMeet}
          />
          <MeetSummaryDialog
            open={Boolean(meetSummarySessionId)}
            onOpenChange={(o) => {
              if (!o) setMeetSummarySessionId(null)
            }}
            session={
              activeProject.meetSessions?.find((m) => m.id === meetSummarySessionId) ?? null
            }
            projectTitle={activeProject.title}
          />
        </>
      )}

      {profile.onboarded && activeRoute === 'workspace' && (
        <AnimatePresence>
          {meetLive && meetPanelOpen && (
            <MeetLivePanel
              key="meet-live"
              lines={meetLive.lines}
              board={meetBoard}
              source={meetLive.source}
              extensionConnected={extensionConnected}
              onEnd={() => endMeet()}
              onMinimize={() => setMeetPanelOpen(false)}
            />
          )}
        </AnimatePresence>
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
