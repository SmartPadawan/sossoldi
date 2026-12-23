import { getDoc, getDocsFromCache, limit, orderBy, query } from 'firebase/firestore'
import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { toExpense } from '../data/convert'
import { useData, useLiveExpenses } from '../data/data-context'
import { expenseRef, expensesCol } from '../data/refs'
import type { Expense } from '../data/types'
import { ExpenseForm } from './ExpenseForm'
import { recentlySeenExpense } from './recentlySeen'
import { NEW_EXPENSE, useExpenseSheet } from './useExpenseSheet'

/** Older expenses already in the local cache: free title suggestions. */
async function cachedHistory(): Promise<Expense[]> {
  try {
    const snap = await getDocsFromCache(query(expensesCol(), orderBy('date', 'desc'), limit(400)))
    return snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
  } catch {
    return []
  }
}

type Loaded = { state: 'loading' } | { state: 'missing' } | { state: 'ready'; expense: Expense | null }

/** Renders the expense sheet when the URL says so (?spesa=...). */
export function ExpenseSheet() {
  const { current, close } = useExpenseSheet()
  const { ready, needsNetwork } = useData()
  const { liveExpenses, pendingExpenses } = useLiveExpenses()
  const { showToast } = useToast()
  const [history, setHistory] = useState<Expense[]>([])
  const [fetched, setFetched] = useState<{ id: string; expense: Expense | null } | null>(null)

  const isNew = current === NEW_EXPENSE
  const editId = current && !isNew ? current : null
  const live = editId
    ? (liveExpenses.find((e) => e.id === editId) ?? pendingExpenses.find((e) => e.id === editId))
    : undefined

  useEffect(() => {
    if (!current) return
    void cachedHistory().then(setHistory)
  }, [current])

  // Editing something outside the live window: read it (cache or server).
  useEffect(() => {
    if (!editId || live || recentlySeenExpense(editId)) return
    let active = true
    getDoc(expenseRef(editId))
      .then((snap) => active && setFetched({ id: editId, expense: snap.exists() ? toExpense(snap) : null }))
      .catch(() => active && setFetched({ id: editId, expense: null }))
    return () => {
      active = false
    }
  }, [editId, live])

  const loaded: Loaded = useMemo(() => {
    if (isNew) return { state: 'ready', expense: null }
    if (!editId) return { state: 'loading' }
    const known = live ?? recentlySeenExpense(editId)
    if (known) return { state: 'ready', expense: known }
    if (fetched?.id === editId) return fetched.expense ? { state: 'ready', expense: fetched.expense } : { state: 'missing' }
    return { state: 'loading' }
  }, [isNew, editId, live, fetched])

  const mergedHistory = useMemo(() => {
    const ids = new Set(liveExpenses.map((e) => e.id))
    return [...liveExpenses, ...history.filter((e) => !ids.has(e.id))]
  }, [liveExpenses, history])

  // Nothing to edit (deleted on the other phone) or no categories yet.
  useEffect(() => {
    if (!current) return
    if (loaded.state === 'missing') {
      showToast(copy.expense.notFound, 'error')
      close()
    } else if (isNew && needsNetwork) {
      showToast(copy.expense.needsNetwork, 'error')
      close()
    }
  }, [current, loaded.state, isNew, needsNetwork, showToast, close])

  const open = current !== null && ready && loaded.state === 'ready'

  return (
    <AnimatePresence>
      {open && (
        <ExpenseForm
          key={current}
          expense={loaded.state === 'ready' ? loaded.expense : null}
          history={mergedHistory}
          onDone={close}
        />
      )}
    </AnimatePresence>
  )
}
