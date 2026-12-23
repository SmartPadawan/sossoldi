import { isCounted } from '../data/selectors'
import type { Expense } from '../data/types'
import { normalizeText } from '../lib/text'

/** At least this many earlier expenses with the same title make a "usual" amount. */
const MIN_SAMPLES = 3
/** The most recent ones count: prices change over time. */
const MAX_SAMPLES = 6
/** Twice the usual... */
const FACTOR = 2
/** ...and at least 20 € more: a 2,40 € coffee is not news. */
const MIN_DIFF_CENTS = 2000

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

/**
 * The usual amount for a title: the median of the latest confirmed expenses
 * with that title, dated before `date` (the expense itself excluded).
 * Null when there is not enough history.
 */
export function usualAmount(history: Expense[], title: string, date: string, excludeId?: string): number | null {
  const key = normalizeText(title)
  if (!key) return null
  const amounts = history
    .filter((e) => e.id !== excludeId && isCounted(e) && e.date <= date && normalizeText(e.title) === key)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, MAX_SAMPLES)
    .map((e) => e.amountCents)
  return amounts.length >= MIN_SAMPLES ? median(amounts) : null
}

export function isUnusual(amountCents: number, usual: number | null): usual is number {
  return usual !== null && amountCents >= usual * FACTOR && amountCents - usual >= MIN_DIFF_CENTS
}

/** Ids of the unusually high expenses in a list (history: the same list). */
export function unusualIds(expenses: readonly Expense[]): Set<string> {
  // Only the ones with the same title matter: together, a list is read once and not once per expense.
  const byTitle = new Map<string, Expense[]>()
  for (const e of expenses) {
    const key = isCounted(e) ? normalizeText(e.title) : ''
    if (!key) continue
    const same = byTitle.get(key)
    if (same) same.push(e)
    else byTitle.set(key, [e])
  }
  const ids = new Set<string>()
  for (const same of byTitle.values()) {
    if (same.length <= MIN_SAMPLES) continue
    for (const e of same) if (isUnusual(e.amountCents, usualAmount(same, e.title, e.date, e.id))) ids.add(e.id)
  }
  return ids
}
