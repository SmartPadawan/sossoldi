import { getDocs, query, where } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { toExpense } from './convert'
import { useData } from './data-context'
import { onExpenseEvent } from './events'
import { expensesCol } from './refs'
import type { Expense } from './types'

type OptionalField = 'eventId' | 'warrantyUntil' | 'carId'

interface ExpensesWith {
  loaded: boolean
  failed: boolean
  /** Every expense (any status, any date) where the field is set. */
  expenses: Expense[]
}

/**
 * Every expense with an optional field set (an event, a warranty, a car), of any
 * date: one read when the screen opens, then kept in step with the live
 * window and local edits.
 */
export function useExpensesWith(field: OptionalField): ExpensesWith {
  const { liveExpenses, liveFrom } = useData()
  const [fetched, setFetched] = useState<Map<string, Expense> | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    getDocs(query(expensesCol(), where(field, '!=', null)))
      .then((snap) => {
        if (!active) return
        const list = snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
        setFetched(new Map(list.map((e) => [e.id, e])))
      })
      .catch((error: unknown) => {
        console.warn(`Could not load expenses with ${field}`, error)
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [field])

  // Edits made on this phone (also outside the live window).
  useEffect(
    () =>
      onExpenseEvent((event) =>
        setFetched((current) => {
          if (!current) return current
          const next = new Map(current)
          if (event.type === 'deleted') next.delete(event.id)
          else next.set(event.expense.id, event.expense)
          return next
        }),
      ),
    [],
  )

  const expenses = useMemo(() => {
    // Inside the live window the listener is the truth (edits and deletes from
    // the other phone too); the one-shot read only covers older expenses.
    const all = new Map([...(fetched ?? new Map<string, Expense>())].filter(([, e]) => e.date < liveFrom))
    for (const e of liveExpenses) all.set(e.id, e)
    return [...all.values()].filter((e) => e[field] !== null)
  }, [fetched, liveExpenses, liveFrom, field])

  return { loaded: fetched !== null, failed, expenses }
}
