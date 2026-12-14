'use client'

import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { toast } from '@/components/liquid-glass/glass-toast'
import { MeetConnectDialog } from '@/components/MeetConnectDialog'
import { MeetDock } from '@/components/MeetDock'
import { MeetLivePanel } from '@/components/MeetLivePanel'
import { MeetSummaryDialog } from '@/components/MeetSummaryDialog'
import { isRawMeetLine, onExtensionMessage, sendToExtension, type RawMeetLine } from '@/lib/meetBridge'
import {
  applyMeetToProject,
  baselineCoverage,
  buildMeetBoard,
  buildMeetSummary,
  DEMO_MEET_SCRIPT,
  EMPTY_MEET_BOARD,
  resolveSpeakerRole,
  transcriptText,
  type MeetApplyResult,
} from '@/lib/meetEngine'
import { loadMeetSessions, markMeetOffered, saveMeetSession, wasMeetOffered } from '@/lib/meetSessionStore'
import type { BriefProject, MeetLine, MeetSession } from '@/types/brief'

interface LiveMeet {
  projectId: string
  source: 'extension' | 'demo'
  meetUrl?: string
  startedAtMs: number
  coverageBefore: number
  lines: MeetLine[]
}

interface MeetModeProps {
  /** Signed in, onboarded and the briefs are loaded: the extension may list and open briefs. */
  enabled: boolean
  /** The workspace is on screen (not the profile / history page or the tutorial): show the Meet UI. */
  visible: boolean
  projects: BriefProject[]
  activeProject: BriefProject | undefined
  freelancerName: string
  onOpenBrief: (id: string) => void
  /** Creates an empty brief for a call started from the Meet tab ("Create a new chat"). */
  onCreateBrief: (title: string) => Promise<BriefProject | null>
  /** Saves what a call changed on an analysed brief. */
  onApplyCall: (id: string, result: MeetApplyResult) => void
  /** Runs the AI review on a draft brief, with the call transcript as the client's message. */
  onReviewTranscript: (id: string, transcript: string) => Promise<void>
}

/** How long after a call ends a late "meeting-ended" from the extension is treated as the same call. */
const ENDED_GRACE_MS = 30_000

/**
 * Meet mode: Clarifi beside a Google Meet call. Streams the call's captions in from the Chrome
 * extension (or plays a scripted demo call), shows the live Told / Unclear / Missing boards, and
 * when the call ends puts what was said into the brief and opens the call summary.
 */
