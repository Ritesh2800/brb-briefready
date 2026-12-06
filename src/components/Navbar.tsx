import { HugeiconsIcon } from '@hugeicons/react'
import { Add01Icon, ArrowRight02Icon, SidebarLeftIcon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import {
  followGlass,
  GLASS_REVEAL,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassReveal,
} from '@/components/liquid-glass'
import type { FreelancerProfile } from '@/types/brief'

export type NavRoute = 'workspace' | 'history' | 'form-preview' | 'profile'

interface NavbarProps {
  isAuthenticated: boolean
  scrolled: boolean
  activeRoute: NavRoute
  sidebarOpen: boolean
  profile: FreelancerProfile
  activeProjectTitle?: string
  activeIteration?: number
  onNavigate: (route: NavRoute) => void
  onToggleSidebar: () => void
  onNewBrief: () => void
  onSignOut: () => void
}

const MENU_ITEMS: { id: NavRoute; num: string; label: string; hint: string }[] = [
  { id: 'workspace', num: '01', label: 'Brief Workspace', hint: 'Intake, split audit & editable draft' },
  { id: 'history', num: '02', label: 'Project History', hint: 'Reopen saved client conversations' },
  { id: 'form-preview', num: '03', label: 'Client Form Preview', hint: 'Inspect the tailored shareable form' },
  { id: 'profile', num: '04', label: 'Freelancer Profile', hint: 'Your services, client focus & tone' },
]

export function Navbar({
  isAuthenticated,
  scrolled,
  activeRoute,
  sidebarOpen,
  profile,
  activeProjectTitle,
  activeIteration,
  onNavigate,
  onToggleSidebar,
  onNewBrief,
  onSignOut,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const navClusterRef = useRef<HTMLDivElement>(null)
  const prevScrolled = useRef(scrolled)

  // Inform the WebGL2 glass engine whenever scroll morphs the brand pill width
  useEffect(() => {
    if (prevScrolled.current !== scrolled) {
      prevScrolled.current = scrolled
      if (navClusterRef.current) {
        followGlass(navClusterRef.current)
      }
    }
  }, [scrolled])

  // Close drawer on Escape
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const handleSelectRoute = (route: NavRoute) => {
    setMenuOpen(false)
    onNavigate(route)
  }

  return (
    <>
      <header
        role="banner"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-center px-4 pt-3"
      >
        <div
          ref={navClusterRef}
          className="pointer-events-auto flex items-center justify-center gap-2.5"
        >
          {/* Left Pill: BriefReady -> brb scroll morph using GlassReveal + followGlass */}
          <GlassButtonGroup
            aria-label="Brand"
            size="md"
            material="tinted"
            className="bg-white/95 text-neutral-950"
          >
            <GlassButtonGroupItem
              aria-label="BriefReady Home"
              onClick={() => handleSelectRoute('workspace')}
              className={`transition-[padding] ${GLASS_REVEAL} px-3.5`}
            >
              <span className="inline-flex items-center gap-2 font-semibold tracking-[-0.02em]">
                <span
                  aria-hidden
                  className="inline-grid size-5 shrink-0 place-items-center rounded-full bg-neutral-950 text-[10px] font-bold text-white"
                >
                  b
                </span>
                <GlassReveal word="BriefReady" shown={!scrolled}>
                  <span className="font-mono text-[13px] font-semibold tracking-tight">brb</span>
                </GlassReveal>
              </span>
            </GlassButtonGroupItem>
          </GlassButtonGroup>

          {/* Right Action Pill Group (>= 8px apart so glass lenses stay distinct) */}
          <GlassButtonGroup
            aria-label="Navigation controls"
            size="md"
            material="tinted"
            className="bg-white/95 text-neutral-950"
          >
            {isAuthenticated && (
              <>
                <GlassButtonGroupItem
                  reveal={sidebarOpen ? 'Hide list' : 'History'}
                  aria-label="Toggle chat history sidebar"
                  aria-pressed={sidebarOpen}
                  onClick={onToggleSidebar}
                >
                  <HugeiconsIcon icon={SidebarLeftIcon} />
                </GlassButtonGroupItem>

                <GlassButtonGroupItem
                  reveal="New brief"
                  aria-label="Start new brief"
                  onClick={() => {
                    setMenuOpen(false)
                    onNewBrief()
                  }}
                >
                  <HugeiconsIcon icon={Add01Icon} />
                </GlassButtonGroupItem>

                <GlassButtonGroupSeparator />
              </>
            )}

            {/* Adam Perlis-style 2-line hamburger pill (56x40) morphing into X */}
            <GlassButtonGroupItem
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="w-11 px-0"
            >
              <span aria-hidden className="relative flex size-5 flex-col items-center justify-center">
                <span
                  className={`block h-[1.5px] w-4 rounded-full bg-neutral-900 transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${
                    menuOpen ? 'translate-y-[0.75px] rotate-45' : '-translate-y-[2.75px]'
                  }`}
                />
                <span
                  className={`block h-[1.5px] w-4 rounded-full bg-neutral-900 transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${
                    menuOpen ? '-translate-y-[0.75px] -rotate-45' : 'translate-y-[2.75px]'
                  }`}
                />
              </span>
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>
      </header>

      {/* Adam Perlis-inspired floating inset card drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            key="menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-40 bg-neutral-950/12 backdrop-blur-[3px]"
            onClick={() => setMenuOpen(false)}
          >
            <motion.nav
              aria-label="Main menu"
              initial={{ opacity: 0, scale: 0.96, y: -14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -10 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
              style={{ transformOrigin: 'top center' }}
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-3 z-40 flex flex-col justify-between overflow-y-auto rounded-[28px] bg-white px-6 pt-24 pb-8 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.28)] ring-1 ring-black/[0.06] sm:inset-5 sm:px-12"
            >
              <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center">
                <p className="mb-6 font-mono text-xs tracking-wider text-neutral-400 uppercase">
                  {isAuthenticated
                    ? `${profile.studioName || profile.name} · ${profile.discipline}`
                    : 'BriefReady · Freelancer Intake Studio'}
                </p>

                {isAuthenticated ? (
                  <ul className="flex flex-col divide-y divide-black/[0.05]">
                    {MENU_ITEMS.map((item, idx) => {
                      const active = activeRoute === item.id
                      return (
                        <motion.li
                          key={item.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.04 + idx * 0.035, duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectRoute(item.id)}
                            className={`group flex w-full cursor-pointer items-center justify-between py-4 text-left transition-transform duration-150 active:scale-[0.99] ${
                              active ? 'text-neutral-950' : 'text-neutral-400 hover:text-neutral-900'
                            }`}
                          >
                            <div className="flex items-baseline gap-4 sm:gap-6">
                              <span className="font-mono text-xs tabular-nums text-neutral-400">
                                {item.num}
                              </span>
                              <div>
                                <span className="block text-2xl font-medium tracking-[-0.025em] sm:text-[28px]">
                                  {item.label}
                                </span>
                                <span className="mt-0.5 block text-xs text-neutral-500">
                                  {item.hint}
                                </span>
                              </div>
                            </div>
                            <HugeiconsIcon
                              icon={ArrowRight02Icon}
                              className={`size-5 transition-transform duration-200 group-hover:translate-x-1 ${
                                active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                              }`}
                            />
                          </button>
                        </motion.li>
                      )
                    })}

                    <motion.li
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.19, duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false)
                          onSignOut()
                        }}
                        className="group flex w-full cursor-pointer items-center justify-between py-4 text-left text-neutral-400 transition-colors hover:text-rose-600"
                      >
                        <div className="flex items-baseline gap-4 sm:gap-6">
                          <span className="font-mono text-xs tabular-nums text-neutral-400">05</span>
                          <div>
                            <span className="block text-2xl font-medium tracking-[-0.025em] sm:text-[28px]">
                              Sign out
                            </span>
                            <span className="mt-0.5 block text-xs text-neutral-500">
                              Return to login & onboarding flow
                            </span>
                          </div>
                        </div>
                      </button>
                    </motion.li>
                  </ul>
                ) : (
                  <div className="rounded-3xl border border-black/[0.06] bg-neutral-50/70 p-8">
                    <p className="text-2xl font-medium tracking-tight text-neutral-950">
                      Sign in or complete onboarding first
                    </p>
                    <p className="mt-2 text-sm text-neutral-600">
                      Tell BriefReady about your freelance services and typical clients so every review and draft question matches your workflow.
                    </p>
                  </div>
                )}
              </div>

              <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-5 text-xs text-neutral-500">
                <span>
                  {activeProjectTitle
                    ? `Active: ${activeProjectTitle} · Iteration ${activeIteration ?? 0}/2`
                    : 'No integrations required · Frontend prototype'}
                </span>
                <span className="font-mono">Press Esc to close</span>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
