import type { Expense } from '../data/types'

/** Last expenses shown in lists (e.g. older pages in Movimenti), to open them instantly. */
const recentlySeen = new Map<string, Expense>()

export function rememberExpense(expense: Expense): void {
  recentlySeen.set(expense.id, expense)
}

export function recentlySeenExpense(id: string): Expense | undefined {
  return recentlySeen.get(id)
}
