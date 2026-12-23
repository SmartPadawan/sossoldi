import type { Expense } from '../data/types'

export interface EventSummary {
  totalCents: number
  count: number
  /** First and last expense date, null when empty. */
  from: string | null
  to: string | null
  /** Main category id → cents, biggest first. */
  byCategory: { categoryId: string; cents: number }[]
}

/** Totals of one event (its confirmed expenses). */
export function eventSummary(expenses: Expense[]): EventSummary {
  let totalCents = 0
  let from: string | null = null
  let to: string | null = null
  const perCategory = new Map<string, number>()
  for (const e of expenses) {
    totalCents += e.amountCents
    if (from === null || e.date < from) from = e.date
    if (to === null || e.date > to) to = e.date
    perCategory.set(e.categoryId, (perCategory.get(e.categoryId) ?? 0) + e.amountCents)
  }
  const byCategory = [...perCategory]
    .map(([categoryId, cents]) => ({ categoryId, cents }))
    .sort((a, b) => b.cents - a.cents)
  return { totalCents, count: expenses.length, from, to, byCategory }
}
