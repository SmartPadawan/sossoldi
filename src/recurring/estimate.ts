import type { Expense, Recurring } from '../data/types'
import { normalizeText } from '../lib/text'

/**
 * The estimate of a variable recurring expense (a bill) follows the bills:
 * the average of the last 3 confirmed ones, instead of a number typed once
 * that gets old. Pure: the writers read the occurrences and save the result.
 */

export const ESTIMATE_SAMPLES = 3

/**
 * The bills of a recurring expense: its confirmed occurrences, and confirmed
 * expenses with exactly its title in its category (typed or imported before
 * the recurring expense existed). For a fixed amount, those must also be
 * within 15% of it (two phone lines both called "Iliad" stay apart).
 */
export function billsOf(
  rec: Pick<Recurring, 'id' | 'title' | 'categoryId' | 'amountType' | 'amountCents'>,
  expenses: readonly Expense[],
): Expense[] {
  const title = normalizeText(rec.title)
  const close = (cents: number) =>
    rec.amountType === 'variable' || Math.abs(cents - rec.amountCents) <= rec.amountCents * 0.15
  return expenses.filter(
    (e) =>
      e.status === 'confirmed' &&
      (e.recurringId === rec.id ||
        (e.recurringId === null &&
          e.categoryId === rec.categoryId &&
          normalizeText(e.title) === title &&
          close(e.amountCents))),
  )
}

/** Average of the last 3 bills (cents), or null when there are none. */
export function estimateFrom(bills: readonly Pick<Expense, 'date' | 'amountCents'>[]): number | null {
  const last = [...bills].sort((a, b) => b.date.localeCompare(a.date)).slice(0, ESTIMATE_SAMPLES)
  if (last.length === 0) return null
  return Math.round(last.reduce((sum, e) => sum + e.amountCents, 0) / last.length)
}
