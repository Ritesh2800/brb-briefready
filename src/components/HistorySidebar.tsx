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

import { GlassButton } from '@/components/liquid-glass'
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
import type { BriefProject } from '@/types/brief'

interface HistorySidebarProps {
  open: boolean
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
            {/* Mobile / Tablet backdrop (< 1024px) */}
            <motion.div
              key="sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-30 bg-black/15 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              key="sidebar-panel"
              aria-label="Brief conversation history"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 296, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
              className="fixed inset-y-0 left-0 z-40 h-dvh shrink-0 overflow-hidden border-r border-black/[0.06] bg-[#FAFAFB] shadow-[20px_0_50px_-15px_rgba(0,0,0,0.18)] lg:sticky lg:top-0 lg:z-20 lg:shadow-none"
            >
              <div className="flex h-full w-[296px] flex-col px-3.5 pt-20 pb-4">
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                  <HugeiconsIcon icon={Folder01Icon} className="size-3.5" />
                  <span>Brief History</span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-neutral-400">
                  {projects.length}
                </span>
              </div>

              {/* Liquid Glass Multi-layer Search */}
              <div className="mb-3">
                <GlassSearch
                  label="Search briefs"
                  placeholder="Search briefs or clients"
                  layers={searchLayers}
                  limit={8}
                  className="w-full"
                  onAction={(item) => onSelectProject(item.value)}
                />
              </div>

              {/* History List */}
              <div className="panel-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {projects.map((p) => {
                  const active = p.id === activeId
                  const unresolvedCount = p.todoItems.filter((t) => !t.done).length
                  return (
                    <div
                      key={p.id}
                      className={`group relative flex items-start gap-2 rounded-2xl border p-3 transition-colors duration-150 ${
                        active
                          ? 'border-black/[0.1] bg-white shadow-[0_6px_18px_-10px_rgba(0,0,0,0.12)]'
                          : 'border-transparent bg-transparent hover:border-black/[0.05] hover:bg-white/70'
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
                                ? 'bg-neutral-300'
                                : p.iteration === 2 || unresolvedCount === 0
                                  ? 'bg-emerald-500'
                                  : 'bg-amber-500'
                            }`}
                          />
                          <p className="truncate text-[13px] font-medium text-neutral-900">
                            {p.title}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate pl-3 text-[11px] text-neutral-500">
                          {p.clientName}
                        </p>
                        <div className="mt-2 flex items-center justify-between pl-3 font-mono text-[10px] tabular-nums text-neutral-400">
                          <span>{formatWhen(p.updatedAt)}</span>
                          <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-neutral-600">
                            {p.stage === 'composer' ? 'Draft' : `${p.iteration}/2`}
                          </span>
                        </div>
                      </button>

                      <div className="shrink-0 opacity-60 transition-opacity group-hover:opacity-100">
                        <GlassMenu>
                          <GlassMenuTrigger
                            aria-label={`Actions for ${p.title}`}
                            className="size-8 px-0"
                          >
                            <HugeiconsIcon icon={EllipsisIcon} />
                          </GlassMenuTrigger>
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

              <div className="mt-3 border-t border-black/[0.06] pt-3">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="w-full bg-neutral-950 text-white"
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
