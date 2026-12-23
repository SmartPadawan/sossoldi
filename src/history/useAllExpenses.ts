import { useMemo } from 'react'
import { useLiveExpenses } from '../data/data-context'
import type { Expense } from '../data/types'
import type { Ymd } from '../lib/dates'
import { requestHistory, useHistory } from './store'

export type HistoryStatus = 'loading' | 'ready' | 'error'

export interface AllExpenses {
  /** Every expense from `from` on (any status), any order. */
  expenses: Expense[]
  /** 'ready' when nothing is missing from `from` on. */
  status: HistoryStatus
  /** While loading: what is there is complete from this date on. */
  loadedFrom: Ymd | null
  retry: () => void
}

/**
 * Expenses since a date (null = always): the live listener for the recent
 * ones (the other phone's edits show at once), the history for the older.
 */
export function useAllExpenses(from: Ymd | null = null): AllExpenses {
  const { liveExpenses, expensesLoaded, liveFrom } = useLiveExpenses()
  const needsOlder = from === null || from < liveFrom
  const history = useHistory(needsOlder)

  const expenses = useMemo(() => {
    const recent = from ? liveExpenses.filter((e) => e.date >= from) : liveExpenses
    if (!needsOlder) return recent
    return [...recent, ...history.expenses.filter((e) => e.date < liveFrom && (!from || e.date >= from))]
  }, [liveExpenses, liveFrom, history.expenses, from, needsOlder])

  const covered =
    !needsOlder || history.complete || (from !== null && history.loadedFrom !== null && history.loadedFrom < from)
  const status = !expensesLoaded ? 'loading' : covered ? 'ready' : history.failed ? 'error' : 'loading'
  return { expenses, status, loadedFrom: history.loadedFrom, retry: requestHistory }
}
