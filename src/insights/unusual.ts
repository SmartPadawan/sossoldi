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
export function unusualIds(expenses: Expense[]): Set<string> {
  const ids = new Set<string>()
  for (const e of expenses) {
    if (!isCounted(e) || !e.title) continue
    if (isUnusual(e.amountCents, usualAmount(expenses, e.title, e.date, e.id))) ids.add(e.id)
  }
  return ids
}

const cache = new WeakMap<Expense[], Set<string>>()

/** unusualIds, computed once per list (every row of a screen shares it). */
export function unusualIdsCached(expenses: Expense[]): Set<string> {
  let ids = cache.get(expenses)
  if (!ids) {
    ids = unusualIds(expenses)
    cache.set(expenses, ids)
  }
  return ids
}
