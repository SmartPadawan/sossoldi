import { useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../budget/budget'
import { buildColors, isColor, type Colors } from './palette'
import { onlyTheme, skinOf, type Skin, type SkinColors, type SkinId } from './skins'
import { LOOK_VERSION, showLook, type Look } from './theme'

/**
 * The skin chosen on this phone, and the colors changed in each one.
 * Loaded only by its page: at startup ./theme.ts applies the look saved here, already worked out.
 */
export interface SkinChoice {
  skin: SkinId
  /** Only the skins whose colors were changed. */
  colors: Partial<Record<SkinId, SkinColors>>
}

const KEY = 'sossoldi:skin'
const listeners = new Set<() => void>()

export function parseChoice(raw: string | null | undefined): SkinChoice {
  try {
    const saved = JSON.parse(raw ?? '{}') as Partial<SkinChoice>
    const colors: SkinChoice['colors'] = {}
    for (const [id, pair] of Object.entries(saved.colors ?? {})) {
      if (skinOf(id).id === id && isColor(pair?.base) && isColor(pair?.accent)) {
        colors[skinOf(id).id] = { base: pair.base.toLowerCase(), accent: pair.accent.toLowerCase() }
      }
    }
    return { skin: skinOf(saved.skin).id, colors }
  } catch {
    return { skin: 'classica', colors: {} }
  }
}

let choice = parseChoice(safeLocalStorage()?.getItem(KEY))

export function colorsOf(from: SkinChoice, id: SkinId): SkinColors {
  const { base, accent } = skinOf(id)
  return from.colors[id] ?? { base, accent }
}

function declarations(colors: Colors): string {
  return Object.entries(colors)
    .map(([name, value]) => `${name}:${value}`)
    .join(';')
}

/** What index.html and ./theme.ts need to draw the choice; null for the app as it comes. */
export function lookOf(from: SkinChoice): Look | null {
  const skin: Skin = skinOf(from.skin)
  if (skin.id === 'classica' && !from.colors.classica) return null
  const pair = colorsOf(from, skin.id)
  const only = onlyTheme(skin)
  // One theme only: the same colors twice, whatever index.html finds.
  const [light, dark] = [buildColors(skin, pair, only ?? 'light'), buildColors(skin, pair, only ?? 'dark')]
  return {
    version: LOOK_VERSION,
    skin: skin.id,
    only,
    // Stronger than tokens.css, which loads later.
    css: `:root[data-skin]{${declarations(light)}}:root[data-skin][data-theme='dark']{${declarations(dark)}}`,
    bar: { light: light['--bg'], dark: dark['--bg'] },
    fonts: skin.fonts,
  }
}

function change(next: SkinChoice): void {
  choice = next
  try {
    safeLocalStorage()?.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage blocked: the choice lasts until the app is closed.
  }
  showLook(lookOf(next))
  for (const listener of listeners) listener()
}

export function setSkin(skin: SkinId): void {
  change({ ...choice, skin })
}

/** The colors of a skin; null puts its own back. */
export function setSkinColors(id: SkinId, pair: SkinColors | null): void {
  const colors = { ...choice.colors }
  const own = skinOf(id)
  if (!pair || (pair.base === own.base && pair.accent === own.accent)) delete colors[id]
  else colors[id] = pair
  change({ ...choice, colors })
}

/** After an update that changes how colors are worked out. */
export function refreshLook(): void {
  showLook(lookOf(choice))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSkin(): SkinChoice {
  return useSyncExternalStore(subscribe, () => choice)
}
