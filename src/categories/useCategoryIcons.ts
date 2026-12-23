import { useSyncExternalStore } from 'react'

/** Icon key → inner SVG markup (generated, see iconCatalog.ts). */
type Catalog = Record<string, string>

/**
 * The icon catalog is a separate chunk (a few hundred icons): it starts
 * loading as soon as this module is imported and, once cached by the service
 * worker, arrives before the first paint of any list. Until then category
 * icons show just their tinted circle.
 */
let catalog: Catalog | null = null
const listeners = new Set<() => void>()

export const FALLBACK_ICON = 'Tag'

const loading = import('./iconCatalog').then((module) => {
  catalog = module.CATEGORY_ICONS
  for (const listener of listeners) listener()
  return module.CATEGORY_ICONS
})
loading.catch((error: unknown) => console.warn('Could not load the category icons', error))

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The catalog, or null while it loads. */
export function useCategoryIcons(): Catalog | null {
  return useSyncExternalStore(subscribe, () => catalog)
}

export function iconFrom(catalogue: Catalog, name: string | null | undefined): string | undefined {
  return (name && catalogue[name]) || catalogue[FALLBACK_ICON]
}
