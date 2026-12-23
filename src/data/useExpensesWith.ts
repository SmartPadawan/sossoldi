import { useMemo } from 'react'
import { useAllExpenses } from '../history/useAllExpenses'
import type { Expense } from './types'

type OptionalField = 'eventId' | 'warrantyUntil' | 'carId'

interface ExpensesWith {
  loaded: boolean
  failed: boolean
  /** Every expense (any status, any date) where the field is set. */
  expenses: Expense[]
}

/** Every expense with an optional field set (an event, a warranty, a car), of any date. */
export function useExpensesWith(field: OptionalField): ExpensesWith {
  const { expenses, status } = useAllExpenses()
  const found = useMemo(() => expenses.filter((e) => e[field] !== null), [expenses, field])
  return { loaded: status === 'ready', failed: status === 'error', expenses: found }
}
