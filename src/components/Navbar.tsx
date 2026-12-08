import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  ArrowRight02Icon,
  Cancel01Icon,
  Moon02Icon,
  SidebarLeftIcon,
  Sun03Icon,
} from '@hugeicons/core-free-icons'
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'

import { ClarifiBrand } from '@/components/ClarifiLogo'
import {
  followGlass,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/liquid-glass'
import {
  GlassPopupContext,
  GlassPopupSurface,
  useGlassPopup,
} from '@/components/liquid-glass/glass-popup'
import { sweepToggleTheme, type ThemeMode } from '@/lib/themeSweep'

export type NavRoute = 'workspace' | 'history' | 'form-preview' | 'profile'

interface NavbarProps {
  isAuthenticated: boolean
  theme: ThemeMode
  activeRoute: NavRoute
  sidebarOpen: boolean
  tutorialActive?: boolean
  onChangeTheme: (next: ThemeMode) => void
  onNavigate: (route: NavRoute) => void
  onToggleSidebar: () => void
  onNewBrief: () => void
  onReplayTutorial?: () => void
  /** Signed-out landing page: opens the sign-up / log-in dialog. */
  onOpenAuth?: (mode: 'signup' | 'login') => void
  /** Signed-out landing page: clears the demo chat. */
  onNewChat?: () => void
  onSignOut: () => void
}

const MENU_ITEMS: { id: NavRoute; label: string; hint: string }[] = [
  { id: 'workspace', label: 'Brief Workspace', hint: 'Intake, board audit & editable draft' },
  { id: 'history', label: 'Project History', hint: 'Reopen saved client conversations' },
  { id: 'form-preview', label: 'Client Form Preview', hint: 'Inspect the tailored shareable form' },
  { id: 'profile', label: 'Freelancer Profile', hint: 'Your services, client focus & tone' },
]

export function Navbar({
  isAuthenticated,
  theme,
  activeRoute,
  sidebarOpen,
  tutorialActive = false,
  onChangeTheme,
  onNavigate,
  onToggleSidebar,
  onNewBrief,
  onReplayTutorial,
  onOpenAuth,
  onNewChat,
  onSignOut,
}: NavbarProps) {
  // Play a cheerful expression whenever scrolling toggles into or out of the hexagon state
  // Select-style gooey stretch animation (liquid neck stretch -> snap -> jolt, and smooth retract on close)
  const menuPopup = useGlassPopup({ opening: 'stretch', liveReflection: true })
  const [menuOpen, setMenuOpen] = useState(false)
  const [hexExprTick, setHexExprTick] = useState(0)
  const [scrolled, setScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 36 : false,
  )

  const scrolledRef = useRef(scrolled)

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 36
      if (next === scrolledRef.current) return
      scrolledRef.current = next
      setScrolled(next)
      setHexExprTick((k) => k + 1)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const [compactNav, setCompactNav] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  )
  const navClusterRef = useRef<HTMLDivElement>(null)
  const [menuGroupEl, setMenuGroupEl] = useState<HTMLDivElement | null>(null)
  const setClusterRef = useCallback((el: HTMLDivElement | null) => {
    navClusterRef.current = el
  }, [])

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

  const handleSelectRoute = (route: NavRoute) => {
    setMenuOpen(false)
    onNavigate(route)
  }

  const navTint = theme === 'dark' ? 0.5 : 0.42

  return (
    <header
      role="banner"
      // Logo in the middle, controls on the right. The side columns share the leftover width, so
      // on a narrow screen a wide control pill nudges the logo left instead of covering it.
      className="pointer-events-none fixed inset-x-0 top-0 z-40 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 pt-2.5 sm:px-4 sm:pt-3"
    >
      <div aria-hidden />

      {/* Pill-free Clarifi logo: full enlarged wordmark at top -> bouncy expressive Hexagon on scroll */}
      <div className="pointer-events-auto flex justify-center">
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
      </div>

      <div ref={setClusterRef} className="pointer-events-auto flex min-w-0 justify-end">
        {/* Right Action Pill Group wrapped in Select-style gooey stretch Liquid Glass Popover */}
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <GlassPopupContext.Provider value={menuPopup}>
            <div ref={setMenuGroupEl} className="inline-flex">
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

                {!isAuthenticated && onNewChat && (
                  <>
                    <GlassButtonGroupItem
                      reveal={compactNav ? undefined : 'New chat'}
                      aria-label="Start a new chat"
                      onClick={() => {
                        setMenuOpen(false)
                        onNewChat()
                      }}
                    >
                      <HugeiconsIcon icon={Add01Icon} />
                    </GlassButtonGroupItem>

                    <GlassButtonGroupSeparator />
                  </>
                )}

                {/* 2-line hamburger trigger opening with Select gooey stretch & snap animation (no dropdown arrow) */}
                <PopoverTrigger
                  render={
                    <GlassButtonGroupItem
                      aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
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
                  }
                />

                {!isAuthenticated && onOpenAuth && (
                  <>
                    <GlassButtonGroupSeparator />
                    {/* On a phone "Log in" lives in the menu, so the pill leaves room for the centred logo. */}
                    {!compactNav && (
                      <GlassButtonGroupItem onClick={() => onOpenAuth('login')} className="font-medium">
                        Log in
                      </GlassButtonGroupItem>
                    )}
                    <GlassButtonGroupItem
                      onClick={() => onOpenAuth('signup')}
                      className="bg-neutral-950 font-medium text-white"
                    >
                      Sign up
                    </GlassButtonGroupItem>
                  </>
                )}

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

            {/* Gooey Select-style Liquid Glass Menu Popover aligned cleanly vertically with the navbar pill */}
            <PopoverContent
              data-glass-popup=""
              data-glass-skip=""
              aria-label="Main menu"
              anchor={menuGroupEl}
              side="bottom"
              align="end"
              sideOffset={12}
              collisionPadding={16}
              className="group/glass z-50 w-[min(23.5rem,calc(100vw-2rem))] rounded-[26px] p-4 text-neutral-950 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-950 dark:text-white"
            >
              <GlassPopupSurface popup={menuPopup} />
              <GlassPopupContext.Provider value={null}>
                <div data-glass-list="" className="no-scrollbar flex max-h-[calc(100dvh-6rem)] flex-col gap-2 overflow-y-auto">
                  <div className="flex items-center justify-end px-1">
                    <button
                      type="button"
                      data-glass-pick=""
                      aria-label="Close navigation menu"
                      onClick={() => setMenuOpen(false)}
                      className="cursor-pointer rounded-full p-1.5 opacity-60 transition-opacity hover:bg-current/10 hover:opacity-100"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
                    </button>
                  </div>

                  {isAuthenticated ? (
                    <nav aria-label="Primary navigation" className="flex flex-col gap-0.5">
                      {MENU_ITEMS.map((item, idx) => {
                        const active = activeRoute === item.id
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-glass-item=""
                            style={{ '--glass-i': idx } as CSSProperties}
                            onClick={() => handleSelectRoute(item.id)}
                            className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors duration-150 hover:bg-current/[0.07] active:scale-[0.99] ${
                              active ? 'bg-current/[0.08]' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate text-[15px] font-medium tracking-tight">
                                {item.label}
                              </span>
                              <span className="block truncate text-[11px] opacity-55">
                                {item.hint}
                              </span>
                            </div>
                            <HugeiconsIcon
                              icon={ArrowRight02Icon}
                              className={`size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                                active ? 'opacity-90' : 'opacity-0 group-hover:opacity-75'
                              }`}
                            />
                          </button>
                        )
                      })}

                      <div className="my-1 border-t border-current/10" />

                      <button
                        type="button"
                        data-glass-item=""
                        style={{ '--glass-i': MENU_ITEMS.length } as CSSProperties}
                        onClick={() => {
                          setMenuOpen(false)
                          onSignOut()
                        }}
                        className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left text-rose-600 transition-colors duration-150 hover:bg-rose-500/12 active:scale-[0.99] dark:text-rose-400"
                      >
                        <div className="min-w-0">
                          <span className="block truncate text-[15px] font-medium tracking-tight">
                            Sign out
                          </span>
                          <span className="block truncate text-[11px] opacity-75">
                            Return to login & onboarding flow
                          </span>
                        </div>
                      </button>
                    </nav>
                  ) : onOpenAuth ? (
                    <div className="flex flex-col gap-2 rounded-2xl bg-current/[0.06] px-3.5 py-3">
                      <p className="text-sm font-semibold">Make Clarifi yours</p>
                      <p className="text-xs leading-relaxed opacity-70">
                        Save every brief, share client forms, and get replies tuned to your services and tone.
                      </p>
                      <div className="mt-1 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false)
                            onOpenAuth('signup')
                          }}
                          className="cursor-pointer rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
                        >
                          Sign up
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false)
                            onOpenAuth('login')
                          }}
                          className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium hover:bg-current/10"
                        >
                          Log in
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-current/[0.06] px-3.5 py-3">
                      <p className="text-sm font-semibold">Sign in or complete onboarding first</p>
                      <p className="mt-1 text-xs leading-relaxed opacity-70">
                        Tell Clarifi about your freelance services and typical clients so every review and draft question matches your workflow.
                      </p>
                    </div>
                  )}

                  <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-current/10 px-1 pt-2.5 text-[11px]">
                    {isAuthenticated && onReplayTutorial ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false)
                          onReplayTutorial()
                        }}
                        className="cursor-pointer rounded-full border border-current/15 bg-current/[0.06] px-2.5 py-0.5 font-medium opacity-85 transition-opacity hover:opacity-100"
                      >
                        Replay guide tour
                      </button>
                    ) : (
                      <span />
                    )}
                    <span className="font-mono opacity-60">Esc to close</span>
                  </div>
                </div>
              </GlassPopupContext.Provider>
            </PopoverContent>
          </GlassPopupContext.Provider>
        </Popover>
      </div>
    </header>
  )
}
