import { addMonthsYmd, monthStart, type Ymd } from '../lib/dates'
import { inRange, sumCents } from '../data/selectors'
import type { Expense } from '../data/types'

/** The recap of last month shows on Home during the first days of the new one. */
export const RECAP_DAYS = 7

export interface MonthRecap {
  /** First day of the month being recapped. */
  month: Ymd
  totalCents: number
  /** The month before it, for the comparison; null when it had nothing. */
  previousCents: number | null
  /** Up to three main categories, biggest first, with their share (0..1). */
  top: { categoryId: string; cents: number; share: number }[]
}

export function recapMonths(today: Ymd): { month: Ymd; before: Ymd; end: Ymd } {
  const end = monthStart(today)
  const month = addMonthsYmd(end, -1)
  return { month, before: addMonthsYmd(month, -1), end }
}

/** Whether the recap card is due today (first days of the month). */
export function recapDue(today: Ymd): boolean {
  return Number(today.slice(8, 10)) <= RECAP_DAYS
}

/**
 * Last month's recap. `expenses` must cover last month and the one before it
 * (confirmed only are counted; the main category is expense.categoryId).
 */
export function monthRecap(expenses: Expense[], today: Ymd): MonthRecap | null {
  const { month, before, end } = recapMonths(today)
  const current = inRange(expenses, month, end)
  if (current.length === 0) return null
  const totalCents = sumCents(current)
  const previous = sumCents(inRange(expenses, before, month))
  const perCategory = new Map<string, number>()
  for (const e of current) perCategory.set(e.categoryId, (perCategory.get(e.categoryId) ?? 0) + e.amountCents)
  const top = [...perCategory]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([categoryId, cents]) => ({ categoryId, cents, share: cents / totalCents }))
  return { month, totalCents, previousCents: previous > 0 ? previous : null, top }
}
