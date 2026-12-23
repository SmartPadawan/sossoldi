import { useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../budget/budget'

/**
 * Light, dark or like the phone (Altro › Extra). The choice stays on this phone.
 * The first paint is handled by the inline script in index.html (same key and
 * logic, keep them in step); from then on this module keeps <html data-theme>
 * and the status-bar color up to date.
 */
export type ThemeChoice = 'light' | 'dark' | 'system'

export const THEME_KEY = 'sossoldi:theme'
const STATUS_BAR = { light: '#FBFBF7', dark: '#161D33' }

const darkQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
const listeners = new Set<() => void>()

function readChoice(): ThemeChoice {
  const value = safeLocalStorage()?.getItem(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

let choice: ThemeChoice = typeof window !== 'undefined' ? readChoice() : 'system'

/**
 * Installed on Android, the strip behind the gesture bar takes its color from
 * the manifest, not from the page: there is one per theme (vite.config.ts).
 * Only for a fixed choice: Android re-reads it within a day or two, so it
 * can't follow a phone that changes theme by itself.
 */
function applyManifest() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  const href = choice === 'dark' ? '/manifest-dark.webmanifest' : '/manifest.webmanifest'
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href)
}

function apply() {
  const theme = choice === 'system' ? (darkQuery?.matches ? 'dark' : 'light') : choice
  document.documentElement.dataset.theme = theme
  // Both metas get the same color: their media queries follow the phone, not the choice.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = STATUS_BAR[theme]
  }
  applyManifest()
}

if (typeof window !== 'undefined') {
  apply()
  darkQuery?.addEventListener('change', () => {
    if (choice === 'system') apply()
  })
}

export function setThemeChoice(next: ThemeChoice): void {
  choice = next
  try {
    safeLocalStorage()?.setItem(THEME_KEY, next)
  } catch {
    // Storage blocked: the choice lasts until the app is closed.
  }
  apply()
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    subscribe,
    () => choice,
    () => 'system' as const,
  )
}
