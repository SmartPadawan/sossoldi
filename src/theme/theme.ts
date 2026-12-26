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

/**
 * The skin (Altro › Aspetto › Skin), already worked out by ./skin.ts and saved
 * ready to use: the inline script in index.html applies it before the first paint.
 */
export interface Look {
  version: number
  skin: string
  /** Made for one theme only: that one, whatever the choice. */
  only: 'light' | 'dark' | null
  /** Its colors, light and dark. */
  css: string
  /** The status bar, as the page. */
  bar: { light: string; dark: string }
  /** Families for Google Fonts. */
  fonts: string | null
}

const LOOK_KEY = 'sossoldi:skin-look'
/** Raise it when ./palette.ts or ./skins.ts change: phones work their look out again. */
export const LOOK_VERSION = 1
export const fontsUrl = (families: string) => `https://fonts.googleapis.com/css2?family=${families}&display=swap`

const darkQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
const listeners = new Set<() => void>()

function readChoice(): ThemeChoice {
  const value = safeLocalStorage()?.getItem(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

function readLook(): Look | null {
  try {
    const look = JSON.parse(safeLocalStorage()?.getItem(LOOK_KEY) ?? 'null') as Look | null
    return look?.skin && look.css && look.bar?.light && look.bar.dark ? look : null
  } catch {
    return null
  }
}

let look: Look | null = typeof window !== 'undefined' ? readLook() : null

let choice: ThemeChoice = typeof window !== 'undefined' ? readChoice() : 'system'

/**
 * Installed on Android, the strip behind the gesture bar takes its color from
 * the manifest, not from the page: there is one per skin and theme (vite.config.ts).
 * Only for a fixed choice: Android re-reads it within a day or two, so it
 * can't follow a phone that changes theme by itself.
 */
function applyManifest() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  const name = ['manifest', look && look.skin !== 'classica' && look.skin, choice === 'dark' && !look?.only && 'dark']
  const href = `/${name.filter(Boolean).join('-')}.webmanifest`
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href)
}

function currentTheme(): 'light' | 'dark' {
  if (look?.only) return look.only
  return choice === 'system' ? (darkQuery?.matches ? 'dark' : 'light') : choice
}

function apply() {
  const theme = currentTheme()
  document.documentElement.dataset.theme = theme
  // Both metas get the same color: their media queries follow the phone, not the choice.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = (look?.bar ?? STATUS_BAR)[theme]
  }
  applyManifest()
}

/** Once per family: the browser downloads a font only when something is written with it. */
export function loadFonts(families: string): void {
  const href = fontsUrl(families)
  if ([...document.querySelectorAll('link')].some((link) => link.href === href)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  document.head.append(link)
}

/** The skin just chosen, or null for the app as it comes; saved for the next start. */
export function showLook(next: Look | null): void {
  look = next
  try {
    if (next) safeLocalStorage()?.setItem(LOOK_KEY, JSON.stringify(next))
    else safeLocalStorage()?.removeItem(LOOK_KEY)
  } catch {
    // Storage blocked: the choice lasts until the app is closed.
  }
  let style = document.getElementById('skin-colors')
  if (!style) {
    style = document.createElement('style')
    style.id = 'skin-colors'
    document.head.append(style)
  }
  style.textContent = next?.css ?? ''
  if (next) document.documentElement.dataset.skin = next.skin
  else delete document.documentElement.dataset.skin
  if (next?.fonts) loadFonts(next.fonts)
  apply()
  for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
  apply()
  if (look && look.version !== LOOK_VERSION) void import('./skin').then((m) => m.refreshLook()).catch(() => undefined)
  darkQuery?.addEventListener('change', () => {
    if (choice !== 'system') return
    apply()
    for (const listener of listeners) listener()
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

/** What is on screen now: light or dark. */
export function useTheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, currentTheme, () => 'light' as const)
}
