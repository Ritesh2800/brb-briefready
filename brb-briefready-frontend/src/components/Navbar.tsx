import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  ArrowRight02Icon,
  Moon02Icon,
  SidebarLeftIcon,
  Sun03Icon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { ClarifiBrand } from '@/components/ClarifiLogo'
import {
  followGlass,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/liquid-glass'
import { sweepToggleTheme, type ThemeMode } from '@/lib/themeSweep'
import type { FreelancerProfile } from '@/types/brief'

export type NavRoute = 'workspace' | 'history' | 'form-preview' | 'profile'

interface NavbarProps {
  isAuthenticated: boolean
  scrolled: boolean
  theme: ThemeMode
  activeRoute: NavRoute
  sidebarOpen: boolean
  profile: FreelancerProfile
  activeProjectTitle?: string
  activeIteration?: number
  tutorialActive?: boolean
  onChangeTheme: (next: ThemeMode) => void
  onNavigate: (route: NavRoute) => void
  onToggleSidebar: () => void
  onNewBrief: () => void
  onReplayTutorial?: () => void
  onSignOut: () => void
}

const MENU_ITEMS: { id: NavRoute; num: string; label: string; hint: string }[] = [
  { id: 'workspace', num: '01', label: 'Brief Workspace', hint: 'Intake, board audit & editable draft' },
  { id: 'history', num: '02', label: 'Project History', hint: 'Reopen saved client conversations' },
  { id: 'form-preview', num: '03', label: 'Client Form Preview', hint: 'Inspect the tailored shareable form' },
  { id: 'profile', num: '04', label: 'Freelancer Profile', hint: 'Your services, client focus & tone' },
]

export function Navbar({
  isAuthenticated,
  scrolled,
  theme,
  activeRoute,
  sidebarOpen,
  profile,
  activeProjectTitle,
  activeIteration,
  tutorialActive = false,
  onChangeTheme,
  onNavigate,
  onToggleSidebar,
  onNewBrief,
  onReplayTutorial,
  onSignOut,
}: NavbarProps) {
  // Play a cheerful expression whenever scrolling toggles into or out of the hexagon state
  const [menuOpen, setMenuOpen] = useState(false)
  const [hexExprTick, setHexExprTick] = useState(0)
  const [prevScrolled, setPrevScrolled] = useState(scrolled)
  if (prevScrolled !== scrolled) {
    setPrevScrolled(scrolled)
    setHexExprTick((k) => k + 1)
  }
  const [compactNav, setCompactNav] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  )
  const navClusterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setCompactNav(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Keep WebGL2 glass pills refracting smoothly as elements resize or shift
  useEffect(() => {
    if (navClusterRef.current) {
      followGlass(navClusterRef.current)
    }
  }, [isAuthenticated, scrolled])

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

  const navTint = theme === 'dark' ? 0.5 : 0.42

  return (
    <>
      <header
        role="banner"
        className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-center px-2 pt-2.5 sm:px-4 sm:pt-3"
      >
        <div
          ref={navClusterRef}
          className="pointer-events-auto flex max-w-full items-center justify-center gap-2.5 sm:gap-3.5"
        >
          {/* Pill-free Clarifi logo: full enlarged wordmark at top -> bouncy expressive Hexagon on scroll */}
          <ClarifiBrand
            scrolled={scrolled}
            expressionKey={hexExprTick}
            mascotDetached={tutorialActive}
            onClick={() => {
              setHexExprTick((k) => k + 1)
              if (scrolled) window.scrollTo({ top: 0, behavior: 'smooth' })
              handleSelectRoute('workspace')
            }}
          />

          {/* Right Action Pill Group: true see-through clear Liquid Glass */}
          <GlassButtonGroup
            aria-label="Navigation controls"
            size="md"
            material="clear"
            tint={navTint}
            className="text-neutral-950 dark:text-neutral-100"
          >
            {isAuthenticated && (
              <>
                <GlassButtonGroupItem
                  reveal={compactNav ? undefined : sidebarOpen ? 'Hide list' : 'History'}
                  aria-label="Toggle chat history sidebar"
                  aria-pressed={sidebarOpen}
                  onClick={onToggleSidebar}
                >
                  <HugeiconsIcon icon={SidebarLeftIcon} />
                </GlassButtonGroupItem>

                <GlassButtonGroupItem
                  reveal={compactNav ? undefined : 'New brief'}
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

            {/* Adam Perlis-style 2-line hamburger pill morphing into X */}
            <GlassButtonGroupItem
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="w-11 px-0"
            >
              <span aria-hidden className="relative flex size-5 flex-col items-center justify-center">
                <span
                  className={`block h-[1.5px] w-4 rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${
                    menuOpen ? 'translate-y-[0.75px] rotate-45' : '-translate-y-[2.75px]'
                  }`}
                />
                <span
                  className={`block h-[1.5px] w-4 rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] ${
                    menuOpen ? '-translate-y-[0.75px] -rotate-45' : 'translate-y-[2.75px]'
                  }`}
                />
              </span>
            </GlassButtonGroupItem>

            {isAuthenticated && (
              <>
                <GlassButtonGroupSeparator />

                {/* Dark Mode Toggle hidden on Login/Signup page; shown inside workspace */}
                <GlassButtonGroupItem
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  aria-pressed={theme === 'dark'}
                  onClick={(e) => {
                    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
                    sweepToggleTheme(next, e.currentTarget, onChangeTheme)
                  }}
                  className="px-0"
                >
                  <HugeiconsIcon icon={theme === 'dark' ? Sun03Icon : Moon02Icon} />
                </GlassButtonGroupItem>
              </>
            )}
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
            className="fixed inset-0 z-[35] bg-neutral-950/15 backdrop-blur-[3px] dark:bg-black/45"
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
              className="fixed inset-3 z-[35] flex flex-col justify-between overflow-y-auto rounded-[28px] bg-white px-6 pt-24 pb-8 text-neutral-950 shadow-[0_24px_70px_-24px_rgba(0,0,0,0.22)] ring-1 ring-black/[0.06] sm:inset-5 sm:px-12 dark:bg-[#0d0e10] dark:text-neutral-100 dark:ring-white/10"
            >
              <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center">
                <p className="mb-6 font-mono text-xs tracking-wider text-neutral-400 uppercase dark:text-neutral-500">
                  {isAuthenticated
                    ? `${profile.studioName || profile.name} · ${profile.discipline}`
                    : 'Clarifi · Freelancer Intake Studio'}
                </p>

                {isAuthenticated ? (
                  <ul className="flex flex-col divide-y divide-black/[0.05] dark:divide-white/[0.08]">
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
                              active
                                ? 'text-neutral-950 dark:text-white'
                                : 'text-neutral-400 hover:text-neutral-900 dark:text-neutral-500 dark:hover:text-neutral-100'
                            }`}
                          >
                            <div className="flex items-baseline gap-4 sm:gap-6">
                              <span className="font-mono text-xs tabular-nums text-neutral-400 dark:text-neutral-500">
                                {item.num}
                              </span>
                              <div>
                                <span className="block text-2xl font-medium tracking-[-0.025em] sm:text-[28px]">
                                  {item.label}
                                </span>
                                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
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
                        className="group flex w-full cursor-pointer items-center justify-between py-4 text-left text-neutral-400 transition-colors hover:text-rose-600 dark:text-neutral-500 dark:hover:text-rose-400"
                      >
                        <div className="flex items-baseline gap-4 sm:gap-6">
                          <span className="font-mono text-xs tabular-nums text-neutral-400 dark:text-neutral-500">
                            05
                          </span>
                          <div>
                            <span className="block text-2xl font-medium tracking-[-0.025em] sm:text-[28px]">
                              Sign out
                            </span>
                            <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
                              Return to login & onboarding flow
                            </span>
                          </div>
                        </div>
                      </button>
                    </motion.li>
                  </ul>
                ) : (
                  <div className="rounded-3xl border border-black/[0.06] bg-neutral-50/70 p-8 dark:border-white/10 dark:bg-white/[0.04]">
                    <p className="text-2xl font-medium tracking-tight text-neutral-950 dark:text-white">
                      Sign in or complete onboarding first
                    </p>
                    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                      Tell Clarifi about your freelance services and typical clients so every review and draft question matches your workflow.
                    </p>
                  </div>
                )}
              </div>

              <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-5 text-xs text-neutral-500 dark:border-white/10 dark:text-neutral-400">
                <span>
                  {activeProjectTitle
                    ? `Active: ${activeProjectTitle} · Iteration ${activeIteration ?? 0}/2`
                    : 'No integrations required · Frontend prototype'}
                </span>
                <div className="flex items-center gap-3">
                  {isAuthenticated && onReplayTutorial && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        onReplayTutorial()
                      }}
                      className="cursor-pointer rounded-full border border-black/[0.08] bg-neutral-100/80 px-3 py-1 font-medium text-neutral-700 transition-colors hover:bg-neutral-200/80 hover:text-neutral-950 dark:border-white/12 dark:bg-white/[0.08] dark:text-neutral-200 dark:hover:bg-white/[0.14]"
                    >
                      Replay guide tour
                    </button>
                  )}
                  <span className="font-mono">Press Esc to close</span>
                </div>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
