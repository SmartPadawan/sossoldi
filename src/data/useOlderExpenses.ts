import {
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ymd } from '../lib/dates'
import { toExpense } from './convert'
import { onExpenseEvent } from './events'
import { expensesCol } from './refs'
import { compareNewestFirst } from './selectors'
import type { Expense } from './types'

const PAGE_SIZE = 50

interface OlderExpenses {
  expenses: Expense[]
  loading: boolean
  done: boolean
  failed: boolean
  loadMore: () => void
}

interface PagesState {
  key: string
  expenses: Expense[]
  loading: boolean
  done: boolean
  failed: boolean
}

/**
 * Expenses older than the live window, loaded page by page with one-shot
 * queries (no listener). Local edits are patched in through expense events.
 */
export function useOlderExpenses(before: Ymd, from: Ymd | null, to: Ymd | null): OlderExpenses {
  // Nothing older than the window can match when the period starts inside it.
  const empty = from !== null && from >= before
  const key = `${before}|${from ?? ''}|${to ?? ''}`
  const fresh: PagesState = { key, expenses: [], loading: false, done: empty, failed: false }

  const [stored, setStored] = useState<PagesState>(fresh)
  // A new period means a new, empty list: derived instead of reset in an effect.
  const state = stored.key === key ? stored : fresh
  const cursor = useRef<{ key: string; doc: QueryDocumentSnapshot | null }>({ key, doc: null })
  const busy = useRef<string | null>(null)

  const update = useCallback(
    (patch: (current: PagesState) => Partial<PagesState>) =>
      setStored((current) => {
        const base = current.key === key ? current : { ...fresh }
        return { ...base, ...patch(base) }
      }),
    // `fresh` only depends on key and empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )

  const loadMore = useCallback(() => {
    if (empty || busy.current === key || state.done) return
    busy.current = key
    if (cursor.current.key !== key) cursor.current = { key, doc: null }
    update(() => ({ loading: true, failed: false }))
    const constraints: QueryConstraint[] = [where('date', '<', before)]
    if (from) constraints.push(where('date', '>=', from))
    if (to) constraints.push(where('date', '<=', to))
    constraints.push(orderBy('date', 'desc'), limit(PAGE_SIZE))
    if (cursor.current.doc) constraints.push(startAfter(cursor.current.doc))
    getDocs(query(expensesCol(), ...constraints))
      .then((snap) => {
        if (cursor.current.key !== key) return
        cursor.current.doc = snap.docs[snap.docs.length - 1] ?? cursor.current.doc
        const page = snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
        update((current) => {
          const ids = new Set(current.expenses.map((e) => e.id))
          return {
            expenses: [...current.expenses, ...page.filter((e) => !ids.has(e.id))],
            done: snap.docs.length < PAGE_SIZE,
          }
        })
      })
      .catch((error: unknown) => {
        console.warn('Could not load older expenses', error)
        update(() => ({ failed: true }))
      })
      .finally(() => {
        if (busy.current === key) busy.current = null
        update(() => ({ loading: false }))
      })
  }, [empty, key, state.done, before, from, to, update])

  // Keep loaded pages in sync with edits made on this phone.
  useEffect(
    () =>
      onExpenseEvent((event) => {
        update((current) => {
          if (event.type === 'deleted') return { expenses: current.expenses.filter((e) => e.id !== event.id) }
          const { expense } = event
          const rest = current.expenses.filter((e) => e.id !== expense.id)
          const belongs = expense.date < before && (!from || expense.date >= from) && (!to || expense.date <= to)
          const oldest = current.expenses[current.expenses.length - 1]
          const withinLoaded = current.done || (oldest !== undefined && expense.date >= oldest.date)
          return { expenses: belongs && withinLoaded ? [...rest, expense].sort(compareNewestFirst) : rest }
        })
      }),
    [before, from, to, update],
  )

  return { expenses: state.expenses, loading: state.loading, done: state.done, failed: state.failed, loadMore }
}
