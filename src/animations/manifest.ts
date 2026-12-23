/**
 * Confirmation animations shown after saving a new expense.
 *
 * To add one: copy the SVG into public/animations/ and add a line here.
 * The file must follow the rules in SETUP.md ("Animazioni");
 * tests/unit/animations.test.ts checks them.
 */
export interface AnimationEntry {
  key: string
  label: string
  file: string
  durationMs: number
}

export const DEFAULT_ANIMATION = 'default'

export const ANIMATIONS: AnimationEntry[] = [
  { key: 'default', label: 'Portafoglio', file: '/animations/default.svg', durationMs: 2000 },
  { key: 'festa', label: 'Festa', file: '/animations/festa.svg', durationMs: 1800 },
]
