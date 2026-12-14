import { flushSync } from 'react-dom'

import { sweepFrom, sweepPage, type SWEEP } from '@/components/liquid-glass/glass-sweep'

export type ThemeMode = 'light' | 'dark'

// Exact theme-turn sweep parameters & cosine palettes from liquidglass.onemorethink.dev
const THEME_SWEEP_TUNE: Partial<typeof SWEEP> = {
  look: 'band',
  gather: 620,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  run: 2700,
  // Band width goes as 1 / sqrt(tight): 28 / 1.5² makes it 1.5× as wide (and the dissolve under it with it).
  tight: 28 / 2.25,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
}

const THEME_PALETTES = {
  dark: {
    a: [0.6845, 0.4668, 0.5485] as [number, number, number],
    b: [0.3523, 0.3275, 0.4449] as [number, number, number],
    c: [0.5, 0.5, 0.5] as [number, number, number],
    d: [0.8777, 0.2144, 0.525] as [number, number, number],
  },
  light: {
    a: [0.2145, 0.5587, 0.8347] as [number, number, number],
    b: [0.258, 0.2285, 0.173] as [number, number, number],
    c: [0.5, 0.5, 0.5] as [number, number, number],
    d: [0.3511, 0.9302, 0.6401] as [number, number, number],
  },
}

export const THEME_STORAGE_KEY = 'briefready_theme_v1'

/**
 * Applies a theme to <html>. `persist: false` is used when the app forces a theme
 * (e.g. light on the sign-in screens) without changing the freelancer's saved choice.
 */
export function applyDomTheme(next: ThemeMode, { persist = true }: { persist?: boolean } = {}) {
  const root = document.documentElement
  root.setAttribute('data-theme', next)
  root.classList.toggle('dark', next === 'dark')
  root.style.colorScheme = next
  if (!persist) return
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    // ignore
  }
}

export function sweepToggleTheme(
  next: ThemeMode,
  button: Element | null,
  onCommit: (next: ThemeMode) => void,
) {
  const change = () => {
    flushSync(() => {
      applyDomTheme(next)
      onCommit(next)
    })
  }

  if (!button) {
    change()
    return
  }

  const { at, keep, above } = sweepFrom(button, 'center')
  const played = sweepPage({
    at,
    keep,
    above,
    // A straight beam from the top right corner across to the bottom left.
    from: 'top-right',
    colors: null,
    tune: { ...THEME_SWEEP_TUNE, palette: THEME_PALETTES[next] },
    work: Promise.resolve(),
    change,
  })

  if (!played) {
    change()
  }
}
