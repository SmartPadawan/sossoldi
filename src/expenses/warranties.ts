import { isCounted } from '../data/selectors'
import type { Expense } from '../data/types'
import { daysBetween } from '../lib/dates'

/** Within this many days the expiry gets highlighted. */
export const EXPIRING_DAYS = 30

export interface Warranties {
  /** Still covered, the next to expire first. */
  active: Expense[]
  /** Already expired, the most recent first. */
  expired: Expense[]
}

export function groupWarranties(expenses: Expense[], today: string): Warranties {
  const withWarranty = expenses.filter((e) => e.warrantyUntil !== null && isCounted(e))
  const until = (e: Expense) => e.warrantyUntil ?? ''
  return {
    active: withWarranty.filter((e) => until(e) >= today).sort((a, b) => until(a).localeCompare(until(b))),
    expired: withWarranty.filter((e) => until(e) < today).sort((a, b) => until(b).localeCompare(until(a))),
  }
}

export function isExpiringSoon(expense: Expense, today: string): boolean {
  return expense.warrantyUntil !== null && daysBetween(today, expense.warrantyUntil) <= EXPIRING_DAYS
}
