import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  Copy01Icon,
  Delete02Icon,
  EllipsisIcon,
  File01Icon,
  Folder01Icon,
  PencilIcon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'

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
import type { ThemeMode } from '@/lib/themeSweep'
import type { BriefProject } from '@/types/brief'

interface HistorySidebarProps {
  open: boolean
  theme: ThemeMode
  projects: BriefProject[]
  activeId: string
  onSelectProject: (id: string) => void
  onNewBrief: () => void
  onCloseMobile: () => void
  onRenameProject: (id: string, nextTitle: string) => void
  onDuplicateProject: (id: string) => void
  onDeleteProject: (id: string) => void
}

export function HistorySidebar({
  open,
  theme,
  projects,
  activeId,
  onSelectProject,
  onNewBrief,
  onCloseMobile,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}: HistorySidebarProps) {
  const [renameDialog] = useState(() => createDialogController())
  const [confirmDelete] = useState(() => createConfirm())
  const [targetProject, setTargetProject] = useState<BriefProject | null>(null)
  const [draftTitle, setDraftTitle] = useState('')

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
      <AnimatePresence initial={false}>
        {open && (
          <>
            <motion.div
              key="sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-[25] bg-black/15 backdrop-blur-[2px] lg:hidden dark:bg-black/50"
            />
            <motion.aside
              key="sidebar-panel"
              aria-label="Brief conversation history"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 312, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
              className="fixed inset-y-0 left-0 z-30 h-dvh shrink-0 overflow-hidden p-3 lg:sticky lg:top-0 lg:z-20"
            >
              <div
                style={{ height: 'calc(100dvh - 1.5rem)' }}
                className="flex w-[288px] flex-col overflow-hidden rounded-[26px] border border-black/[0.07] bg-white/95 p-3.5 pt-16 pb-4 shadow-[0_8px_28px_-12px_rgba(0,0,0,0.08)] backdrop-blur-xl sm:pt-20 lg:pt-4 dark:border-white/[0.1] dark:bg-[#111317]/95 dark:shadow-[0_14px_38px_-14px_rgba(0,0,0,0.55)]"
              >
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
                    tint={0.85}
                    optics={{ shadow: 0.18, shadowSoftness: 1.2, shadowOffset: 0.25 }}
                    className="w-full"
                    onAction={(item) => onSelectProject(item.value)}
                  />
                </div>

                {/* History List */}
                <div className="panel-scroll min-h-0 flex-1 space-y-1.5 overflow-x-hidden overflow-y-auto pr-0.5">
                  {projects.map((p) => {
                    const active = p.id === activeId
                    const unresolvedCount = p.todoItems.filter((t) => !t.done).length
                    return (
                      <div
                        key={p.id}
                        className={`group relative flex items-start gap-2 rounded-2xl border p-3 transition-colors duration-150 ${
                          active
                            ? 'border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(10,10,12,0.03),0_4px_12px_-6px_rgba(10,10,12,0.06)] dark:border-white/14 dark:bg-white/[0.09] dark:shadow-none'
                            : 'border-transparent bg-transparent hover:border-black/[0.05] hover:bg-neutral-50/80 dark:hover:border-white/[0.08] dark:hover:bg-white/[0.05]'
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

                        {/* Tinted GlassButtonGroup keyed by theme prevents stale light-theme WebGL glass on 3-dot trigger */}
                        <div className="shrink-0">
                          <GlassMenu key={`${p.id}-${theme}`}>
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
            </motion.aside>
          </>
        )}
      </AnimatePresence>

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
