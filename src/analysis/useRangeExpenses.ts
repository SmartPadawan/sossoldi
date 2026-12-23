import { useMemo } from 'react'
import type { Expense } from '../data/types'
import { useAllExpenses, type HistoryStatus } from '../history/useAllExpenses'
import type { Ymd } from '../lib/dates'

/** Every expense (any status) dated from..to. */
export function useRangeExpenses(from: Ymd, to: Ymd): { expenses: Expense[]; status: HistoryStatus; retry: () => void } {
  const all = useAllExpenses(from)
  const expenses = useMemo(() => all.expenses.filter((e) => e.date <= to), [all.expenses, to])
  return { expenses, status: all.status, retry: all.retry }
}