export function MeetMode({
  enabled,
  visible,
  projects,
  activeProject,
  freelancerName,
  onOpenBrief,
  onCreateBrief,
  onApplyCall,
  onReviewTranscript,
}: MeetModeProps) {
  const [live, setLive] = useState<LiveMeet | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  const [extensionLinked, setExtensionLinked] = useState(false)
  const [connect, setConnect] = useState<{ open: boolean; offer: boolean }>({ open: false, offer: false })
  const [summary, setSummary] = useState<{ projectId: string; sessionId: string } | null>(null)
  /** Bumped when a call is saved, so the stored sessions are read again. */
  const [sessionsVersion, setSessionsVersion] = useState(0)

  const liveRef = useRef(live)
  const projectsRef = useRef(projects)
  const enabledRef = useRef(enabled)
  const demoTimers = useRef<number[]>([])
  const endedAt = useRef(new Map<string, number>())

  const liveProject = live ? projects.find((p) => p.id === live.projectId) : undefined
  const board = useMemo(
    () => (live && liveProject ? buildMeetBoard(live.lines, liveProject) : EMPTY_MEET_BOARD),
    [live, liveProject],
  )

  // ---------------------------------------------------------------------------
  // Starting and ending a call
  // ---------------------------------------------------------------------------

  const clearDemo = () => {
    demoTimers.current.forEach((t) => window.clearTimeout(t))
    demoTimers.current = []
  }

  const toLine = (raw: RawMeetLine): MeetLine => ({
    id: raw.id,
    speaker: raw.speaker.trim() || 'Participant',
    text: raw.text,
    at: raw.at,
    role: resolveSpeakerRole(raw.speaker, freelancerName),
  })

  const addLine = (raw: RawMeetLine) => {
    setLive((prev) => {
      if (!prev) return prev
      const line = toLine(raw)
      // Captions grow word by word, so the same id arrives several times: keep the latest text.
      const exists = prev.lines.some((l) => l.id === line.id)
      return { ...prev, lines: exists ? prev.lines.map((l) => (l.id === line.id ? line : l)) : [...prev.lines, line] }
    })
  }

  const start = (
    project: BriefProject,
    opts: { source: 'extension' | 'demo'; meetUrl?: string; tabId?: number },
  ) => {
    clearDemo()
    setLive({
      projectId: project.id,
      source: opts.source,
      meetUrl: opts.meetUrl,
      startedAtMs: Date.now(),
      coverageBefore: baselineCoverage(project),
      lines: [],
    })
    setPanelOpen(true)
    setExtensionLinked(false)
    if (opts.source === 'extension') {
      sendToExtension({ type: 'start', tabId: opts.tabId, projectId: project.id, meetUrl: opts.meetUrl })
      return
    }
    DEMO_MEET_SCRIPT.forEach((entry, i) => {
      demoTimers.current.push(
        window.setTimeout(
          () => addLine({ id: `demo-${i}`, speaker: entry.speaker, text: entry.text, at: Math.round((i + 1) * 6.5) }),
          1200 + i * 2300,
        ),
      )
    })
  }

  /** Summarizes a finished call and puts it into its brief. */
  const finalize = async (
    projectId: string,
    lines: MeetLine[],
    meta: Pick<LiveMeet, 'source' | 'meetUrl' | 'startedAtMs' | 'coverageBefore'>,
  ) => {
    endedAt.current.set(projectId, Date.now())
    if (lines.length === 0) {
      toast.error('No conversation was captured, so there is nothing to summarize', {
        description: 'Meet captions must be on (Clarifi turns them on when you join the call).',
      })
      return
    }
    const project = projectsRef.current.find((p) => p.id === projectId)
    if (!project) {
      toast.error('The brief for this call no longer exists')
      return
    }
    const sorted = [...lines].sort((a, b) => a.at - b.at)
    const callBoard = buildMeetBoard(sorted, project)
    const session: MeetSession = {
      id: `meet-${Date.now()}`,
      source: meta.source,
      startedAt: new Date(meta.startedAtMs).toISOString(),
      meetUrl: meta.meetUrl,
      lines: sorted,
      summary: buildMeetSummary(sorted, callBoard, meta.coverageBefore),
    }
    if (!saveMeetSession(projectId, session)) {
      toast.warning('The call summary could not be kept', {
        description: 'Your browser blocked saving. The brief is still updated.',
      })
    }
    setSessionsVersion((v) => v + 1)
    onOpenBrief(projectId)
    setSummary({ projectId, sessionId: session.id })

    if (project.stage === 'split-review') {
      onApplyCall(projectId, applyMeetToProject(project, callBoard))
      toast.success('Call added to the brief', {
        description: `${callBoard.told.length} told · ${callBoard.unclear.length} unclear · ${
          callBoard.missing.length
        } still missing`,
      })
    } else {
      await onReviewTranscript(projectId, transcriptText(sorted))
    }
  }

  const end = (finalLines?: MeetLine[]) => {
    const current = liveRef.current
    if (!current) return
    clearDemo()
    if (current.source === 'extension') sendToExtension({ type: 'stop' })
    setLive(null)
    void finalize(current.projectId, finalLines?.length ? finalLines : current.lines, current)
  }

  // ---------------------------------------------------------------------------
  // Extension messages
  // ---------------------------------------------------------------------------

  // The extension listener is subscribed once; it reads the latest state and handlers from refs.
  const handlers = useRef({ start, end, finalize, addLine, toLine, onOpenBrief, onCreateBrief })
  useEffect(() => {
    liveRef.current = live
    projectsRef.current = projects
    enabledRef.current = enabled
    handlers.current = { start, end, finalize, addLine, toLine, onOpenBrief, onCreateBrief }
  })

  /** The brief list the Meet tab offers ("Save this meeting to …"). */
  const catalogKey = enabled ? projects.map((p) => `${p.id}\u0000${p.title}`).join('\u0001') : ''
  useEffect(() => {
    const publish = () => {
      const available = enabledRef.current
      sendToExtension({
        type: 'catalog',
        available,
        chats: available
          ? projectsRef.current.map(({ id, title }) => ({ id, title: title.trim() || 'Untitled brief' }))
          : [],
      })
    }
    publish()
    return onExtensionMessage((msg) => {
      if (msg.type === 'catalog-request') publish()
    })
  }, [catalogKey])

  useEffect(
    () =>
      onExtensionMessage((msg) => {
        const h = handlers.current
        const current = liveRef.current
        if (msg.type === 'open-chat') {
          if (projectsRef.current.some((p) => p.id === msg.projectId)) h.onOpenBrief(msg.projectId)
          return
        }
        if (msg.type === 'choose') {
          if (current || !enabledRef.current) return
          const opts = { source: 'extension' as const, meetUrl: msg.meetUrl, tabId: msg.tabId }
          if (msg.projectId === 'new') {
            const day = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
            void h.onCreateBrief(`Meet call · ${day}`).then((created) => {
              if (!created || liveRef.current) return
              h.onOpenBrief(created.id)
              h.start(created, opts)
            })
            return
          }
          const project = projectsRef.current.find((p) => p.id === msg.projectId)
          if (!project) return
          h.onOpenBrief(project.id)
          h.start(project, opts)
          return
        }
        if (msg.type === 'line') {
          if (current?.source !== 'extension' || !isRawMeetLine(msg)) return
          setExtensionLinked(true)
          h.addLine(msg)
          return
        }
        if (msg.type === 'meeting-ended') {
          const lines = Array.isArray(msg.lines) ? msg.lines.filter(isRawMeetLine).map(h.toLine) : []
          if (current?.source === 'extension' && (!msg.projectId || msg.projectId === current.projectId)) {
            h.end(lines)
            return
          }
          // This tab reloaded during the call: the extension still kept the whole transcript.
          const id = msg.projectId
          if (!current && id && lines.length && Date.now() - (endedAt.current.get(id) ?? 0) > ENDED_GRACE_MS) {
            const lastAt = Math.max(...lines.map((l) => l.at))
            const project = projectsRef.current.find((p) => p.id === id)
            void h.finalize(id, lines, {
              source: 'extension',
              startedAtMs: Date.now() - lastAt * 1000,
              coverageBefore: project ? baselineCoverage(project) : 0,
            })
          }
        }
      }),
    [],
  )

  // Mirror the boards into the panel inside the Meet tab.
  useEffect(() => {
    if (live?.source === 'extension') sendToExtension({ type: 'board', board })
  }, [board, live?.source])

  // Signing out (or leaving the workspace for good) ends a running call without a summary.
  useEffect(() => {
    if (enabled || !liveRef.current) return
    clearDemo()
    if (liveRef.current.source === 'extension') sendToExtension({ type: 'stop' })
    queueMicrotask(() => setLive(null))
  }, [enabled])

  useEffect(() => clearDemo, [])

  // Offer the call once per brief after its 2nd written follow-up round.
  const offerId =
    enabled &&
    visible &&
    !live &&
    activeProject?.stage === 'split-review' &&
    activeProject.iteration >= 2 &&
    !activeProject.analysisMeta.streaming
      ? activeProject.id
      : null
  useEffect(() => {
    if (!offerId || wasMeetOffered(offerId) || loadMeetSessions(offerId).length) return
    const t = window.setTimeout(() => {
      markMeetOffered(offerId)
      setConnect({ open: true, offer: true })
    }, 700)
    return () => window.clearTimeout(t)
  }, [offerId])

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const activeId = activeProject?.id
  const sessionCount = useMemo(
    () => (activeId ? loadMeetSessions(activeId).length : 0),
    // sessionsVersion: re-read after a call is saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeId, sessionsVersion],
  )
  const summarySession = useMemo(
    () => (summary ? (loadMeetSessions(summary.projectId).find((s) => s.id === summary.sessionId) ?? null) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [summary, sessionsVersion],
  )
  const summaryTitle = summary ? (projects.find((p) => p.id === summary.projectId)?.title ?? 'Brief') : ''

  if (!enabled || !activeProject) return null

  return (
    <>
      {visible && (
        <MeetDock
          live={Boolean(live)}
          panelOpen={panelOpen}
          sessionCount={sessionCount}
          onOpenLive={() => setPanelOpen(true)}
          onConnect={() => setConnect({ open: true, offer: false })}
          onOpenSummary={() => {
            const last = loadMeetSessions(activeProject.id).at(-1)
            if (last) setSummary({ projectId: activeProject.id, sessionId: last.id })
          }}
        />
      )}

      <MeetConnectDialog
        open={connect.open}
        onOpenChange={(open) => setConnect((c) => ({ ...c, open }))}
        project={activeProject}
        offer={connect.offer}
        onStart={(opts) => start(activeProject, opts)}
      />

      <MeetSummaryDialog
        open={Boolean(summarySession)}
        onOpenChange={(open) => {
          if (!open) setSummary(null)
        }}
        session={summarySession}
        projectTitle={summaryTitle}
      />

      <AnimatePresence>
        {visible && live && panelOpen && (
          <MeetLivePanel
            key="meet-live"
            projectTitle={liveProject?.title ?? 'Brief'}
            lines={live.lines}
            board={board}
            source={live.source}
            extensionConnected={extensionLinked}
            onEnd={() => end()}
            onMinimize={() => setPanelOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
