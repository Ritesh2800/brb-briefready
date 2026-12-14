import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  Copy01Icon,
  Delete02Icon,
  EllipsisIcon,
  File01Icon,
  Folder01Icon,
  Message02Icon,
  PencilIcon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  clamp,
  lerp,
  MENU,
  smooth,
  stepSpring,
  type Spring,
} from '@/components/liquid-glass/engine'

import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
} from '@/components/liquid-glass'
import {
  createConfirm,
  createDialogController,
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu'
import { GlassSearch, type GlassSearchLayer } from '@/components/liquid-glass/glass-search'
import { formatWhen } from '@/lib/format'
import { hasPendingAnswers } from '@/lib/questionnaire'
import type { ThemeMode } from '@/lib/themeSweep'
import type { BriefProject } from '@/types/brief'

interface HistorySidebarProps {
  open: boolean
  theme: ThemeMode
  projects: BriefProject[]
  activeId: string
  onOpenSidebar: () => void
  onSelectProject: (id: string) => void
  onNewBrief: () => void
  onCloseMobile: () => void
  onRenameProject: (id: string, nextTitle: string) => void
  onDuplicateProject: (id: string) => void
  onDeleteProject: (id: string) => void
  onViewResponse?: (project: BriefProject) => void
}

export function HistorySidebar({
  open,
  theme,
  projects,
  activeId,
  onOpenSidebar,
  onSelectProject,
  onNewBrief,
  onCloseMobile,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onViewResponse,
}: HistorySidebarProps) {
  const reducedMotion = useReducedMotion()
  const [rendered, setRendered] = useState(open)
  if (open && !rendered) {
    setRendered(true)
  }

  const asideRef = useRef<HTMLElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const springRef = useRef<{ open: Spring; out: number; closing: boolean }>({
    open: { x: open ? 1 : 0, v: 0 },
    out: open ? 1 : 0,
    closing: !open,
  })

  useEffect(() => {
    if (!rendered) return

    const springState = springRef.current
    const goal = open ? 1 : 0
    springState.closing = !open

    const aside = asideRef.current
    const frame = frameRef.current
    const shell = shellRef.current
    const content = contentRef.current
    const backdrop = backdropRef.current

    if (reducedMotion) {
      springState.open = { x: goal, v: 0 }
      springState.out = goal
      if (aside) aside.style.width = window.innerWidth >= 1024 && open ? '312px' : ''
      if (shell) {
        shell.style.left = '0px'
        shell.style.top = '0px'
        shell.style.width = '288px'
        shell.style.height = '100%'
        shell.style.borderRadius = '26px'
        shell.style.opacity = String(goal)
      }
      if (content) {
        content.style.clipPath = ''
        content.style.opacity = String(goal)
      }
      if (backdrop) backdrop.style.opacity = String(goal)
      if (!open) {
        const t = window.setTimeout(() => setRendered(false), 140)
        return () => window.clearTimeout(t)
      }
      return
    }

    let rafId = 0
    let last = performance.now()
    const targetW = 288
    const targetRadius = 26
    const startHx = 14
    const startHy = 66
    const startCx = -8

    const paint = (dt: number) => {
      const spring = goal
        ? {
            omega: (2 * Math.PI) / Math.max(MENU.open, 0.05),
            zeta: 1 - clamp(MENU.openBounce, 0, 0.95),
          }
        : {
            omega: (2 * Math.PI) / Math.max(MENU.close, 0.05),
            zeta: 1 - clamp(MENU.closeBounce, 0, 0.95),
          }

      const moving = stepSpring(springState.open, goal, spring, dt)
      const p = springState.open.x

      // Asymmetric Menu growth from engine.ts: horizontal pour leads (1 - (1-p)^lead), vertical follows (p^follow)
      const px = p >= 1 ? p : 1 - Math.pow(1 - Math.max(p, 0), MENU.lead)
      const py = p >= 1 ? p : Math.pow(Math.max(p, 0), MENU.follow)

      const containerH = frame ? frame.clientHeight || window.innerHeight - 24 : window.innerHeight - 24
      const endHx = targetW / 2
      const endHy = containerH / 2
      const hx = Math.max(lerp(startHx, endHx, px), 2)
      const hy = Math.max(lerp(startHy, endHy, py), 2)
      const cx = lerp(startCx, endHx, px)
      const cy = containerH / 2

      // Menu corner radius curve: keeps rounded pill shape early, settles to 26px card corners by roundUntil
      const half = Math.min(hx, hy)
      const far = clamp(p)
      const own = lerp(Math.min(startHx, startHy), Math.min(targetRadius, half), far)
      const round = Math.min(half, Math.max(own, 2 * MENU.round * half))
      const r = Math.min(
        half,
        lerp(own, round, 1 - smooth(MENU.roundFrom, Math.max(MENU.roundUntil, MENU.roundFrom + 0.01), far)),
      )

      // Menu content fade cadence: appears between 0.4..0.9 on open, fades in closeFade (0.12s) ahead of close
      const follows = !moving ? goal : smooth(MENU.contentFrom, Math.max(MENU.contentTo, MENU.contentFrom + 0.01), far)
      springState.out =
        moving && !goal
          ? Math.min(follows, Math.max(0, springState.out - dt / Math.max(MENU.closeFade, 0.01)))
          : follows

      const boxLeft = cx - hx
      const boxTop = cy - hy
      const boxW = hx * 2
      const boxH = hy * 2

      if (aside) {
        if (window.innerWidth >= 1024) {
          aside.style.width = moving ? `${Math.round(clamp(px) * 312)}px` : open ? '312px' : '0px'
        } else {
          aside.style.width = ''
        }
      }

      if (shell) {
        if (!moving && open) {
          shell.style.left = '0px'
          shell.style.top = '0px'
          shell.style.width = `${targetW}px`
          shell.style.height = '100%'
          shell.style.borderRadius = `${targetRadius}px`
          shell.style.opacity = '1'
        } else {
          shell.style.left = `${boxLeft.toFixed(1)}px`
          shell.style.top = `${boxTop.toFixed(1)}px`
          shell.style.width = `${boxW.toFixed(1)}px`
          shell.style.height = `${boxH.toFixed(1)}px`
          shell.style.borderRadius = `${r.toFixed(1)}px`
          shell.style.opacity = String(smooth(0, 0.06, clamp(p, 0, 1)))
        }
      }

      if (content) {
        content.style.opacity = springState.out.toFixed(3)
        if (!moving && open) {
          content.style.clipPath = ''
        } else {
          const insetT = Math.max(0, boxTop)
          const insetR = Math.max(0, targetW - (cx + hx))
          const insetB = Math.max(0, containerH - (cy + hy))
          const insetL = Math.max(0, boxLeft)
          content.style.clipPath = `inset(${insetT.toFixed(1)}px ${insetR.toFixed(1)}px ${insetB.toFixed(1)}px ${insetL.toFixed(1)}px round ${r.toFixed(1)}px)`
        }
      }

      if (backdrop) {
        backdrop.style.opacity = clamp(p).toFixed(3)
      }

      if (moving || Math.abs(springState.out - goal) > 0.01) {
        rafId = requestAnimationFrame((now) => {
          const nextDt = Math.min((now - last) / 1000, 1 / 20)
          last = now
          paint(nextDt)
        })
      } else if (!open) {
        setRendered(false)
      }
    }

    paint(1 / 60)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [open, rendered, reducedMotion])
  const [renameDialog] = useState(() => createDialogController())
  const [confirmDelete] = useState(() => createConfirm())
  const [targetProject, setTargetProject] = useState<BriefProject | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [activeRowMenuId, setActiveRowMenuId] = useState<string | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  const searchLayers: GlassSearchLayer[] = useMemo(
    () => [
      {
        value: 'briefs',
        label: 'Briefs',
        icon: <HugeiconsIcon icon={File01Icon} />,
        items: projects.map((p) => ({
          value: p.id,
          label: p.title,
          description: `${p.clientName} · Round ${p.iteration}/2`,
          keywords: [p.clientName, p.originalText.slice(0, 40)],
        })),
      },
      {
        value: 'clients',
        label: 'Clients',
        icon: <HugeiconsIcon icon={UserIcon} />,
        items: projects.map((p) => ({
          value: p.id,
          label: p.clientName,
          description: p.title,
        })),
      },
    ],
    [projects],
  )

  const openRename = (project: BriefProject) => {
    setTargetProject(project)
    setDraftTitle(project.title)
    renameDialog.open()
  }

  const askDelete = async (project: BriefProject) => {
    setTargetProject(project)
    const ok = await confirmDelete()
    if (ok) {
      onDeleteProject(project.id)
    }
  }

  return (
    <>
      {/* Left-edge peeking capsule trigger — visibly swells directly into the Menu panel */}
      <AnimatePresence initial={false}>
        {!open && !rendered && (
          <motion.button
            key="sidebar-edge-handle"
            type="button"
            aria-label="Open brief history panel"
            title="Open Brief History"
            onClick={onOpenSidebar}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -42 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: -37 }}
            whileHover={reducedMotion ? undefined : { x: -32 }}
            whileTap={reducedMotion ? undefined : { x: -30, scaleY: 0.96 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="fixed top-1/2 left-0 z-30 flex h-[132px] w-[44px] -translate-y-1/2 cursor-pointer items-center justify-end rounded-full border border-black/[0.08] bg-white/54 pr-1 shadow-[0_12px_32px_rgba(0,0,0,0.08)] backdrop-blur-[11px] backdrop-saturate-150 outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] dark:border-white/[0.21] dark:bg-[#0a0c0f]/46 dark:shadow-[0_14px_38px_rgba(0,0,0,0.3)]"
          >
            <span aria-hidden className="h-9 w-[2.5px] rounded-full bg-neutral-400/70 dark:bg-white/40" />
          </motion.button>
        )}
      </AnimatePresence>

      {rendered && (
        <>
          <div
            ref={backdropRef}
            onClick={onCloseMobile}
            style={{ opacity: open ? 1 : 0 }}
            className="fixed inset-0 z-[25] bg-black/20 lg:hidden dark:bg-black/55"
          />
          <aside
            ref={asideRef}
            aria-label="Brief conversation history"
            className="pointer-events-none fixed inset-y-0 left-0 z-30 h-dvh shrink-0 overflow-visible lg:sticky lg:top-0 lg:z-20"
          >
            <div className="h-dvh w-[312px] p-3">
              <div
                ref={frameRef}
                style={{ height: 'calc(100dvh - 1.5rem)' }}
                className="relative w-[288px]"
              >
                {/* Layer 1: Pure color-infused glossy shell animated by Liquid Glass MENU spring */}
                <div
                  ref={shellRef}
                  aria-hidden
                  className="lg3d-stage pointer-events-auto absolute overflow-hidden"
                />

                {/* Layer 2: Stationary 1:1 content clipped seamlessly to the growing shell */}
                <div
                  ref={contentRef}
                  style={{ pointerEvents: open ? 'auto' : 'none' }}
                  className="relative flex h-full w-[288px] flex-col p-3.5 pt-16 pb-4 sm:pt-20 lg:pt-4"
                >
                  <div className="flex min-h-0 flex-1 flex-col">
                <div className="mb-3 flex shrink-0 items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                    <HugeiconsIcon icon={Folder01Icon} className="size-3.5" />
                    <span>Brief History</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-neutral-400 dark:text-neutral-500">
                    {projects.length}
                  </span>
                </div>

                {/* Liquid Glass Search with soft, clean shadow */}
                <div className="mb-3 shrink-0">
                  <GlassSearch
                    label="Search briefs"
                    placeholder="Search briefs or clients"
                    layers={searchLayers}
                    limit={8}
                    tint={0.6}
                    optics={{ shadow: 0.18, shadowSoftness: 1.2, shadowOffset: 0.25 }}
                    className="w-full"
                    onAction={(item) => onSelectProject(item.value)}
                  />
                </div>

                {/* History List */}
                <div className="no-scrollbar min-h-0 flex-1 space-y-1.5 overflow-x-hidden overflow-y-auto">
                  {projects.map((p) => {
                    const active = p.id === activeId
                    const unresolvedCount = p.todoItems.filter((t) => !t.done).length
                    return (
                      <div
                        key={p.id}
                        className={`group relative flex items-start gap-2 rounded-2xl border p-3 transition-colors duration-150 ${
                          active
                            ? 'border-black/[0.08] bg-black/[0.06] dark:border-white/[0.12] dark:bg-white/[0.08]'
                            : 'border-transparent bg-transparent hover:border-black/[0.06] hover:bg-black/[0.04] dark:hover:border-white/[0.1] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProject(p.id)}
                          className="min-w-0 flex-1 cursor-pointer text-left outline-none"
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`size-1.5 shrink-0 rounded-full ${
                                p.stage === 'composer'
                                  ? 'bg-neutral-300 dark:bg-neutral-600'
                                  : p.iteration === 2 || unresolvedCount === 0
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-500'
                              }`}
                            />
                            <p className="truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
                              {p.title}
                            </p>
                          </div>
                          <p className="mt-0.5 truncate pl-3 text-[11px] text-neutral-500 dark:text-neutral-400">
                            {p.clientName}
                          </p>
                          <div className="mt-2 flex items-center justify-between pl-3 font-mono text-[10px] tabular-nums text-neutral-400 dark:text-neutral-500">
                            <span>{formatWhen(p.updatedAt)}</span>
                            <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                              {p.stage === 'composer' ? 'Draft' : `${p.iteration}/2`}
                            </span>
                          </div>
                        </button>

                        {/* Mount WebGL GlassMenu only when hovered/focused/open so drawer opens with 0 list-row canvas lag */}
                        <div
                          className="shrink-0"
                          onMouseEnter={() => setActiveRowMenuId(p.id)}
                          onFocus={() => setActiveRowMenuId(p.id)}
                        >
                          {activeRowMenuId === p.id || openMenuId === p.id ? (
                            <GlassMenu
                              key={`${p.id}-${theme}`}
                              tempo="quick"
                              open={openMenuId === p.id}
                              onOpenChange={(nextOpen) => setOpenMenuId(nextOpen ? p.id : null)}
                            >
                              <GlassButtonGroup
                                size="sm"
                                material="tinted"
                                className={
                                  theme === 'dark'
                                    ? 'bg-[#1a1d24] text-neutral-400 hover:bg-[#272c36] hover:text-white'
                                    : 'bg-white/90 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900'
                                }
                              >
                                <GlassMenuTrigger asChild>
                                  <GlassButtonGroupItem
                                    aria-label={`Actions for ${p.title}`}
                                    className="size-8 px-0"
                                  >
                                    <HugeiconsIcon icon={EllipsisIcon} />
                                  </GlassButtonGroupItem>
                                </GlassMenuTrigger>
                              </GlassButtonGroup>
                              <GlassMenuContent align="end">
                                {hasPendingAnswers(p) && onViewResponse && (
                                  <GlassMenuItem onSelect={() => onViewResponse(p)}>
                                    <HugeiconsIcon icon={Message02Icon} />
                                    View Response
                                  </GlassMenuItem>
                                )}
                                <GlassMenuItem onSelect={() => openRename(p)}>
                                  <HugeiconsIcon icon={PencilIcon} />
                                  Rename
                                </GlassMenuItem>
                                <GlassMenuItem onSelect={() => onDuplicateProject(p.id)}>
                                  <HugeiconsIcon icon={Copy01Icon} />
                                  Duplicate
                                </GlassMenuItem>
                                <GlassMenuSeparator />
                                <GlassMenuItem
                                  destructive
                                  disabled={projects.length <= 1}
                                  onSelect={() => void askDelete(p)}
                                >
                                  <HugeiconsIcon icon={Delete02Icon} />
                                  Delete
                                </GlassMenuItem>
                              </GlassMenuContent>
                            </GlassMenu>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Actions for ${p.title}`}
                              onClick={() => {
                                setActiveRowMenuId(p.id)
                                setOpenMenuId(p.id)
                              }}
                              className="grid size-8 cursor-pointer place-items-center rounded-full border border-black/[0.06] bg-white/90 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:border-white/[0.08] dark:bg-[#1a1d24] dark:text-neutral-400 dark:hover:bg-[#272c36] dark:hover:text-white"
                            >
                              <HugeiconsIcon icon={EllipsisIcon} className="size-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="mt-3 shrink-0 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                  <GlassButton
                    size="md"
                    material="tinted"
                    className="w-full bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                    icon={<HugeiconsIcon icon={Add01Icon} />}
                    iconPosition="start"
                    onClick={onNewBrief}
                  >
                    New Client Brief
                  </GlassButton>
                </div>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* Rename Project Dialog */}
      <GlassDialog controller={renameDialog}>
        <GlassDialogContent>
          <GlassDialogTitle>Rename Brief</GlassDialogTitle>
          <GlassDialogDescription>
            Update the conversation title shown in your left history panel.
          </GlassDialogDescription>
          <form
            method="dialog"
            className="flex flex-col gap-4"
            onSubmit={() => {
              if (targetProject && draftTitle.trim()) {
                onRenameProject(targetProject.id, draftTitle.trim())
              }
            }}
          >
            <input
              name="title"
              aria-label="Project title"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              required
              autoComplete="off"
              className="-mx-2 h-12 rounded-full bg-current/8 px-5 text-sm outline-none placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
            />
            <GlassDialogFooter>
              <GlassDialogClose>Cancel</GlassDialogClose>
              <GlassDialogClose type="submit" variant="solid">
                Save
              </GlassDialogClose>
            </GlassDialogFooter>
          </form>
        </GlassDialogContent>
      </GlassDialog>

      {/* Delete Project Alert Dialog */}
      <GlassDialog alert controller={confirmDelete.controller}>
        <GlassDialogContent>
          <GlassDialogTitle>Delete this brief?</GlassDialogTitle>
          <GlassDialogDescription>
            “{targetProject?.title}” and its follow-up history will be removed from this workspace.
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose variant="destructive" value="confirm">
              Delete
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </>
  )
}
