/**
 * Category color palette. The actual values (light and dark variants) live in
 * src/styles/tokens.css as --cat-<key>; here only keys and labels.
 */
export const CATEGORY_COLORS = [
  { key: 'cerulean', label: 'Ceruleo' },
  { key: 'seagrass', label: 'Alga' },
  { key: 'gold', label: 'Oro' },
  { key: 'celadon', label: 'Celadon' },
  { key: 'indigo', label: 'Indaco' },
  { key: 'peach', label: 'Pesca' },
  { key: 'lavender', label: 'Lavanda' },
  { key: 'pink', label: 'Rosa' },
  { key: 'sky', label: 'Cielo' },
  { key: 'sand', label: 'Sabbia' },
  { key: 'sage', label: 'Salvia' },
  { key: 'coral', label: 'Corallo' },
] as const

export type CategoryColorKey = (typeof CATEGORY_COLORS)[number]['key']

const KEYS = new Set<string>(CATEGORY_COLORS.map((c) => c.key))

/** CSS color for a palette key (falls back to indigo for unknown keys). */
export function categoryColor(key: string | null | undefined): string {
  return `var(--cat-${key && KEYS.has(key) ? key : 'indigo'})`
}
